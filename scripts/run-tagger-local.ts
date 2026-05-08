import { promises as fs } from "node:fs";
import path from "node:path";
import { tagPhoto } from "../lib/ai/tagPhoto";

async function main() {
  const arg = process.argv[2];
  if (!arg) {
    console.error("Uso: npm run tag -- <ruta-a-imagen>");
    process.exit(1);
  }
  const file = path.resolve(arg);
  const buffer = await fs.readFile(file);
  const ext = file.split(".").pop()?.toLowerCase() ?? "jpg";
  const mediaType = (
    ext === "png"
      ? "image/png"
      : ext === "webp"
        ? "image/webp"
        : ext === "gif"
          ? "image/gif"
          : "image/jpeg"
  ) as "image/jpeg" | "image/png" | "image/webp" | "image/gif";

  const result = await tagPhoto({
    imageBase64: buffer.toString("base64"),
    mediaType,
  });
  console.log(JSON.stringify(result, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
