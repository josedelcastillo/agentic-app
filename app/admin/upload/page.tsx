import { requireAdmin } from "@/lib/auth/session";
import { listChildren, listClassrooms } from "@/lib/db";
import { UploadForm } from "./UploadForm";

export default async function UploadPage() {
  await requireAdmin();
  const [children, classrooms] = await Promise.all([
    listChildren(),
    listClassrooms(),
  ]);

  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">Subir fotos</h1>
      <p className="text-sm text-neutral-600">
        Arrastra fotos JPG/PNG. Cada una se enviará a Claude Vision para
        auto-etiquetado y se guardará en el catálogo.
      </p>
      <UploadForm
        children={children.map((c) => ({ id: c.id, name: c.name }))}
        classrooms={classrooms.map((c) => ({
          id: c.id,
          name: c.name,
          year: c.year,
        }))}
      />
    </div>
  );
}
