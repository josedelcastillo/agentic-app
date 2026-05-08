import type { Photo } from "@/lib/db";

export function PhotoCard({ photo }: { photo: Photo }) {
  const date = new Date(photo.takenAt).toLocaleDateString("es", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const url = `/api/photos/file/${photo.s3Key}`;

  return (
    <article className="overflow-hidden rounded-lg border border-neutral-200 bg-white">
      <div className="flex aspect-[4/3] items-center justify-center overflow-hidden bg-neutral-100 text-xs text-neutral-400">
        {photo.status === "tagged" || photo.status === "pending" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt={photo.ai?.description ?? "Foto"}
            className="h-full w-full object-cover"
          />
        ) : (
          <span>sin imagen</span>
        )}
      </div>
      <div className="space-y-2 p-3">
        <div className="flex items-center justify-between text-xs text-neutral-500">
          <span>{date}</span>
          <span
            className={
              photo.status === "tagged"
                ? "rounded bg-green-100 px-2 py-0.5 text-green-800"
                : photo.status === "pending"
                  ? "rounded bg-yellow-100 px-2 py-0.5 text-yellow-800"
                  : "rounded bg-red-100 px-2 py-0.5 text-red-800"
            }
          >
            {photo.status}
          </span>
        </div>
        {photo.ai ? (
          <>
            <p className="text-sm">{photo.ai.description}</p>
            <div className="flex flex-wrap gap-1">
              {photo.ai.suggestedTags.map((t) => (
                <span
                  key={t}
                  className="rounded bg-neutral-100 px-1.5 py-0.5 text-xs text-neutral-700"
                >
                  #{t}
                </span>
              ))}
            </div>
          </>
        ) : (
          <p className="text-sm italic text-neutral-400">
            Etiquetando con IA…
          </p>
        )}
      </div>
    </article>
  );
}
