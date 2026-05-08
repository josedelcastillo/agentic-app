import { CognitoJwtVerifier } from "aws-jwt-verify";

let _verifier:
  | ReturnType<typeof CognitoJwtVerifier.create>
  | null = null;

export function getVerifier() {
  if (_verifier) return _verifier;
  const userPoolId = process.env.COGNITO_USER_POOL_ID;
  const clientId = process.env.COGNITO_CLIENT_ID;
  if (!userPoolId || !clientId) {
    throw new Error(
      "COGNITO_USER_POOL_ID y COGNITO_CLIENT_ID no configurados"
    );
  }
  _verifier = CognitoJwtVerifier.create({
    userPoolId,
    tokenUse: "id",
    clientId,
  });
  return _verifier;
}

export type CognitoSession = {
  sub: string;
  email?: string;
  groups: string[];
  childIds: string[];
  isAdmin: boolean;
  isParent: boolean;
};

export async function verifyIdToken(token: string): Promise<CognitoSession> {
  const payload = await getVerifier().verify(token);
  const groups = (payload["cognito:groups"] as string[] | undefined) ?? [];
  const childIdsRaw =
    (payload["custom:child_ids"] as string | undefined) ?? "";
  const childIds = childIdsRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    sub: payload.sub as string,
    email: payload.email as string | undefined,
    groups,
    childIds,
    isAdmin: groups.includes("admins"),
    isParent: groups.includes("parents"),
  };
}

export function cognitoLoginUrl(): string {
  const domain = process.env.COGNITO_DOMAIN;
  const clientId = process.env.COGNITO_CLIENT_ID;
  const redirect = process.env.COGNITO_REDIRECT_URI;
  if (!domain || !clientId || !redirect) {
    throw new Error("Cognito domain/client/redirect no configurados");
  }
  const url = new URL(`https://${domain}/oauth2/authorize`);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email");
  url.searchParams.set("redirect_uri", redirect);
  return url.toString();
}

export async function exchangeCodeForTokens(code: string): Promise<{
  id_token: string;
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}> {
  const domain = process.env.COGNITO_DOMAIN!;
  const clientId = process.env.COGNITO_CLIENT_ID!;
  const redirect = process.env.COGNITO_REDIRECT_URI!;
  const res = await fetch(`https://${domain}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: clientId,
      code,
      redirect_uri: redirect,
    }),
  });
  if (!res.ok) {
    throw new Error(`token exchange failed: ${res.status} ${await res.text()}`);
  }
  return res.json();
}
