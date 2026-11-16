import { access, cp, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules", "@mediapipe", "tasks-vision", "wasm");
const dest = join(root, "public", "mediapipe", "wasm");

try {
  await access(src);
} catch {
  console.error(`[copy-mediapipe-wasm] Source not found: ${src}`);
  process.exit(1);
}

// Wipe first so files from a previous MediaPipe version never linger next to
// the new ones: the JS bundle and the WASM runtime must always match.
await rm(dest, { recursive: true, force: true });
await cp(src, dest, { recursive: true });
console.log(`[copy-mediapipe-wasm] Copied WASM runtime to ${dest}`);
