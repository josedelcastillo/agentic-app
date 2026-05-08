"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

type Child = { id: string; name: string };
type Classroom = { id: string; name: string; year: number };

type Status = "idle" | "uploading" | "tagging" | "done" | "error";

type FileEntry = {
  file: File;
  status: Status;
  error?: string;
  description?: string;
  tags?: string[];
};

export function UploadForm({
  children,
  classrooms,
}: {
  children: Child[];
  classrooms: Classroom[];
}) {
  const router = useRouter();
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [classroomId, setClassroomId] = useState(classrooms[0]?.id ?? "");
  const [selectedKids, setSelectedKids] = useState<string[]>([]);
  const [takenAt, setTakenAt] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [, startTransition] = useTransition();

  function toggleKid(id: string) {
    setSelectedKids((prev) =>
      prev.includes(id) ? prev.filter((k) => k !== id) : [...prev, id]
    );
  }

  async function uploadOne(entry: FileEntry, idx: number) {
    setFiles((prev) =>
      prev.map((f, i) => (i === idx ? { ...f, status: "uploading" } : f))
    );

    const fd = new FormData();
    fd.append("file", entry.file);
    fd.append("classroomId", classroomId);
    fd.append("takenAt", takenAt);
    for (const k of selectedKids) fd.append("childIds", k);

    setFiles((prev) =>
      prev.map((f, i) => (i === idx ? { ...f, status: "tagging" } : f))
    );

    try {
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `HTTP ${res.status}`);
      }
      const data = await res.json();
      setFiles((prev) =>
        prev.map((f, i) =>
          i === idx
            ? {
                ...f,
                status: "done",
                description: data.ai?.description,
                tags: data.ai?.suggestedTags,
              }
            : f
        )
      );
    } catch (e) {
      setFiles((prev) =>
        prev.map((f, i) =>
          i === idx
            ? {
                ...f,
                status: "error",
                error: e instanceof Error ? e.message : String(e),
              }
            : f
        )
      );
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (files.length === 0 || !classroomId) return;
    for (let i = 0; i < files.length; i++) {
      await uploadOne(files[i], i);
    }
    startTransition(() => router.refresh());
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-lg border border-neutral-200 bg-white p-4"
    >
      <div>
        <label className="block text-sm font-medium">Aula</label>
        <select
          required
          value={classroomId}
          onChange={(e) => setClassroomId(e.target.value)}
          className="mt-1 w-full rounded border border-neutral-300 p-2"
        >
          {classrooms.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.year})
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium">Niños en la foto</label>
        <div className="mt-1 grid gap-2 sm:grid-cols-2">
          {children.map((c) => (
            <label
              key={c.id}
              className="flex items-center gap-2 rounded border border-neutral-200 p-2 text-sm"
            >
              <input
                type="checkbox"
                checked={selectedKids.includes(c.id)}
                onChange={() => toggleKid(c.id)}
              />
              {c.name}
            </label>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium">Fecha</label>
        <input
          type="date"
          required
          value={takenAt}
          onChange={(e) => setTakenAt(e.target.value)}
          className="mt-1 rounded border border-neutral-300 p-2"
        />
      </div>

      <div>
        <label className="block text-sm font-medium">Archivos</label>
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const fs = Array.from(e.target.files ?? []).map((file) => ({
              file,
              status: "idle" as Status,
            }));
            setFiles(fs);
          }}
          className="mt-1 block w-full text-sm"
        />
      </div>

      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map((f, i) => (
            <li
              key={i}
              className="rounded border border-neutral-200 bg-neutral-50 p-3 text-sm"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono">{f.file.name}</span>
                <StatusPill status={f.status} />
              </div>
              {f.description && (
                <p className="mt-1 text-neutral-700">{f.description}</p>
              )}
              {f.tags && f.tags.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {f.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded bg-neutral-200 px-1.5 py-0.5 text-xs"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              )}
              {f.error && (
                <p className="mt-1 text-xs text-red-700">{f.error}</p>
              )}
            </li>
          ))}
        </ul>
      )}

      <button
        type="submit"
        disabled={files.length === 0 || !classroomId}
        className="rounded bg-black px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:bg-neutral-300"
      >
        Subir y etiquetar con Claude
      </button>
    </form>
  );
}

function StatusPill({ status }: { status: Status }) {
  const map: Record<Status, [string, string]> = {
    idle: ["esperando", "bg-neutral-200 text-neutral-700"],
    uploading: ["subiendo…", "bg-blue-100 text-blue-800"],
    tagging: ["etiquetando con Claude…", "bg-yellow-100 text-yellow-800"],
    done: ["listo ✓", "bg-green-100 text-green-800"],
    error: ["error", "bg-red-100 text-red-800"],
  };
  const [label, cls] = map[status];
  return (
    <span className={`rounded px-2 py-0.5 text-xs ${cls}`}>{label}</span>
  );
}
