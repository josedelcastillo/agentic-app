import { getAnthropic, CLAUDE_MODEL } from "./anthropic";
import {
  PhotoMetadataSchema,
  photoMetadataToolJsonSchema,
  type PhotoMetadata,
} from "./schemas";

export type TagPhotoInput = {
  imageBase64: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif";
};

export type TagPhotoResult = PhotoMetadata & {
  model: string;
  taggedAt: string;
};

const SYSTEM_PROMPT = `Eres un asistente que cataloga fotos para una biblioteca digital de un jardín de infancia.
Reglas:
- Describe lo que se ve, sin inventar nombres de personas.
- Usa español neutro.
- No reveles datos sensibles (caras reconocibles, nombres en pantalla, ubicaciones).
- Devuelve siempre una llamada a la herramienta record_photo_metadata.`;

export async function tagPhoto(input: TagPhotoInput): Promise<TagPhotoResult> {
  const client = getAnthropic();

  const response = await client.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    tools: [
      {
        name: "record_photo_metadata",
        description:
          "Registra metadatos estructurados extraídos de una foto del jardín.",
        input_schema: photoMetadataToolJsonSchema,
      },
    ],
    tool_choice: { type: "tool", name: "record_photo_metadata" },
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: {
              type: "base64",
              media_type: input.mediaType,
              data: input.imageBase64,
            },
          },
          {
            type: "text",
            text: "Analiza esta foto del jardín y llama a record_photo_metadata.",
          },
        ],
      },
    ],
  });

  const toolUse = response.content.find((b) => b.type === "tool_use");
  if (!toolUse || toolUse.type !== "tool_use") {
    throw new Error(
      `Claude no devolvió tool_use. stop_reason=${response.stop_reason}`
    );
  }

  const parsed = PhotoMetadataSchema.parse(toolUse.input);

  return {
    ...parsed,
    model: CLAUDE_MODEL,
    taggedAt: new Date().toISOString(),
  };
}
