import { requireParent } from "@/lib/auth/session";
import { listPhotosByChild } from "@/lib/db";
import { PhotoCard } from "@/lib/ui/PhotoCard";

export default async function GalleryPage() {
  const { childId, childName } = await requireParent();
  const photos = await listPhotosByChild(childId);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Galería de {childName}</h1>
      <p className="text-sm text-neutral-600">
        {photos.length} {photos.length === 1 ? "foto" : "fotos"} disponibles.
      </p>
      {photos.length === 0 ? (
        <p className="text-neutral-500">
          Aún no hay fotos. Vuelve más tarde.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {photos.map((p) => (
            <li key={p.id}>
              <PhotoCard photo={p} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
