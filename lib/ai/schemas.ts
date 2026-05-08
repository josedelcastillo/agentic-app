import { z } from "zod";

export const PhotoMetadataSchema = z.object({
  description: z.string().min(1).max(280),
  activities: z.array(z.string()).default([]),
  objects: z.array(z.string()).default([]),
  emotions: z.array(z.string()).default([]),
  numChildrenVisible: z.number().int().min(0),
  suggestedTags: z.array(z.string()).default([]),
});
export type PhotoMetadata = z.infer<typeof PhotoMetadataSchema>;

export const photoMetadataToolJsonSchema = {
  type: "object" as const,
  required: [
    "description",
    "activities",
    "objects",
    "emotions",
    "numChildrenVisible",
    "suggestedTags",
  ],
  properties: {
    description: {
      type: "string",
      maxLength: 280,
      description:
        "Una frase neutral en español describiendo la escena, sin nombres de niños.",
    },
    activities: {
      type: "array",
      items: { type: "string" },
      description: "Verbos cortos en español: lectura, juego, pintura, etc.",
    },
    objects: {
      type: "array",
      items: { type: "string" },
      description: "Objetos visibles: libro, pelota, mesa, alfombra, etc.",
    },
    emotions: {
      type: "array",
      items: { type: "string" },
      description:
        "Emociones aparentes (sin identificar individuos): feliz, calmado, concentrado.",
    },
    numChildrenVisible: {
      type: "integer",
      minimum: 0,
      description: "Cuántas figuras infantiles aparecen.",
    },
    suggestedTags: {
      type: "array",
      items: { type: "string" },
      description: "Palabras clave en español para búsqueda libre.",
    },
  },
};

export const PhotoFilterSchema = z.object({
  childName: z.string().optional(),
  classroomId: z.string().optional(),
  year: z.number().int().optional(),
  monthFrom: z.number().int().min(1).max(12).optional(),
  monthTo: z.number().int().min(1).max(12).optional(),
  textKeywords: z.array(z.string()).default([]),
  emotions: z.array(z.string()).default([]),
  activities: z.array(z.string()).default([]),
});
export type PhotoFilterInput = z.infer<typeof PhotoFilterSchema>;

export const photoFilterToolJsonSchema = {
  type: "object" as const,
  required: ["textKeywords"],
  properties: {
    childName: {
      type: "string",
      description: "Nombre del niño si la consulta lo menciona.",
    },
    classroomId: { type: "string", description: "ID del aula si se menciona." },
    year: { type: "integer", description: "Año si se menciona." },
    monthFrom: { type: "integer", minimum: 1, maximum: 12 },
    monthTo: { type: "integer", minimum: 1, maximum: 12 },
    textKeywords: {
      type: "array",
      items: { type: "string" },
      description:
        "Palabras clave en español para buscar en descripción/tags/activities.",
    },
    emotions: { type: "array", items: { type: "string" } },
    activities: { type: "array", items: { type: "string" } },
  },
};
