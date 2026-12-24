#!/usr/bin/env node
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, readFileSync, readdirSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { validateRecipeFiles } from "../skills/create-le-carnet-recipe/scripts/recipe-files.mjs";

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DEFAULT_VALIDATOR = resolve(dirname(fileURLToPath(import.meta.url)), "../skills/create-le-carnet-recipe/scripts/validate-recipe.mjs");

function removeEntry(target) {
  const info = lstatSync(target);
  if (info.isSymbolicLink() || !info.isDirectory()) unlinkSync(target);
  else rmSync(target, { recursive: true, force: true });
}

function git(cwd, args) {
  const res = spawnSync("git", ["-c", `safe.directory=${cwd}`, ...args], { cwd, encoding: "utf8" });
  if (res.status !== 0) {
    throw new Error((res.stderr || res.stdout || `git ${args[0]} misslyckades`).trim());
  }
  return res.stdout.trim();
}

function packageDigest(root) {
  const hash = createHash("sha256");
  const visit = (folder) => {
    for (const name of readdirSync(folder).sort()) {
      const item = resolve(folder, name);
      const info = lstatSync(item);
      if (info.isSymbolicLink()) throw new Error(`Länk är inte tillåten: ${name}`);
      if (info.isDirectory()) visit(item);
      else {
        hash.update(relative(root, item).replaceAll("\\", "/"));
        hash.update("\0");
        hash.update(readFileSync(item));
      }
    }
  };
  visit(root);
  return hash.digest("hex");
}

function sanitizeReason(text) {
  const line = String(text || "Valideringen misslyckades")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .find(Boolean) || "Valideringen misslyckades";
  return line.replaceAll("`", "'").replaceAll("\r", " ").slice(0, 220);
}

