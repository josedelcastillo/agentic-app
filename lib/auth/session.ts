import { cookies } from "next/headers";
import { listChildren } from "@/lib/db";
import { verifyIdToken } from "@/lib/aws/cognito";

export type Role =
  | { kind: "anon" }
  | { kind: "admin"; sub?: string; email?: string }
  | { kind: "parent"; childId: string; childName: string; sub?: string };

const STUB_COOKIE = "kp_role";
const COGNITO_COOKIE = "kp_id_token";

const cognitoEnabled = () =>
  Boolean(process.env.COGNITO_USER_POOL_ID && process.env.COGNITO_CLIENT_ID);

export async function getCurrentRole(): Promise<Role> {
  const store = await cookies();

  if (cognitoEnabled()) {
    const token = store.get(COGNITO_COOKIE)?.value;
    if (!token) return { kind: "anon" };
    try {
      const sess = await verifyIdToken(token);
      if (sess.isAdmin) {
        return { kind: "admin", sub: sess.sub, email: sess.email };
      }
      if (sess.isParent && sess.childIds.length > 0) {
        const allChildren = await listChildren();
        const child = allChildren.find((c) => sess.childIds.includes(c.id));
        if (!child) return { kind: "anon" };
        return {
          kind: "parent",
          childId: child.id,
          childName: child.name,
          sub: sess.sub,
        };
      }
      return { kind: "anon" };
    } catch {
      return { kind: "anon" };
    }
  }

  const raw = store.get(STUB_COOKIE)?.value;
  if (!raw) return { kind: "anon" };
  if (raw === "admin") return { kind: "admin" };
  if (raw.startsWith("parent:")) {
    const childId = raw.slice("parent:".length);
    const child = (await listChildren()).find((c) => c.id === childId);
    if (!child) return { kind: "anon" };
    return { kind: "parent", childId, childName: child.name };
  }
  return { kind: "anon" };
}

export async function getAllChildIdsForCurrentParent(): Promise<string[]> {
  const store = await cookies();
  if (cognitoEnabled()) {
    const token = store.get(COGNITO_COOKIE)?.value;
    if (!token) return [];
    try {
      const sess = await verifyIdToken(token);
      return sess.isParent ? sess.childIds : [];
    } catch {
      return [];
    }
  }
  const role = await getCurrentRole();
  return role.kind === "parent" ? [role.childId] : [];
}

export async function requireAdmin(): Promise<void> {
  const role = await getCurrentRole();
  if (role.kind !== "admin") {
    throw new Error("Forbidden: admin role required");
  }
}

export async function requireParent(): Promise<{
  childId: string;
  childName: string;
}> {
  const role = await getCurrentRole();
  if (role.kind !== "parent") {
    throw new Error("Forbidden: parent role required");
  }
  return { childId: role.childId, childName: role.childName };
}
