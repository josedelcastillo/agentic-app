"use client";

import { useState } from "react";

type Event =
  | { type: "thought"; text: string }
  | { type: "tool_call"; tool: string; input: unknown }
  | { type: "tool_result"; tool: string; preview: string }
  | { type: "final"; text: string; photoIds: string[] }
  | { type: "error"; message: string };

export function AgenticSearchClient() {
  const [q, setQ] = useState("");
  const [events, setEvents] = useState<Event[]>([]);
  const [running, setRunning] = useState(false);
  const [final, setFinal] = useState<{
    text: string;
    photoIds: string[];
  } | null>(null);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    setEvents([]);
    setFinal(null);
    setRunning(true);

    const resp = await fetch(
      `/api/search/stream?q=${encodeURIComponent(q)}`,
      { headers: { Accept: "text/event-stream" } }
    );
    if (!resp.ok || !resp.body) {
      setEvents([{ type: "error", message: `HTTP ${resp.status}` }]);
      setRunning(false);
      return;
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const parts = buf.split("\n\n");
      buf = parts.pop() ?? "";
      for (const part of parts) {
        const line = part.split("\n").find((l) => l.startsWith("data: "));
        if (!line) continue;
        const ev = JSON.parse(line.slice(6)) as Event;
        setEvents((prev) => [...prev, ev]);
        if (ev.type === "final") {
          setFinal({ text: ev.text, photoIds: ev.photoIds });
        }
      }
    }
    setRunning(false);
  }

  return (
    <div className="space-y-4">
      <form onSubmit={run} className="flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="ej. fotos donde Juan estuvo leyendo el mes pasado"
          className="flex-1 rounded border border-neutral-300 p-2"
          disabled={running}
        />
        <button
          type="submit"
          disabled={running}
          className="rounded bg-black px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:bg-neutral-300"
        >
          {running ? "Pensando…" : "Preguntar al agente"}
        </button>
      </form>

      {events.length > 0 && (
        <ol className="space-y-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-sm">
          {events.map((ev, i) => (
            <li key={i} className="font-mono text-xs">
              <EventLine ev={ev} />
            </li>
          ))}
        </ol>
      )}

      {final && (
        <section className="rounded-lg border border-green-300 bg-green-50 p-4">
          <h2 className="text-sm font-semibold text-green-900">
            Respuesta del agente
          </h2>
          <p className="mt-1 text-sm">{final.text}</p>
          {final.photoIds.length > 0 && (
            <p className="mt-2 text-xs text-green-800">
              Fotos relevantes: {final.photoIds.length}
            </p>
          )}
        </section>
      )}
    </div>
  );
}

function EventLine({ ev }: { ev: Event }) {
  switch (ev.type) {
    case "thought":
      return (
        <span>
          <span className="rounded bg-blue-100 px-1.5 py-0.5 text-blue-800">
            pensamiento
          </span>{" "}
          {ev.text}
        </span>
      );
    case "tool_call":
      return (
        <span>
          <span className="rounded bg-yellow-100 px-1.5 py-0.5 text-yellow-800">
            tool_call
          </span>{" "}
          {ev.tool}({JSON.stringify(ev.input)})
        </span>
      );
    case "tool_result":
      return (
        <span>
          <span className="rounded bg-purple-100 px-1.5 py-0.5 text-purple-800">
            tool_result
          </span>{" "}
          {ev.tool} → {ev.preview}
        </span>
      );
    case "final":
      return (
        <span>
          <span className="rounded bg-green-200 px-1.5 py-0.5 text-green-900">
            final
          </span>{" "}
          {ev.text}
        </span>
      );
    case "error":
      return (
        <span>
          <span className="rounded bg-red-200 px-1.5 py-0.5 text-red-900">
            error
          </span>{" "}
          {ev.message}
        </span>
      );
  }
}
