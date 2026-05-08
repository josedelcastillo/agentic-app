import { NextResponse } from "next/server";
import {
  CognitoIdentityProviderClient,
  AdminCreateUserCommand,
  AdminAddUserToGroupCommand,
  AdminUpdateUserAttributesCommand,
} from "@aws-sdk/client-cognito-identity-provider";
import { requireAdmin } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  await requireAdmin();
  const userPoolId = process.env.COGNITO_USER_POOL_ID;
  if (!userPoolId) {
    return NextResponse.json(
      { error: "COGNITO_USER_POOL_ID no configurado" },
      { status: 501 }
    );
  }

  const { email, childIds } = (await req.json()) as {
    email: string;
    childIds: string[];
  };
  if (!email || !Array.isArray(childIds)) {
    return NextResponse.json({ error: "email/childIds inválidos" }, { status: 400 });
  }

  const client = new CognitoIdentityProviderClient({});
  const childIdsCsv = childIds.join(",");
  if (childIdsCsv.length > 2048) {
    return NextResponse.json(
      { error: "Demasiados childIds (>2048 chars en CSV)" },
      { status: 400 }
    );
  }

  await client.send(
    new AdminCreateUserCommand({
      UserPoolId: userPoolId,
      Username: email,
      UserAttributes: [
        { Name: "email", Value: email },
        { Name: "email_verified", Value: "true" },
        { Name: "custom:child_ids", Value: childIdsCsv },
      ],
      DesiredDeliveryMediums: ["EMAIL"],
    })
  );
  await client.send(
    new AdminAddUserToGroupCommand({
      UserPoolId: userPoolId,
      Username: email,
      GroupName: "parents",
    })
  );

  return NextResponse.json({ ok: true, email, childIds });
}

export async function PATCH(req: Request) {
  await requireAdmin();
  const userPoolId = process.env.COGNITO_USER_POOL_ID;
  if (!userPoolId) {
    return NextResponse.json(
      { error: "COGNITO_USER_POOL_ID no configurado" },
      { status: 501 }
    );
  }
  const { email, childIds } = (await req.json()) as {
    email: string;
    childIds: string[];
  };
  const client = new CognitoIdentityProviderClient({});
  await client.send(
    new AdminUpdateUserAttributesCommand({
      UserPoolId: userPoolId,
      Username: email,
      UserAttributes: [
        { Name: "custom:child_ids", Value: childIds.join(",") },
      ],
    })
  );
  return NextResponse.json({ ok: true });
}
