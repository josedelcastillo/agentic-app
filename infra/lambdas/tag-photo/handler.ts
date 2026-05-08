import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  UpdateCommand,
  QueryCommand,
} from "@aws-sdk/lib-dynamodb";
import sharp from "sharp";
import { tagPhoto } from "../../../lib/ai/tagPhoto";

type S3Event = {
  Records: Array<{
    s3: { bucket: { name: string }; object: { key: string } };
  }>;
};

const s3 = new S3Client({});
const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE = process.env.PHOTOS_TABLE!;

async function streamToBuffer(
  body: AsyncIterable<Uint8Array>
): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  for await (const c of body) chunks.push(c);
  return Buffer.concat(chunks);
}

async function findPhotoIdByKey(s3Key: string): Promise<string | undefined> {
  const year = parseInt(s3Key.split("/")[1] ?? "0", 10);
  if (!year) return undefined;
  const out = await doc.send(
    new QueryCommand({
      TableName: TABLE,
      IndexName: "gsi1",
      KeyConditionExpression: "gsi1pk = :pk",
      FilterExpression: "s3Key = :k",
      ExpressionAttributeValues: { ":pk": `YEAR#${year}`, ":k": s3Key },
    })
  );
  return (out.Items?.[0]?.id as string) ?? undefined;
}

export async function handler(event: S3Event) {
  for (const r of event.Records) {
    const Bucket = r.s3.bucket.name;
    const Key = decodeURIComponent(r.s3.object.key.replace(/\+/g, " "));
    if (!Key.startsWith("raw/")) continue;

    const obj = await s3.send(new GetObjectCommand({ Bucket, Key }));
    const bytes = await streamToBuffer(obj.Body as AsyncIterable<Uint8Array>);
    const contentType = obj.ContentType ?? "image/jpeg";

    const thumb = await sharp(bytes)
      .rotate()
      .resize({ width: 800, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
    const thumbKey = "thumbs/" + Key.replace(/^raw\//, "").replace(/\.[^.]+$/, ".webp");
    await s3.send(
      new PutObjectCommand({
        Bucket,
        Key: thumbKey,
        Body: thumb,
        ContentType: "image/webp",
      })
    );

    const photoId = await findPhotoIdByKey(Key);

    const ai = await tagPhoto({
      imageBase64: bytes.toString("base64"),
      mediaType: normalizeMediaType(contentType),
    });

    if (photoId) {
      await doc.send(
        new UpdateCommand({
          TableName: TABLE,
          Key: { pk: `PHOTO#${photoId}`, sk: "META" },
          UpdateExpression:
            "SET ai = :ai, thumbKey = :tk, #s = :tagged",
          ExpressionAttributeNames: { "#s": "status" },
          ExpressionAttributeValues: {
            ":ai": ai,
            ":tk": thumbKey,
            ":tagged": "tagged",
          },
        })
      );
    }
  }
  return { ok: true };
}

function normalizeMediaType(
  mime: string
): "image/jpeg" | "image/png" | "image/webp" | "image/gif" {
  if (mime === "image/png") return "image/png";
  if (mime === "image/webp") return "image/webp";
  if (mime === "image/gif") return "image/gif";
  return "image/jpeg";
}
