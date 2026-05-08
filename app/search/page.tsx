import {
  searchPhotos,
  listChildren,
  listClassrooms,
  type PhotoFilter,
} from "@/lib/db";
import {
  getCurrentRole,
  getAllChildIdsForCurrentParent,
} from "@/lib/auth/session";
import { PhotoCard } from "@/lib/ui/PhotoCard";
import { buildFilter } from "@/lib/ai/buildFilter";

type FilterTrace = {
  raw: PhotoFilter;
  resolvedChildName?: string;
  error?: string;
};

async function runSearch(
  q: string,
  restrictChildIds?: string[]
): Promise<{ photos: Awaited<ReturnType<typeof searchPhotos>>; trace: FilterTrace }> {
  const [children, classrooms] = await Promise.all([
    listChildren(),
    listClassrooms(),
  ]);

  let trace: FilterTrace = { raw: {} };
  let filter: PhotoFilter = {};

  try {
    const result = await buildFilter(q, {
      todayIso: new Date().toISOString().slice(0, 10),
      children: children.map((c) => ({ id: c.id, name: c.name })),
      classrooms: classrooms.map((c) => ({ id: c.id, name: c.name })),
    });
    filter = {
      childId: result.resolvedChildId,
      classroomId: result.classroomId,
      year: result.year,
      monthFrom: result.monthFrom,
      monthTo: result.monthTo,
      textKeywords: result.textKeywords,
      emotions: result.emotions,
      activities: result.activities,
    };
    trace = {
      raw: filter,
      resolvedChildName: result.childName,
    };
  } catch (e) {
    trace.error = e instanceof Error ? e.message : String(e);
  }

  const photos = await searchPhotos(filter, restrictChildIds);
  return { photos, trace };
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const role = await getCurrentRole();
  const { q = "" } = await searchParams;
  const restrict =
    role.kind === "parent"
      ? await getAllChildIdsForCurrentParent()
      : undefined;
  const { photos, trace } = q
    ? await runSearch(q, restrict)
    : { photos: [], trace: { raw: {} as PhotoFilter } };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Buscar fotos</h1>
      <p className="text-sm text-neutral-600">
        Claude traduce tu pregunta en filtros estructurados (forzando{" "}
        <code>tool_use</code>) y luego buscamos en el catálogo.
      </p>

      <form className="flex gap-2" method="GET">
        <input
          name="q"
          defaultValue={q}
          placeholder="ej. fotos de Juan leyendo en marzo"
          className="flex-1 rounded border border-neutral-300 p-2"
        />
        <button
          type="submit"
          className="rounded bg-black px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
        >
          Buscar
        </button>
      </form>

      {q && (
        <>
          {trace.error ? (
            <p className="rounded bg-red-50 p-3 text-sm text-red-800">
              No pude llamar a Claude: {trace.error}
            </p>
          ) : (
            <details className="rounded border border-neutral-200 bg-neutral-50 p-3 text-xs">
              <summary className="cursor-pointer text-neutral-600">
                Filtro generado por Claude
              </summary>
              <pre className="mt-2 overflow-x-auto">
                {JSON.stringify(
                  { ...trace.raw, resolvedChildName: trace.resolvedChildName },
                  null,
                  2
                )}
              </pre>
            </details>
          )}

          <p className="text-sm text-neutral-500">
            {photos.length}{" "}
            {photos.length === 1 ? "resultado" : "resultados"}
            {role.kind === "parent" &&
              ` (filtrado a fotos de ${role.childName})`}
          </p>
          {photos.length > 0 && (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {photos.map((p) => (
                <li key={p.id}>
                  <PhotoCard photo={p} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
