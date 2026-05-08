import { randomUUID } from "node:crypto";

export type Child = {
  id: string;
  name: string;
  classroomId: string;
  year: number;
};

export type Classroom = {
  id: string;
  name: string;
  year: number;
};

export type Teacher = {
  id: string;
  name: string;
  classroomId: string;
};

export type PhotoAI = {
  description: string;
  activities: string[];
  objects: string[];
  emotions: string[];
  numChildrenVisible: number;
  suggestedTags: string[];
  model: string;
  taggedAt: string;
};

export type Photo = {
  id: string;
  s3Key: string;
  thumbKey?: string;
  uploadedBy: string;
  classroomId: string;
  childIds: string[];
  year: number;
  takenAt: string;
  status: "pending" | "tagged" | "failed";
  ai?: PhotoAI;
};

type DB = {
  children: Map<string, Child>;
  classrooms: Map<string, Classroom>;
  teachers: Map<string, Teacher>;
  photos: Map<string, Photo>;
};

declare global {
  // eslint-disable-next-line no-var
  var __KP_DB: DB | undefined;
}

function seed(): DB {
  const db: DB = {
    children: new Map(),
    classrooms: new Map(),
    teachers: new Map(),
    photos: new Map(),
  };

  const aurora: Classroom = {
    id: "room-aurora",
    name: "Aula Aurora",
    year: 2026,
  };
  const luna: Classroom = { id: "room-luna", name: "Aula Luna", year: 2026 };
  db.classrooms.set(aurora.id, aurora);
  db.classrooms.set(luna.id, luna);

  const teacherMaria: Teacher = {
    id: "teacher-maria",
    name: "María",
    classroomId: aurora.id,
  };
  const teacherSofia: Teacher = {
    id: "teacher-sofia",
    name: "Sofía",
    classroomId: luna.id,
  };
  db.teachers.set(teacherMaria.id, teacherMaria);
  db.teachers.set(teacherSofia.id, teacherSofia);

  const kids: Child[] = [
    { id: "child-juan", name: "Juan", classroomId: aurora.id, year: 2026 },
    { id: "child-ana", name: "Ana", classroomId: aurora.id, year: 2026 },
    { id: "child-leo", name: "Leo", classroomId: luna.id, year: 2026 },
    { id: "child-mia", name: "Mía", classroomId: luna.id, year: 2026 },
  ];
  for (const k of kids) db.children.set(k.id, k);

  const samplePhotos: Omit<Photo, "id">[] = [
    {
      s3Key: "raw/2026/03/sample-1.jpg",
      thumbKey: "thumbs/2026/03/sample-1.webp",
      uploadedBy: teacherMaria.id,
      classroomId: aurora.id,
      childIds: ["child-juan", "child-ana"],
      year: 2026,
      takenAt: "2026-03-12T10:15:00Z",
      status: "tagged",
      ai: {
        description: "Dos niños leen un libro ilustrado en una alfombra.",
        activities: ["lectura", "sentado"],
        objects: ["libro", "alfombra"],
        emotions: ["calmado", "concentrado"],
        numChildrenVisible: 2,
        suggestedTags: ["lectura", "biblioteca", "alfombra"],
        model: "claude-sonnet-4-6",
        taggedAt: "2026-03-12T10:15:42Z",
      },
    },
    {
      s3Key: "raw/2026/04/sample-2.jpg",
      thumbKey: "thumbs/2026/04/sample-2.webp",
      uploadedBy: teacherMaria.id,
      classroomId: aurora.id,
      childIds: ["child-juan"],
      year: 2026,
      takenAt: "2026-04-02T11:00:00Z",
      status: "tagged",
      ai: {
        description: "Un niño pinta con témperas en una mesa.",
        activities: ["pintura", "manualidades"],
        objects: ["pincel", "tempera", "mesa"],
        emotions: ["feliz"],
        numChildrenVisible: 1,
        suggestedTags: ["pintura", "arte", "tempera"],
        model: "claude-sonnet-4-6",
        taggedAt: "2026-04-02T11:00:30Z",
      },
    },
    {
      s3Key: "raw/2026/04/sample-3.jpg",
      thumbKey: "thumbs/2026/04/sample-3.webp",
      uploadedBy: teacherSofia.id,
      classroomId: luna.id,
      childIds: ["child-leo", "child-mia"],
      year: 2026,
      takenAt: "2026-04-20T09:30:00Z",
      status: "tagged",
      ai: {
        description: "Un grupo de niños juega con bloques de madera.",
        activities: ["juego", "construcción"],
        objects: ["bloques", "madera"],
        emotions: ["divertido", "concentrado"],
        numChildrenVisible: 4,
        suggestedTags: ["bloques", "construcción", "juego"],
        model: "claude-sonnet-4-6",
        taggedAt: "2026-04-20T09:30:55Z",
      },
    },
  ];

  for (const p of samplePhotos) {
    const id = randomUUID();
    db.photos.set(id, { id, ...p });
  }

  return db;
}