function formatUtcTimestamp(date) {
  const iso = date.toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

function checkFrontmatterIdentity(folder, slug) {
  const file = resolve(folder, "recipe.md");
  if (!existsSync(file)) return "recipe.md saknas";
  const text = readFileSync(file, "utf8");
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!match) return "Giltig YAML-frontmatter saknas";
  const yaml = match[1];
  const scalar = (key) => {
    const m = yaml.match(new RegExp(`^${key}:\\s*(.+?)\\s*$`, "m"));
    return m ? m[1].replace(/^['"]|['"]$/g, "") : "";
  };
  if (scalar("status") !== "published") return "Receptet måste vara godkänt med status: published";
  if (scalar("id") !== slug || scalar("slug") !== slug) return "id, slug och mappnamn måste vara identiska";
  return null;
}

export async function importInboxRecipes({
  inboxRepo,
  recipesRepo,
  validatorPath = DEFAULT_VALIDATOR,
  push = false,
  now = new Date(),
}) {
  const inbox = resolve(inboxRepo);
  const recipes = resolve(recipesRepo);
  const inboxRecipesDir = resolve(inbox, "recipes");
  if (!existsSync(inboxRecipesDir)) {
    return { imported: [], rejected: [] };
  }

  const entries = readdirSync(inboxRecipesDir)
    .filter((name) => name !== ".gitkeep")
    .sort();
  if (!entries.length) {
    return { imported: [], rejected: [] };
  }

  const everExistedInRecipesRepo = (slug) => {
    if (existsSync(resolve(recipes, "recipes", slug))) return true;
    const history = git(recipes, ["log", "-n", "1", "--format=%H", "--", `recipes/${slug}`]);
    return history.length > 0;
  };

  const imported = [];
  const rejected = [];
  const logLines = [];
  const stamp = formatUtcTimestamp(now);

  for (const name of entries) {
    const entryPath = resolve(inboxRecipesDir, name);
    const reject = (reason) => {
      const cleanReason = sanitizeReason(reason);
      if (existsSync(entryPath) || (() => { try { lstatSync(entryPath); return true; } catch { return false; } })()) {
        removeEntry(entryPath);
      }
      rejected.push({ slug: name, reason: cleanReason });
      logLines.push(`- ${stamp} · \`${name}\` · **Avvisad** — ${cleanReason}`);
    };

    const info = lstatSync(entryPath);
    if (info.isSymbolicLink() || !info.isDirectory()) {
      reject("Endast vanliga receptkataloger tillåts");
      continue;
    }

    if (!SLUG_RE.test(name) || name.length > 120) {
      reject("Ogiltigt recept-ID (måste vara kebab-case utan å/ä/ö)");
      continue;
    }

    if (everExistedInRecipesRepo(name)) {
      reject("Recept-ID finns redan i receptarkivet eller dess historik; befintliga recept kan inte ändras");
      continue;
    }

    const fileErrors = validateRecipeFiles(entryPath);
    if (fileErrors.length) {
      reject(fileErrors[0]);
      continue;
    }

    const identityError = checkFrontmatterIdentity(entryPath, name);
    if (identityError) {
      reject(identityError);
      continue;
    }

    let digestBefore;
    try {
      digestBefore = packageDigest(entryPath);
    } catch (err) {
      reject(err instanceof Error ? err.message : "Kunde inte läsa receptpaketet");
      continue;
    }

    const validation = spawnSync(process.execPath, [validatorPath, entryPath], { encoding: "utf8" });
    if (validation.status !== 0) {
      reject(validation.stderr || validation.stdout || "Receptvalidatorn underkände paketet");
      continue;
    }

    if (packageDigest(entryPath) !== digestBefore) {
      reject("Receptpaketet ändrades under valideringen");
      continue;
    }

    const targetPath = resolve(recipes, "recipes", name);
    if (existsSync(targetPath)) {
      reject("Recept-ID finns redan i receptarkivet");
      continue;
    }

    cpSync(entryPath, targetPath, { recursive: true });
    if (packageDigest(targetPath) !== digestBefore) {
      rmSync(targetPath, { recursive: true, force: true });
      reject("Kontrollsumma skilde sig efter kopiering");
      continue;
    }

    git(recipes, ["add", "--", `recipes/${name}`]);
    const staged = git(recipes, ["diff", "--cached", "--name-only"])
      .split(/\r?\n/)
      .filter(Boolean);
    if (!staged.length || staged.some((p) => !p.startsWith(`recipes/${name}/`))) {
      git(recipes, ["reset", "--hard", "HEAD"]);
      rmSync(targetPath, { recursive: true, force: true });
      throw new Error(`Säkerhetsstopp: oväntade filer stagade för ${name}`);
    }

    git(recipes, ["commit", "-m", `Importera gästrecept: ${name}`, "--", `recipes/${name}`]);
    const shortSha = git(recipes, ["rev-parse", "--short", "HEAD"]);
    removeEntry(entryPath);
    imported.push({ slug: name, sha: shortSha });
    logLines.push(`- ${stamp} · \`${name}\` · **Publicerad ✓** (\`${shortSha}\`)`);
  }

  const gitkeep = resolve(inboxRecipesDir, ".gitkeep");
  if (!existsSync(gitkeep)) {
    writeFileSync(gitkeep, "", "utf8");
  }

  const processedPath = resolve(inbox, "PROCESSED.md");
  const existingLog = existsSync(processedPath)
    ? readFileSync(processedPath, "utf8")
    : "# Behandlade inkorgsrecept\n\n## Logg\n";
  const prefix = existingLog.endsWith("\n") ? existingLog : `${existingLog}\n`;
  writeFileSync(processedPath, `${prefix}${logLines.join("\n")}\n`, "utf8");

  git(inbox, ["add", "-A", "--", "PROCESSED.md", "recipes"]);
  const inboxChanged = git(inbox, ["diff", "--cached", "--name-only"]);
  let inboxCommitted = false;
  if (inboxChanged) {
    git(inbox, ["commit", "-m", "Behandla inkorgsrecept", "--", "PROCESSED.md", "recipes"]);
    inboxCommitted = true;
  }

  if (push) {
    if (imported.length > 0) {
      git(recipes, ["push", "origin", "HEAD:main"]);
    }
    if (inboxCommitted) {
      git(inbox, ["pull", "--rebase", "origin", "main"]);
      git(inbox, ["push", "origin", "HEAD:main"]);
    }
  }

  return { imported, rejected };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [inboxArg, recipesArg, flag] = process.argv.slice(2);
  if (!inboxArg || !recipesArg) {
    console.error("Användning: node scripts/import-inbox-recipes.mjs <inbox-klon> <recipes-klon> [--push]");
    process.exit(2);
  }
  const result = await importInboxRecipes({
    inboxRepo: inboxArg,
    recipesRepo: recipesArg,
    push: flag === "--push",
  });
  console.log(JSON.stringify(result, null, 2));
}
