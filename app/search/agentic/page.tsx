import { AgenticSearchClient } from "./AgenticSearchClient";

export default function AgenticSearchPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Búsqueda agentic (multi-turn)</h1>
      <p className="text-sm text-neutral-600">
        Aquí Claude orquesta varias herramientas (<code>search_photos</code>,
        <code> get_photo_details</code>, <code>answer</code>) en un loop.
        Verás cada paso del razonamiento en tiempo real.
      </p>
      <AgenticSearchClient />
    </div>
  );
}
