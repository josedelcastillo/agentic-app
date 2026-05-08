"use client";

import { useEffect, useState, useTransition } from "react";
import { setRole } from "./actions";
import type { Role } from "./session";

type Child = { id: string; name: string };

export function RoleSwitcher({ current }: { current: Role }) {
  const [children, setChildren] = useState<Child[]>([]);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    fetch("/api/children")
      .then((r) => r.json())
      .then(setChildren)
      .catch(() => setChildren([]));
  }, []);

  const value =
    current.kind === "admin"
      ? "admin"
      : current.kind === "parent"
        ? `parent:${current.childId}`
        : "";

  return (
    <select
      className="rounded border border-neutral-300 bg-white px-2 py-1 text-xs"
      value={value}
      disabled={isPending}
      onChange={(e) => {
        const v = e.target.value;
        startTransition(() => {
          setRole(v);
        });
      }}
    >
      <option value="">— anónimo —</option>
      <option value="admin">admin</option>
      {children.map((c) => (
        <option key={c.id} value={`parent:${c.id}`}>
          padre de {c.name}
        </option>
      ))}
    </select>
  );
}
