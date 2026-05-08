import {
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
  BatchWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { randomUUID } from "node:crypto";
import { getDoc, getTableName } from "./client";
import { k, gsi, GSI1, GSI2, GSI3 } from "./keys";
import type { Photo, PhotoAI, PhotoFilter, Child, Classroom } from "./mock";

function photoToItem(p: Photo) {
  return {
    ...k.photo(p.id),
    ...gsi.byYear(p.year, p.takenAt, p.id),
    ...gsi.byClassroom(p.classroomId, p.takenAt),
    type: "PHOTO",
    id: p.id,
    s3Key: p.s3Key,
    thumbKey: p.thumbKey,
    uploadedBy: p.uploadedBy,
    classroomId: p.classroomId,
    childIds: p.childIds,
    year: p.year,
    takenAt: p.takenAt,
    status: p.status,
    ai: p.ai,
  };
}

function itemToPhoto(item: Record<string, unknown>): Photo {
  return {
    id: item.id as string,
    s3Key: item.s3Key as string,
    thumbKey: item.thumbKey as string | undefined,
    uploadedBy: item.uploadedBy as string,
    classroomId: item.classroomId as string,
    childIds: (item.childIds as string[]) ?? [],
    year: item.year as number,
    takenAt: item.takenAt as string,
    status: item.status as Photo["status"],
    ai: item.ai as PhotoAI | undefined,
  };
}

export async function putPhoto(input: {
  classroomId: string;
  childIds: string[];
  year: number;
  takenAt: string;
  uploadedBy: string;
  s3Key: string;
  thumbKey?: string;
  status?: Photo["status"];
  ai?: PhotoAI;
}): Promise<Photo> {
  const id = randomUUID();
  const photo: Photo = {
    id,
    s3Key: input.s3Key,
    thumbKey: input.thumbKey,
    uploadedBy: input.uploadedBy,
    classroomId: input.classroomId,
    childIds: input.childIds,
    year: input.year,
    takenAt: input.takenAt,
    status: input.status ?? (input.ai ? "tagged" : "pending"),
    ai: input.ai,
  };
  const doc = getDoc();
  const TableName = getTableName();

  await doc.send(
    new PutCommand({ TableName, Item: photoToItem(photo) })
  );

  if (input.childIds.length) {
    const writes = input.childIds.map((cid) => ({
      PutRequest: {
        Item: {
          ...k.photoChildLink(id, cid),
          ...gsi.byChild(cid, input.takenAt),
          type: "PHOTO_CHILD_LINK",
          photoId: id,
          childId: cid,
        },
      },
    }));
    for (let i = 0; i < writes.length; i += 25) {
      await doc.send(
        new BatchWriteCommand({
          RequestItems: { [TableName]: writes.slice(i, i + 25) },
        })
      );
    }
  }

  return photo;
}

export async function getPhotoById(id: string): Promise<Photo | undefined> {
  const out = await getDoc().send(
    new GetCommand({ TableName: getTableName(), Key: k.photo(id) })
  );
  return out.Item ? itemToPhoto(out.Item) : undefined;
}

export async function updatePhotoAI(
  id: string,
  ai: PhotoAI,
  thumbKey?: string
): Promise<void> {
  await getDoc().send(
    new UpdateCommand({
      TableName: getTableName(),
      Key: k.photo(id),
      UpdateExpression:
        "SET ai = :ai, #s = :tagged" + (thumbKey ? ", thumbKey = :tk" : ""),
      ExpressionAttributeNames: { "#s": "status" },
      ExpressionAttributeValues: {
        ":ai": ai,
        ":tagged": "tagged" satisfies Photo["status"],
        ...(thumbKey ? { ":tk": thumbKey } : {}),
      },
    })
  );
}

async function queryPhotos(args: {
  IndexName: string;
  KeyConditionExpression: string;
  ExpressionAttributeValues: Record<string, unknown>;
  ScanIndexForward?: boolean;
  Limit?: number;
}): Promise<Photo[]> {
  const out = await getDoc().send(
    new QueryCommand({
      TableName: getTableName(),
      ScanIndexForward: false,
      ...args,
    })
  );
  const items = out.Items ?? [];
  if (args.IndexName === GSI2) {
    const photoIds = Array.from(new Set(items.map((r) => r.photoId as string)));
    const fetched = await Promise.all(photoIds.map(getPhotoById));
    return fetched.filter((p): p is Photo => Boolean(p));
  }
  return items.filter((r) => r.type === "PHOTO").map(itemToPhoto);
}

export async function listPhotosByChild(childId: string): Promise<Photo[]> {
  return queryPhotos({
    IndexName: GSI2,
    KeyConditionExpression: "gsi2pk = :pk",
    ExpressionAttributeValues: { ":pk": `CHILD#${childId}` },
  });
}

export async function listPhotosByYear(year: number): Promise<Photo[]> {
  return queryPhotos({
    IndexName: GSI1,
    KeyConditionExpression: "gsi1pk = :pk",
    ExpressionAttributeValues: { ":pk": `YEAR#${year}` },
  });
}

export async function listPhotosByClassroom(
  classroomId: string
): Promise<Photo[]> {
  return queryPhotos({
    IndexName: GSI3,
    KeyConditionExpression: "gsi3pk = :pk",
    ExpressionAttributeValues: { ":pk": `CLASSROOM#${classroomId}` },
  });
}

export async function searchPhotosDb(
  filter: PhotoFilter,
  restrictChildIds?: string[]
): Promise<Photo[]> {
  let candidates: Photo[] = [];
  if (filter.childId) {
    candidates = await listPhotosByChild(filter.childId);
  } else if (filter.classroomId) {
    candidates = await listPhotosByClassroom(filter.classroomId);
  } else if (filter.year) {
    candidates = await listPhotosByYear(filter.year);
  } else {
    candidates = await listPhotosByYear(new Date().getUTCFullYear());
  }

  const lc = (s: string) => s.toLowerCase();
  let out = candidates;

  if (filter.year) out = out.filter((p) => p.year === filter.year);
  if (filter.classroomId)
    out = out.filter((p) => p.classroomId === filter.classroomId);
  if (filter.monthFrom || filter.monthTo) {
    out = out.filter((p) => {
      const m = new Date(p.takenAt).getUTCMonth() + 1;
      if (filter.monthFrom && m < filter.monthFrom) return false;
      if (filter.monthTo && m > filter.monthTo) return false;
      return true;
    });
  }
  if (filter.textKeywords?.length) {
    const kws = filter.textKeywords.map(lc);
    out = out.filter((p) => {
      if (!p.ai) return false;
      const hay = [
        p.ai.description,
        ...p.ai.suggestedTags,
        ...p.ai.activities,
        ...p.ai.objects,
      ]
        .map(lc)
        .join(" ");
      return kws.some((kw) => hay.includes(kw));
    });
  }
  if (filter.emotions?.length) {
    const want = filter.emotions.map(lc);
    out = out.filter(
      (p) => p.ai && p.ai.emotions.map(lc).some((e) => want.includes(e))
    );
  }
  if (filter.activities?.length) {
    const want = filter.activities.map(lc);
    out = out.filter(
      (p) => p.ai && p.ai.activities.map(lc).some((a) => want.includes(a))
    );
  }
  if (restrictChildIds?.length) {
    const allowed = new Set(restrictChildIds);
    out = out.filter((p) => p.childIds.some((c) => allowed.has(c)));
  }
  return out.sort((a, b) => b.takenAt.localeCompare(a.takenAt));
}

export async function listChildrenDb(): Promise<Child[]> {
  const { ScanCommand } = await import("@aws-sdk/lib-dynamodb");
  const out = await getDoc().send(
    new ScanCommand({
      TableName: getTableName(),
      FilterExpression: "#t = :t",
      ExpressionAttributeNames: { "#t": "type" },
      ExpressionAttributeValues: { ":t": "CHILD" },
    })
  );
  return (out.Items ?? []).map((i) => ({
    id: i.id as string,
    name: i.name as string,
    classroomId: i.classroomId as string,
    year: i.year as number,
  }));
}

export async function listClassroomsDb(): Promise<Classroom[]> {
  const { ScanCommand } = await import("@aws-sdk/lib-dynamodb");
  const out = await getDoc().send(
    new ScanCommand({
      TableName: getTableName(),
      FilterExpression: "#t = :t",
      ExpressionAttributeNames: { "#t": "type" },
      ExpressionAttributeValues: { ":t": "CLASSROOM" },
    })
  );
  return (out.Items ?? []).map((i) => ({
    id: i.id as string,
    name: i.name as string,
    year: i.year as number,
  }));
}

export async function putChildDb(c: Child): Promise<void> {
  await getDoc().send(
    new PutCommand({
      TableName: getTableName(),
      Item: {
        ...k.child(c.id),
        gsi1pk: `YEAR#${c.year}`,
        gsi1sk: `CHILD#${c.name}`,
        gsi3pk: `CLASSROOM#${c.classroomId}`,
        gsi3sk: `CHILD#${c.id}`,
        type: "CHILD",
        id: c.id,
        name: c.name,
        classroomId: c.classroomId,
        year: c.year,
      },
    })
  );
}

export async function putClassroomDb(c: Classroom): Promise<void> {
  await getDoc().send(
    new PutCommand({
      TableName: getTableName(),
      Item: {
        ...k.classroom(c.id),
        gsi1pk: `YEAR#${c.year}`,
        gsi1sk: `CLASSROOM#${c.name}`,
        type: "CLASSROOM",
        id: c.id,
        name: c.name,
        year: c.year,
      },
    })
  );
}
