import { cpSync, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

function requireDir(name: string): string {
  const path = join(here, name);
  if (!existsSync(path)) {
    throw new Error(`Missing required directory beside main.ts: ${name}`);
  }
  return path;
}

try {
  mkdirSync(outDir, { recursive: true });
  for (const name of ["game", "screenshots"]) {
    cpSync(requireDir(name), join(outDir, name), { recursive: true });
  }
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  const dossierPath = join(outDir, "dossier.json");
  writeFileSync(dossierPath, dossier);
  const bytes = statSync(dossierPath).size;
  console.log(`Lentera Langit dossier written to ${dossierPath} (${bytes} bytes)`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Failed to build Lentera Langit output: ${message}`);
  process.exit(1);
}