function getDB(): DB {
  if (!globalThis.__KP_DB) {
    globalThis.__KP_DB = seed();
  }
  return globalThis.__KP_DB;
}

export async function listChildren(): Promise<Child[]> {
  return Array.from(getDB().children.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
}

export async function getChild(id: string): Promise<Child | undefined> {
  return getDB().children.get(id);
}

export async function listClassrooms(): Promise<Classroom[]> {
  return Array.from(getDB().classrooms.values());
}

export async function listTeachers(): Promise<Teacher[]> {
  return Array.from(getDB().teachers.values());
}

export async function getPhoto(id: string): Promise<Photo | undefined> {
  return getDB().photos.get(id);
}

export async function listPhotosByChild(childId: string): Promise<Photo[]> {
  return Array.from(getDB().photos.values())
    .filter((p) => p.childIds.includes(childId))
    .sort((a, b) => b.takenAt.localeCompare(a.takenAt));
}

export async function listPhotosByYear(year: number): Promise<Photo[]> {
  return Array.from(getDB().photos.values())
    .filter((p) => p.year === year)
    .sort((a, b) => b.takenAt.localeCompare(a.takenAt));
}

export async function listAllPhotos(): Promise<Photo[]> {
  return Array.from(getDB().photos.values()).sort((a, b) =>
    b.takenAt.localeCompare(a.takenAt)
  );
}

export type PhotoFilter = {
  childId?: string;
  classroomId?: string;
  year?: number;
  monthFrom?: number;
  monthTo?: number;
  textKeywords?: string[];
  emotions?: string[];
  activities?: string[];
};

export async function searchPhotos(
  filter: PhotoFilter,
  restrictChildIds?: string[]
): Promise<Photo[]> {
  let results = Array.from(getDB().photos.values());

  if (filter.childId) {
    results = results.filter((p) => p.childIds.includes(filter.childId!));
  }
  if (filter.classroomId) {
    results = results.filter((p) => p.classroomId === filter.classroomId);
  }
  if (filter.year) {
    results = results.filter((p) => p.year === filter.year);
  }
  if (filter.monthFrom || filter.monthTo) {
    results = results.filter((p) => {
      const m = new Date(p.takenAt).getUTCMonth() + 1;
      if (filter.monthFrom && m < filter.monthFrom) return false;
      if (filter.monthTo && m > filter.monthTo) return false;
      return true;
    });
  }

  const lc = (s: string) => s.toLowerCase();

  if (filter.textKeywords?.length) {
    const kws = filter.textKeywords.map(lc);
    results = results.filter((p) => {
      if (!p.ai) return false;
      const haystack = [
        p.ai.description,
        ...p.ai.suggestedTags,
        ...p.ai.activities,
        ...p.ai.objects,
      ]
        .map(lc)
        .join(" ");
      return kws.some((k) => haystack.includes(k));
    });
  }

  if (filter.emotions?.length) {
    const want = filter.emotions.map(lc);
    results = results.filter(
      (p) =>
        p.ai && p.ai.emotions.map(lc).some((e) => want.includes(e))
    );
  }

  if (filter.activities?.length) {
    const want = filter.activities.map(lc);
    results = results.filter(
      (p) =>
        p.ai && p.ai.activities.map(lc).some((a) => want.includes(a))
    );
  }

  if (restrictChildIds?.length) {
    const allowed = new Set(restrictChildIds);
    results = results.filter((p) => p.childIds.some((c) => allowed.has(c)));
  }

  return results.sort((a, b) => b.takenAt.localeCompare(a.takenAt));
}

export async function createPhoto(input: {
  classroomId: string;
  childIds: string[];
  year: number;
  takenAt: string;
  uploadedBy: string;
  filename: string;
  ai?: PhotoAI;
}): Promise<Photo> {
  const id = randomUUID();
  const month = String(new Date(input.takenAt).getUTCMonth() + 1).padStart(
    2,
    "0"
  );
  const photo: Photo = {
    id,
    s3Key: `raw/${input.year}/${month}/${id}-${input.filename}`,
    uploadedBy: input.uploadedBy,
    classroomId: input.classroomId,
    childIds: input.childIds,
    year: input.year,
    takenAt: input.takenAt,
    status: input.ai ? "tagged" : "pending",
    ai: input.ai,
  };
  getDB().photos.set(id, photo);
  return photo;
}

export async function updatePhotoAI(
  id: string,
  ai: PhotoAI
): Promise<Photo | undefined> {
  const db = getDB();
  const p = db.photos.get(id);
  if (!p) return undefined;
  const updated: Photo = { ...p, ai, status: "tagged" };
  db.photos.set(id, updated);
  return updated;
}
