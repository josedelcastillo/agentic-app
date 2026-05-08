import Link from "next/link";
import { getCurrentRole } from "@/lib/auth/session";

export default async function Home() {
  const role = await getCurrentRole();

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-neutral-200 bg-white p-6">
        <h1 className="text-2xl font-bold">Bienvenido</h1>
        <p className="mt-2 text-neutral-600">
          Biblioteca de fotos del jardín. Las fotos se etiquetan automáticamente
          con Claude Vision; los padres pueden buscar en lenguaje natural ({" "}
          <em>"foto de un niño leyendo"</em>).
        </p>
        <p className="mt-4 text-sm text-neutral-500">
          Estás navegando como{" "}
          <span className="font-mono font-semibold">
            {role.kind === "admin"
              ? "admin"
              : role.kind === "parent"
                ? `padre de ${role.childName}`
                : "anónimo"}
          </span>
          . Cambia el rol en la esquina superior derecha.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <Link
          href="/admin/upload"
          className="rounded-lg border border-neutral-200 bg-white p-4 transition hover:border-neutral-400"
        >
          <h2 className="font-semibold">Subir fotos (admin)</h2>
          <p className="text-sm text-neutral-600">
            Sube y cataloga fotos por niño / aula / año.
          </p>
        </Link>
        <Link
          href="/search"
          className="rounded-lg border border-neutral-200 bg-white p-4 transition hover:border-neutral-400"
        >
          <h2 className="font-semibold">Buscar (padre)</h2>
          <p className="text-sm text-neutral-600">
            Busca fotos en lenguaje natural.
          </p>
        </Link>
      </section>
    </div>
  );
}
