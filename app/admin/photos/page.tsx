import { requireAdmin } from "@/lib/auth/session";
import { listAllPhotos } from "@/lib/db";
import { PhotoCard } from "@/lib/ui/PhotoCard";

export default async function AdminPhotosPage() {
  await requireAdmin();
  const photos = await listAllPhotos();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Todas las fotos</h1>
      <p className="text-sm text-neutral-600">
        Vista de admin. {photos.length}{" "}
        {photos.length === 1 ? "foto" : "fotos"}.
      </p>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {photos.map((p) => (
          <li key={p.id}>
            <PhotoCard photo={p} />
          </li>
        ))}
      </ul>
    </div>
  );
}
