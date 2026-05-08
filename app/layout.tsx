import type { Metadata } from "next";
import "./globals.css";
import Link from "next/link";
import { getCurrentRole } from "@/lib/auth/session";
import { RoleSwitcher } from "@/lib/auth/RoleSwitcher";
import { cognitoLoginUrl } from "@/lib/aws/cognito";

export const metadata: Metadata = {
  title: "Biblioteca de Fotos — Jardín de Infancia",
  description: "Catálogo agentic de fotos del jardín",
};

const cognitoEnabled = () =>
  Boolean(process.env.COGNITO_USER_POOL_ID && process.env.COGNITO_CLIENT_ID);

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const role = await getCurrentRole();
  const showCognito = cognitoEnabled();
  const loginHref = showCognito ? safeLogin() : null;

  return (
    <html lang="es">
      <body className="min-h-screen">
        <header className="border-b border-neutral-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
            <Link href="/" className="text-lg font-semibold">
              📷 Biblioteca de Fotos
            </Link>
            <nav className="flex items-center gap-4 text-sm">
              {role.kind === "admin" && (
                <>
                  <Link href="/admin/upload" className="hover:underline">
                    Subir
                  </Link>
                  <Link href="/admin/photos" className="hover:underline">
                    Fotos
                  </Link>
                  <Link href="/admin/children" className="hover:underline">
                    Niños
                  </Link>
                </>
              )}
              {role.kind === "parent" && (
                <>
                  <Link href="/gallery" className="hover:underline">
                    Galería
                  </Link>
                  <Link href="/search" className="hover:underline">
                    Buscar
                  </Link>
                  <Link
                    href="/search/agentic"
                    className="hover:underline"
                  >
                    Buscar (agente)
                  </Link>
                </>
              )}
              {showCognito ? (
                role.kind === "anon" ? (
                  loginHref && (
                    <a
                      href={loginHref}
                      className="rounded bg-black px-3 py-1 text-xs text-white"
                    >
                      Iniciar sesión
                    </a>
                  )
                ) : (
                  <a
                    href="/auth/logout"
                    className="rounded border border-neutral-300 px-3 py-1 text-xs"
                  >
                    Salir
                  </a>
                )
              ) : (
                <RoleSwitcher current={role} />
              )}
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}

function safeLogin(): string | null {
  try {
    return cognitoLoginUrl();
  } catch {
    return null;
  }
}
