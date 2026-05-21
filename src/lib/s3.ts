import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  type PutObjectCommandInput,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import sharp from "sharp";
import { config } from "./config";

const s3 = new S3Client({
  region: config.S3_REGION,
  ...(config.S3_ENDPOINT ? { endpoint: config.S3_ENDPOINT } : {}),
  credentials:
    config.S3_ACCESS_KEY_ID && config.S3_SECRET_ACCESS_KEY
      ? {
          accessKeyId: config.S3_ACCESS_KEY_ID,
          secretAccessKey: config.S3_SECRET_ACCESS_KEY,
        }
      : undefined,
  forcePathStyle: !!config.S3_ENDPOINT, // Required for R2 / MinIO
});

export type UploadTarget = "images" | "pdfs" | "files";

function buildKey(target: UploadTarget, filename: string): string {
  const date = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  return `${target}/${date}/${filename}`;
}

export function publicUrl(key: string): string {
  return `${config.S3_PUBLIC_URL}/${key}`;
}

// ── Image upload (WebP conversion + resize) ───────────────────────────────────

export async function uploadImage(
  buffer: Buffer,
  originalName: string,
  maxWidth = 1200
): Promise<string> {
  const webpBuffer = await sharp(buffer)
    .resize({ width: maxWidth, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();

  const key = buildKey("images", `${Date.now()}-${originalName.replace(/\.[^.]+$/, "")}.webp`);

  const input: PutObjectCommandInput = {
    Bucket: config.S3_BUCKET,
    Key: key,
    Body: webpBuffer,
    ContentType: "image/webp",
    CacheControl: "public, max-age=31536000, immutable",
  };

  await s3.send(new PutObjectCommand(input));
  return publicUrl(key);
}

// ── PDF / binary file upload ──────────────────────────────────────────────────

export async function uploadFile(
  buffer: Buffer,
  filename: string,
  mimeType: string,
  target: UploadTarget = "pdfs"
): Promise<string> {
  const key = buildKey(target, `${Date.now()}-${filename}`);

  await s3.send(
    new PutObjectCommand({
      Bucket: config.S3_BUCKET,
      Key: key,
      Body: buffer,
      ContentType: mimeType,
    })
  );

  return publicUrl(key);
}

// ── Pre-signed URL for direct browser → S3 upload ────────────────────────────

export async function presignedUploadUrl(
  filename: string,
  mimeType: string,
  target: UploadTarget = "files"
): Promise<{ uploadUrl: string; publicUrl: string }> {
  const key = buildKey(target, `${Date.now()}-${filename}`);

  const url = await getSignedUrl(
    s3,
    new PutObjectCommand({
      Bucket: config.S3_BUCKET,
      Key: key,
      ContentType: mimeType,
    }),
    { expiresIn: 300 } // 5 minutes
  );

  return { uploadUrl: url, publicUrl: publicUrl(key) };
}

// ── Delete object ─────────────────────────────────────────────────────────────

export async function deleteObject(urlOrKey: string): Promise<void> {
  const key = urlOrKey.startsWith(config.S3_PUBLIC_URL)
    ? urlOrKey.slice(config.S3_PUBLIC_URL.length + 1)
    : urlOrKey;

  await s3.send(new DeleteObjectCommand({ Bucket: config.S3_BUCKET, Key: key }));
}
