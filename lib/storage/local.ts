import { promises as fs } from "node:fs";
import path from "node:path";
import type { StorageBackend } from "./index";

const ROOT = path.resolve(process.cwd(), ".uploads");
const META_EXT = ".meta.json";

async function ensureDir(p: string) {
  await fs.mkdir(path.dirname(p), { recursive: true });
}

export function localStorage(): StorageBackend {
  return {
    async put(key, body, contentType) {
      const file = path.join(ROOT, key);
      await ensureDir(file);
      await fs.writeFile(file, body);
      await fs.writeFile(file + META_EXT, JSON.stringify({ contentType }));
      return { key };
    },
    async get(key) {
      const file = path.join(ROOT, key);
      const [body, metaRaw] = await Promise.all([
        fs.readFile(file),
        fs.readFile(file + META_EXT, "utf8"),
      ]);
      const meta = JSON.parse(metaRaw) as { contentType: string };
      return { body, contentType: meta.contentType };
    },
    async getUrl(key) {
      return `/api/photos/file/${encodeURIComponent(key)}`;
    },
  };
}
