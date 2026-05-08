import { getAnthropic, CLAUDE_MODEL } from "./anthropic";
import {
  photoFilterToolJsonSchema,
  PhotoFilterSchema,
} from "./schemas";
import {
  searchPhotos,
  getPhoto,
  type Photo,
  type PhotoFilter,
} from "@/lib/db";

export type AgentEvent =
  | { type: "thought"; text: string }
  | { type: "tool_call"; tool: string; input: unknown }
  | { type: "tool_result"; tool: string; preview: string }
  | { type: "final"; text: string; photoIds: string[] }
  | { type: "error"; message: string };

const TOOLS = [
  {
    name: "search_photos",
    description:
      "Busca fotos en el catálogo. Devuelve hasta 20 resultados ordenados por fecha desc.",
    input_schema: photoFilterToolJsonSchema,
  },
  {
    name: "get_photo_details",
    description:
      "Devuelve la metadata IA completa (descripción, tags, emociones) de una foto por id.",
    input_schema: {
      type: "object" as const,
      required: ["photoId"],
      properties: { photoId: { type: "string" } },
    },
  },
  {
    name: "answer",
    description:
      "Devuelve la respuesta final al usuario una vez tengas suficiente información.",
    input_schema: {
      type: "object" as const,
      required: ["text", "photoIds"],
      properties: {
        text: {
          type: "string",
          description:
            "Resumen breve en español de los hallazgos para el usuario.",
        },
        photoIds: {
          type: "array",
          items: { type: "string" },
          description: "Hasta 12 ids de fotos relevantes.",
        },
      },
    },
  },
];

type ToolUseBlock = {
  type: "tool_use";
  id: string;
  name: string;
  input: Record<string, unknown>;
};
type TextBlock = { type: "text"; text: string };

async function runTool(
  name: string,
  input: Record<string, unknown>,
  restrictChildIds?: string[]
): Promise<unknown> {
  if (name === "search_photos") {
    const parsed = PhotoFilterSchema.parse(input);
    const filter: PhotoFilter = {
      classroomId: parsed.classroomId,
      year: parsed.year,
      monthFrom: parsed.monthFrom,
      monthTo: parsed.monthTo,
      textKeywords: parsed.textKeywords,
      emotions: parsed.emotions,
      activities: parsed.activities,
    };
    const results = await searchPhotos(filter, restrictChildIds);
    return results.slice(0, 20).map((p) => ({
      id: p.id,
      takenAt: p.takenAt,
      classroomId: p.classroomId,
      childIds: p.childIds,
      description: p.ai?.description,
      tags: p.ai?.suggestedTags,
      activities: p.ai?.activities,
    }));
  }
  if (name === "get_photo_details") {
    const photoId = String(input.photoId);
    const p = await getPhoto(photoId);
    if (!p) return { error: "no encontrada" };
    if (
      restrictChildIds &&
      !p.childIds.some((c) => restrictChildIds.includes(c))
    ) {
      return { error: "no autorizada" };
    }
    return p;
  }
  return { error: `tool desconocida: ${name}` };
}

export async function* agenticSearch(args: {
  query: string;
  restrictChildIds?: string[];
  childrenList: Array<{ id: string; name: string }>;
  classroomsList: Array<{ id: string; name: string }>;
  maxIterations?: number;
}): AsyncGenerator<AgentEvent> {
  const max = args.maxIterations ?? 5;
  const client = getAnthropic();

  const childrenLines = args.childrenList
    .map((c) => `- ${c.name} (id: ${c.id})`)
    .join("\n");
  const classroomsLines = args.classroomsList
    .map((c) => `- ${c.name} (id: ${c.id})`)
    .join("\n");

  const system = `Eres un asistente que ayuda a encontrar fotos en una biblioteca de un jardín de infancia.
Hoy es ${new Date().toISOString().slice(0, 10)}.
Niños:
${childrenLines}
Aulas:
${classroomsLines}

Procedimiento:
1. Si la consulta es ambigua, llama a search_photos con tu mejor interpretación.
2. Si los resultados parecen poco relevantes, refina (sinónimos, otra fecha) y vuelve a buscar.
3. Si necesitas detalles de una foto concreta, llama a get_photo_details.
4. Cuando tengas suficiente, llama a answer con un resumen y hasta 12 photoIds relevantes.
5. Llama siempre a alguna tool — no respondas con texto suelto.`;

  const messages: Array<{
    role: "user" | "assistant";
    content: unknown;
  }> = [{ role: "user", content: args.query }];

  for (let i = 0; i < max; i++) {
    const response = await client.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 1024,
      system,
      tools: TOOLS,
      messages: messages as Parameters<typeof client.messages.create>[0]["messages"],
    });

    const blocks = response.content as Array<TextBlock | ToolUseBlock>;
    const text = blocks
      .filter((b): b is TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();
    if (text) yield { type: "thought", text };

    const toolUses = blocks.filter(
      (b): b is ToolUseBlock => b.type === "tool_use"
    );

    if (response.stop_reason !== "tool_use" || toolUses.length === 0) {
      yield {
        type: "error",
        message: `Claude paró sin llamar tools (stop_reason=${response.stop_reason}).`,
      };
      return;
    }

    messages.push({ role: "assistant", content: blocks });

    const toolResults: Array<{
      type: "tool_result";
      tool_use_id: string;
      content: string;
    }> = [];

    for (const t of toolUses) {
      yield { type: "tool_call", tool: t.name, input: t.input };

      if (t.name === "answer") {
        const out = t.input as { text: string; photoIds: string[] };
        yield {
          type: "final",
          text: out.text,
          photoIds: out.photoIds ?? [],
        };
        return;
      }

      const result = await runTool(t.name, t.input, args.restrictChildIds);
      const preview =
        Array.isArray(result) && result.length
          ? `${result.length} resultado(s)`
          : JSON.stringify(result).slice(0, 120);
      yield { type: "tool_result", tool: t.name, preview };

      toolResults.push({
        type: "tool_result",
        tool_use_id: t.id,
        content: JSON.stringify(result),
      });
    }

    messages.push({ role: "user", content: toolResults });
  }

  yield {
    type: "error",
    message: `Se alcanzó el máximo de ${max} iteraciones sin respuesta final.`,
  };
}
