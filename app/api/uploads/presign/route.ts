import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { requireAdmin } from "@/lib/auth/session";
import { getStorage } from "@/lib/storage";
import { createPhoto } from "@/lib/db";

export const runtime = "nodejs";

type Req = {
  files: Array<{
    filename: string;
    contentType: string;
    classroomId: string;
    childIds: string[];
    takenAt: string;
  }>;
};

export async function POST(req: Request) {
  await requireAdmin();
  const body = (await req.json()) as Req;
  const storage = getStorage();
  if (!storage.getPresignedPutUrl) {
    return NextResponse.json(
      {
        error:
          "Storage backend no soporta presigned URLs. En Fase 3 con PHOTO_BUCKET seteado funcionará.",
      },
      { status: 501 }
    );
  }

  const out = await Promise.all(
    body.files.map(async (f) => {
      const id = randomUUID();
      const date = new Date(f.takenAt);
      const year = date.getUTCFullYear();
      const month = String(date.getUTCMonth() + 1).padStart(2, "0");
      const ext = (f.filename.split(".").pop() ?? "jpg").toLowerCase();
      const s3Key = `raw/${year}/${month}/${id}.${ext}`;
      const url = await storage.getPresignedPutUrl!(s3Key, f.contentType, 900);

      const photo = await createPhoto({
        classroomId: f.classroomId,
        childIds: f.childIds,
        year,
        takenAt: date.toISOString(),
        uploadedBy: "admin",
        s3Key,
        filename: f.filename,
      });

      return { photoId: photo.id, s3Key, putUrl: url };
    })
  );

  return NextResponse.json({ uploads: out });
}
