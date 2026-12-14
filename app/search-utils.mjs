/**
 * Accent-insensitive, lazy search helper with trailing-space whole-word matching.
 *
 * Rules:
 * - Foreign/French accents (é, è, ê, î, ô, ç, ñ, …) are folded so "bearnaise" matches "Béarnaise",
 *   "creme" matches "Crème", "entrecote" matches "Entrecôte", etc., while Swedish å/ä/ö stay distinct.
 * - A trailing space in the query (e.g. "Rödvin " or "tartar ") locks the last token to a whole-word
 *   boundary so "Rödvin " stops matching "rödvinsvinäger" and "tartar " stops matching "tartarsås".
 * - Accepted alternate spellings (e.g. kajenn/cayenne, vinaigrette/vinägrett, majonäs/majonnäs,
 *   citronjuice/citronsaft, tsatsiki/tzatziki, worcestersås/worcestershiresås) match automatically.
 * - Without trailing-space lock, words of length >= 5 also tolerate 1 typo (Damerau-Levenshtein <= 1).
 */

const WORD_CHAR_RE = /[a-zåäö]/;

export function foldSearchText(input) {
  return String(input || "")
    .toLocaleLowerCase("sv")
    .replace(/[éèêë]/g, "e")
    .replace(/[àâ]/g, "a")
    .replace(/[îï]/g, "i")
    .replace(/[ô]/g, "o")
    .replace(/[ûùü]/g, "u")
    .replace(/ç/g, "c")
    .replace(/ñ/g, "n")
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae");
}

const SPELLING_GROUPS = [
  ["cayennepeppar", "kajennpeppar", "cayenne", "kajenn"],
  ["vinägrett", "vinaigrette"],
  ["majonnäs", "majonäs", "mayo", "mayonnaise"],
  ["worcestershiresås", "worcestersås", "worcestershire", "worcester"],
  ["citronsaft", "citronjuice"],
  ["limesaft", "limejuice"],
  ["tzatziki", "tsatsiki"],
  ["sriracha", "siracha"],
  ["teriyaki", "terijaki"],
  ["chimichurri", "chimichuri"],
  ["guacamole", "guac"],
  ["gnocchi", "gnocci"],
  ["yuzu kosho", "yuzu-kosho", "yuzukosho"],
  ["sous vide", "sous-vide", "sousvide"],
  ["hovmästarsås", "gravlaxsås"],
  ["beurre noisette", "brynt smör"],
  ["hollandaise", "hollandais", "holandais"],
  ["bearnaise", "bernaise", "bearnais"],
  ["bechamel", "beshamel", "bechammel"],
  ["creme fraiche", "cremefraiche"],
  ["aioli", "ajoli"],
  ["remoulad", "remulad"],
  ["carbonara", "karbonara"],
  ["bolognese", "bolonese"],
  ["harissa", "harisa"],
  ["tahini", "tahina"],
  ["gremolata", "gremolada"],
  ["buljong", "bouljong"],
  ["schalottenlök", "shalottenlök", "charlottenlök"],
  ["vitlökssås", "vitlöksås"],
  ["pepparrotssås", "pepparrotsås"],
  ["rödvinsvinäger", "rödvinvinäger"],
  ["vitvinsvinäger", "vitvinvinäger"],
  ["majsstärkelse", "maizena"],
  ["sambal oelek", "sambal olek"],
  ["parmesan", "parmigiano"],
  ["nymalen", "nymald"],
];

const FOLDED_GROUPS = SPELLING_GROUPS.map((g) => g.map(foldSearchText));

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function expandTokenVariants(token, exactWord) {
  const out = new Set([token]);
  for (const group of FOLDED_GROUPS) {
    for (const term of group) {
      if (term === token || (!exactWord && token.length >= 4 && term.startsWith(token))) {
        for (const alt of group) {
          out.add(alt);
        }
        break;
      }
    }
  }
  return [...out];
}

function hasWholeWord(hay, term) {
  const re = new RegExp(`(^|[^a-zåäö])${escapeRegExp(term)}($|[^a-zåäö])`);
  return re.test(hay);
}

