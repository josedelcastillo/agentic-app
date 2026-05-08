export const k = {
  child: (id: string) => ({ pk: `CHILD#${id}`, sk: "META" }),
  classroom: (id: string) => ({ pk: `CLASSROOM#${id}`, sk: "META" }),
  teacher: (id: string) => ({ pk: `TEACHER#${id}`, sk: "META" }),
  photo: (id: string) => ({ pk: `PHOTO#${id}`, sk: "META" }),
  photoChildLink: (photoId: string, childId: string) => ({
    pk: `PHOTO#${photoId}`,
    sk: `CHILD#${childId}`,
  }),
  parentLink: (parentSub: string, childId: string) => ({
    pk: `PARENT#${parentSub}`,
    sk: `CHILD#${childId}`,
  }),
};

export const gsi = {
  byYear: (year: number, ts: string, photoId: string) => ({
    gsi1pk: `YEAR#${year}`,
    gsi1sk: `PHOTO#${ts}#${photoId}`,
  }),
  byChild: (childId: string, ts: string) => ({
    gsi2pk: `CHILD#${childId}`,
    gsi2sk: `PHOTO#${ts}`,
  }),
  byClassroom: (classroomId: string, ts: string) => ({
    gsi3pk: `CLASSROOM#${classroomId}`,
    gsi3sk: `PHOTO#${ts}`,
  }),
};

export const GSI1 = "gsi1";
export const GSI2 = "gsi2";
export const GSI3 = "gsi3";
