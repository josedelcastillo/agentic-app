import * as mock from "./mock";
import * as ddb from "./photos";
import type { Photo, PhotoAI, PhotoFilter, Child, Classroom } from "./mock";

const useDb = () => Boolean(process.env.PHOTOS_TABLE);

export type { Photo, PhotoAI, PhotoFilter, Child, Classroom };

export async function listChildren(): Promise<Child[]> {
  return useDb() ? ddb.listChildrenDb() : mock.listChildren();
}

export async function listClassrooms(): Promise<Classroom[]> {
  return useDb() ? ddb.listClassroomsDb() : mock.listClassrooms();
}

export async function listTeachers() {
  return useDb() ? [] : mock.listTeachers();
}

export async function getPhoto(id: string): Promise<Photo | undefined> {
  return useDb() ? ddb.getPhotoById(id) : mock.getPhoto(id);
}

export async function listPhotosByChild(
  childId: string
): Promise<Photo[]> {
  return useDb()
    ? ddb.listPhotosByChild(childId)
    : mock.listPhotosByChild(childId);
}

export async function listAllPhotos(): Promise<Photo[]> {
  if (useDb()) {
    return ddb.listPhotosByYear(new Date().getUTCFullYear());
  }
  return mock.listAllPhotos();
}

export async function searchPhotos(
  filter: PhotoFilter,
  restrictChildIds?: string[]
): Promise<Photo[]> {
  return useDb()
    ? ddb.searchPhotosDb(filter, restrictChildIds)
    : mock.searchPhotos(filter, restrictChildIds);
}

export async function createPhoto(input: {
  classroomId: string;
  childIds: string[];
  year: number;
  takenAt: string;
  uploadedBy: string;
  s3Key: string;
  filename?: string;
  ai?: PhotoAI;
}): Promise<Photo> {
  if (useDb()) {
    return ddb.putPhoto({
      classroomId: input.classroomId,
      childIds: input.childIds,
      year: input.year,
      takenAt: input.takenAt,
      uploadedBy: input.uploadedBy,
      s3Key: input.s3Key,
      ai: input.ai,
    });
  }
  return mock.createPhoto({
    classroomId: input.classroomId,
    childIds: input.childIds,
    year: input.year,
    takenAt: input.takenAt,
    uploadedBy: input.uploadedBy,
    filename: input.filename ?? "upload.jpg",
    ai: input.ai,
  });
}

export async function updatePhotoAI(
  id: string,
  ai: PhotoAI,
  thumbKey?: string
): Promise<void> {
  if (useDb()) {
    return ddb.updatePhotoAI(id, ai, thumbKey);
  }
  await mock.updatePhotoAI(id, ai);
}
