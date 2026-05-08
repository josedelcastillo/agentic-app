import {
  getCurrentRole,
  getAllChildIdsForCurrentParent,
} from "@/lib/auth/session";
import { listChildren, listClassrooms } from "@/lib/db";
import { agenticSearch } from "@/lib/ai/agenticSearch";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const query = url.searchParams.get("q") ?? "";
  if (!query.trim()) {
    return new Response("missing q", { status: 400 });
  }

  const role = await getCurrentRole();
  const restrict =
    role.kind === "parent"
      ? await getAllChildIdsForCurrentParent()
      : undefined;
  const [children, classrooms] = await Promise.all([
    listChildren(),
    listClassrooms(),
  ]);

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      function send(data: unknown) {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(data)}\n\n`)
        );
      }
      try {
        for await (const ev of agenticSearch({
          query,
          restrictChildIds: restrict,
          childrenList: children.map((c) => ({ id: c.id, name: c.name })),
          classroomsList: classrooms.map((c) => ({ id: c.id, name: c.name })),
        })) {
          send(ev);
        }
      } catch (e) {
        send({
          type: "error",
          message: e instanceof Error ? e.message : String(e),
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
