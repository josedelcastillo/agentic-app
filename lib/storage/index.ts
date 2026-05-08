import { localStorage } from "./local";
import { s3Storage } from "./s3";

export type StorageBackend = {
  put(
    key: string,
    body: Buffer,
    contentType: string
  ): Promise<{ key: string }>;
  get(key: string): Promise<{ body: Buffer; contentType: string }>;
  getUrl(key: string): Promise<string>;
  getPresignedPutUrl?(
    key: string,
    contentType: string,
    expiresInSeconds?: number
  ): Promise<string>;
};

export function getStorage(): StorageBackend {
  return process.env.PHOTO_BUCKET ? s3Storage() : localStorage();
}
