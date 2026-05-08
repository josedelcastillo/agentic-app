import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { requireAdmin } from "@/lib/auth/session";
import { createPhoto } from "@/lib/db";
import { getStorage } from "@/lib/storage";
import { tagPhoto } from "@/lib/ai/tagPhoto";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  await requireAdmin();
  const fd = await req.formData();
  const file = fd.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file missing" }, { status: 400 });
  }

  const classroomId = String(fd.get("classroomId") ?? "");
  const childIds = fd.getAll("childIds").map(String);
  const takenAtRaw = String(fd.get("takenAt") ?? "");
  if (!classroomId || !takenAtRaw) {
    return NextResponse.json(
      { error: "classroomId/takenAt missing" },
      { status: 400 }
    );
  }

  const takenAt = new Date(takenAtRaw + "T12:00:00Z").toISOString();
  const year = new Date(takenAt).getUTCFullYear();
  const month = String(new Date(takenAt).getUTCMonth() + 1).padStart(2, "0");
  const photoId = randomUUID();
  const ext = guessExt(file.type, file.name);
  const s3Key = `raw/${year}/${month}/${photoId}.${ext}`;

  const buffer = Buffer.from(await file.arrayBuffer());
  await getStorage().put(s3Key, buffer, file.type || "image/jpeg");

  let ai;
  try {
    ai = await tagPhoto({
      imageBase64: buffer.toString("base64"),
      mediaType: normalizeMediaType(file.type),
    });
  } catch (e) {
    const created = await createPhoto({
      classroomId,
      childIds,
      year,
      takenAt,
      uploadedBy: "admin",
      s3Key,
      filename: file.name,
    });
    return NextResponse.json(
      {
        id: created.id,
        s3Key,
        error: `tagging failed: ${e instanceof Error ? e.message : String(e)}`,
      },
      { status: 200 }
    );
  }

  const created = await createPhoto({
    classroomId,
    childIds,
    year,
    takenAt,
    uploadedBy: "admin",
    s3Key,
    filename: file.name,
    ai,
  });

  return NextResponse.json({ id: created.id, s3Key, ai });
}

function guessExt(mime: string, filename: string): string {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "image/gif") return "gif";
  const m = filename.match(/\.([a-zA-Z0-9]+)$/);
  return (m?.[1] ?? "jpg").toLowerCase();
}

function normalizeMediaType(
  mime: string
): "image/jpeg" | "image/png" | "image/webp" | "image/gif" {
  if (mime === "image/png") return "image/png";
  if (mime === "image/webp") return "image/webp";
  if (mime === "image/gif") return "image/gif";
  return "image/jpeg";
}
