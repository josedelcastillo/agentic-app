import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

let _doc: DynamoDBDocumentClient | null = null;

export function getDoc(): DynamoDBDocumentClient {
  if (_doc) return _doc;
  _doc = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
    marshallOptions: {
      removeUndefinedValues: true,
      convertEmptyValues: false,
    },
  });
  return _doc;
}

export function getTableName(): string {
  const t = process.env.PHOTOS_TABLE;
  if (!t) throw new Error("PHOTOS_TABLE no configurada");
  return t;
}
