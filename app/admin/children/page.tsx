import { requireAdmin } from "@/lib/auth/session";
import { listChildren, listClassrooms } from "@/lib/db";

export default async function AdminChildrenPage() {
  await requireAdmin();
  const [children, classrooms] = await Promise.all([
    listChildren(),
    listClassrooms(),
  ]);
  const classroomById = new Map(classrooms.map((c) => [c.id, c]));

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Niños</h1>
      <p className="text-sm text-neutral-600">
        Fase 1: lectura del mock store. CRUD completo en Fase 4 cuando
        integremos Cognito.
      </p>
      <table className="w-full border-collapse rounded-lg border border-neutral-200 bg-white text-sm">
        <thead className="bg-neutral-50 text-left">
          <tr>
            <th className="border-b border-neutral-200 p-2">Nombre</th>
            <th className="border-b border-neutral-200 p-2">Aula</th>
            <th className="border-b border-neutral-200 p-2">Año</th>
          </tr>
        </thead>
        <tbody>
          {children.map((c) => (
            <tr key={c.id}>
              <td className="border-b border-neutral-100 p-2">{c.name}</td>
              <td className="border-b border-neutral-100 p-2">
                {classroomById.get(c.classroomId)?.name ?? c.classroomId}
              </td>
              <td className="border-b border-neutral-100 p-2">{c.year}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
