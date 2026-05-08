"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

const COOKIE = "kp_role";

export async function setRole(value: string) {
  const store = await cookies();
  if (!value) {
    store.delete(COOKIE);
  } else {
    store.set(COOKIE, value, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  revalidatePath("/", "layout");
}