/**
 * True if Damerau-Levenshtein distance between a and b is <= 1.
 */
function withinOneEdit(a, b) {
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  if (a === b) return true;
  if (a[0] !== b[0] && !(a[0] === b[1] && a[1] === b[0])) return false;

  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (edits >= 1) return false;
    edits++;
    if (la === lb) {
      // Adjacent transposition (e.g. "bérnaise" / "breanaise") or single substitution
      if (i + 1 < la && a[i] === b[j + 1] && a[i + 1] === b[j]) {
        i += 2;
        j += 2;
      } else {
        i++;
        j++;
      }
    } else if (la > lb) {
      i++;
    } else {
      j++;
    }
  }
  if (i < la || j < lb) edits++;
  return edits <= 1;
}

function extractWords(foldedHay) {
  return foldedHay.match(/[a-zåäö0-9]+/g) || [];
}

/**
 * Returns true if `rawQuery` matches `haystack`.
 *
 * Supports:
 * - Multi-word AND matching
 * - Accent folding (é -> e, etc., keeping å/ä/ö)
 * - Trailing-space whole-word lock on the last token ("Rödvin " excludes "rödvinsvinäger")
 * - Spelling-variant aliases (kajenn/cayenne, vinaigrette/vinägrett, majonäs/majonnäs, …)
 * - 1-typo tolerance for non-locked tokens of length >= 5
 */
export function matchesSearchQuery(haystack, rawQuery) {
  const queryStr = String(rawQuery || "");
  const trimmed = foldSearchText(queryStr).trim();
  if (!trimmed) return true;

  const hasTrailingSpace = /\s$/.test(queryStr);
  const foldedHay = foldSearchText(haystack);

  // Check multi-word phrase aliases (e.g. "sous vide" <-> "sous-vide", "yuzu kosho" <-> "yuzu-kosho")
  if (!hasTrailingSpace) {
    for (const group of FOLDED_GROUPS) {
      if (group.includes(trimmed) && group.some((alt) => foldedHay.includes(alt))) {
        return true;
      }
    }
  }

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  let words = null;

  for (let idx = 0; idx < tokens.length; idx++) {
    const token = tokens[idx];
    const exactWord = hasTrailingSpace && idx === tokens.length - 1;
    const variants = expandTokenVariants(token, exactWord);

    if (exactWord) {
      const hit = variants.some((v) => hasWholeWord(foldedHay, v));
      if (!hit) return false;
      continue;
    }

    // Fast path: direct or spelling-variant substring match
    if (variants.some((v) => foldedHay.includes(v))) continue;

    // Lazy 1-typo fallback for longer alphabetic tokens (>= 5 chars)
    if (token.length >= 5 && [...token].every((ch) => WORD_CHAR_RE.test(ch))) {
      if (!words) words = extractWords(foldedHay);
      const fuzzyHit = words.some((w) => {
        if (Math.abs(w.length - token.length) <= 1 && withinOneEdit(token, w)) return true;
        if (token.length >= 6 && w.length > token.length && withinOneEdit(token, w.slice(0, token.length))) return true;
        return false;
      });
      if (fuzzyHit) continue;
    }

    return false;
  }

  return true;
}

/**
 * Match a handbook cross-link keyword against recipe text.
 * If `keyword` ends with a space (e.g. "vin " or "tartar "), requires a word boundary after it
 * so "vin " does not match "vinäger"/"vinägrett" and "tartar " does not match "tartarsås".
 */
export function matchesCrossLinkKeyword(text, keyword) {
  const foldedText = foldSearchText(text);
  const rawKw = String(keyword || "");
  const requireEndBoundary = /\s$/.test(rawKw);
  const kw = foldSearchText(rawKw).trim();
  if (!kw) return false;
  const endPat = requireEndBoundary ? "($|[^a-zåäö])" : "";
  const re = new RegExp(`(^|[^a-zåäö])${escapeRegExp(kw)}${endPat}`);
  return re.test(foldedText);
}
