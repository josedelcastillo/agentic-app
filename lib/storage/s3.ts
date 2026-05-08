import type { StorageBackend } from "./index";

let _ctx: {
  client: import("@aws-sdk/client-s3").S3Client;
  bucket: string;
} | null = null;

async function getCtx() {
  if (_ctx) return _ctx;
  const bucket = process.env.PHOTO_BUCKET;
  if (!bucket) {
    throw new Error("PHOTO_BUCKET no configurado para storage S3");
  }
  const { S3Client } = await import("@aws-sdk/client-s3");
  _ctx = { client: new S3Client({}), bucket };
  return _ctx;
}

export function s3Storage(): StorageBackend {
  return {
    async put(key, body, contentType) {
      const { client, bucket } = await getCtx();
      const { PutObjectCommand } = await import("@aws-sdk/client-s3");
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
        })
      );
      return { key };
    },
    async get(key) {
      const { client, bucket } = await getCtx();
      const { GetObjectCommand } = await import("@aws-sdk/client-s3");
      const out = await client.send(
        new GetObjectCommand({ Bucket: bucket, Key: key })
      );
      const chunks: Uint8Array[] = [];
      const stream = out.Body as AsyncIterable<Uint8Array>;
      for await (const c of stream) chunks.push(c);
      return {
        body: Buffer.concat(chunks),
        contentType: out.ContentType ?? "application/octet-stream",
      };
    },
    async getUrl(key) {
      const { client, bucket } = await getCtx();
      const { GetObjectCommand } = await import("@aws-sdk/client-s3");
      const { getSignedUrl } = await import(
        "@aws-sdk/s3-request-presigner"
      );
      return getSignedUrl(
        client,
        new GetObjectCommand({ Bucket: bucket, Key: key }),
        { expiresIn: 900 }
      );
    },
    async getPresignedPutUrl(key, contentType, expiresInSeconds = 900) {
      const { client, bucket } = await getCtx();
      const { PutObjectCommand } = await import("@aws-sdk/client-s3");
      const { getSignedUrl } = await import(
        "@aws-sdk/s3-request-presigner"
      );
      return getSignedUrl(
        client,
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          ContentType: contentType,
        }),
        { expiresIn: expiresInSeconds }
      );
    },
  };
}
