import { NextResponse } from "next/server";
import { listChildren } from "@/lib/db";

export async function GET() {
  const children = await listChildren();
  return NextResponse.json(
    children.map((c) => ({ id: c.id, name: c.name }))
  );
}
