import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";

const addonConfig = fs.readFileSync(path.resolve(__dirname, "../home-assistant-addon/config.yaml"), "utf8");
const addonVersion = addonConfig.match(/^version:\s*["']?([^"'\s]+)["']?\s*$/m)?.[1] || "";

export default defineConfig({
  root: path.resolve(__dirname),
  base: "./",
  plugins: [react()],
  define: {
    "import.meta.env.VITE_APP_VERSION": JSON.stringify(addonVersion),
  },
  build: { outDir: path.resolve(__dirname,"../home-assistant-addon/rootfs/app/www"), emptyOutDir: true, target:"es2020", cssMinify:true },
});
