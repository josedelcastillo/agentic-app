import { getAnthropic, CLAUDE_MODEL } from "./anthropic";
import {
  PhotoFilterSchema,
  photoFilterToolJsonSchema,
  type PhotoFilterInput,
} from "./schemas";

export type FilterContext = {
  todayIso: string;
  children: Array<{ id: string; name: string }>;
  classrooms: Array<{ id: string; name: string }>;
};

export type BuildFilterResult = PhotoFilterInput & {
  resolvedChildId?: string;
};

export async function buildFilter(
  query: string,
  ctx: FilterContext
): Promise<BuildFilterResult> {
  const client = getAnthropic();

  const childrenList = ctx.children
    .map((c) => `- ${c.name} (id: ${c.id})`)
    .join("\n");
  const classroomsList = ctx.classrooms
    .map((c) => `- ${c.name} (id: ${c.id})`)
    .join("\n");

  const system = `Conviertes consultas en español de padres/profes a filtros estructurados de búsqueda de fotos.
Hoy es ${ctx.todayIso}.
Niños disponibles:
${childrenList}

Aulas disponibles:
${classroomsList}

Reglas:
- Si el usuario menciona un nombre, ponlo en childName tal cual aparece arriba.
- Si menciona un aula, copia el id (no el nombre) en classroomId.
- "el mes pasado" / "esta semana" / nombres de meses → resuelve a monthFrom/monthTo y year usando la fecha actual.
- textKeywords debe contener 1–4 palabras clave útiles para búsqueda de texto libre.
- Llama siempre a build_photo_filter.`;

  const response = await client.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 512,
    system,
    tools: [
      {
        name: "build_photo_filter",
        description:
          "Traduce una consulta de lenguaje natural en filtros de fotos.",
        input_schema: photoFilterToolJsonSchema,
      },
    ],
    tool_choice: { type: "tool", name: "build_photo_filter" },
    messages: [{ role: "user", content: query }],
  });

  const toolUse = response.content.find((b) => b.type === "tool_use");
  if (!toolUse || toolUse.type !== "tool_use") {
    throw new Error(
      `Claude no devolvió tool_use. stop_reason=${response.stop_reason}`
    );
  }

  const parsed = PhotoFilterSchema.parse(toolUse.input);
  const resolvedChildId = parsed.childName
    ? ctx.children.find(
        (c) => c.name.toLowerCase() === parsed.childName!.toLowerCase()
      )?.id
    : undefined;

  return { ...parsed, resolvedChildId };
}
