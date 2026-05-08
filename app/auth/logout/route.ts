import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const store = await cookies();
  store.delete("kp_id_token");
  store.delete("kp_role");
  return NextResponse.redirect(new URL("/", req.url));
}
