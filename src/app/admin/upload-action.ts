"use server";

import { mkdir, writeFile } from "fs/promises";
import { createWriteStream } from "fs";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import type { ReadableStream as WebReadableStream } from "stream/web";
import path from "path";
import { randomUUID } from "crypto";
import { getSession } from "@/lib/session";
import { deleteUploadedFile } from "@/lib/uploads";
import { MAX_IMAGE_SIZE_BYTES, MAX_DOCUMENT_SIZE_BYTES, MAX_VIDEO_SIZE_BYTES, formatFileSize } from "@/lib/upload-limits";

const ALLOWED_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
  "image/gif",
];

export async function uploadImage(
  formData: FormData,
): Promise<{ url?: string; error?: string }> {
  const session = await getSession();
  if (!session.userId) {
    return { error: "Session expired, please sign in again." };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "No file selected." };
  }
  if (!ALLOWED_TYPES.includes(file.type)) {
    return { error: "Only PNG, JPEG, WEBP, GIF, or SVG is allowed." };
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return {
      error: `File is ${formatFileSize(file.size)} — maximum allowed size is ${formatFileSize(MAX_IMAGE_SIZE_BYTES)}.`,
    };
  }

  const ext = path.extname(file.name) || `.${file.type.split("/")[1]}`;
  const filename = `${randomUUID()}${ext}`;
  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  await mkdir(uploadsDir, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(uploadsDir, filename), buffer);

  const previousUrl = formData.get("previousUrl");
  if (typeof previousUrl === "string" && previousUrl) {
    await deleteUploadedFile(previousUrl);
  }

  return { url: `/uploads/${filename}` };
}

export async function deleteImage(url: string): Promise<{ error?: string }> {
  const session = await getSession();
  if (!session.userId) {
    return { error: "Session expired, please sign in again." };
  }
  await deleteUploadedFile(url);
  return {};
}

const DOCUMENT_ALLOWED_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

export async function uploadDocument(
  formData: FormData,
): Promise<{ url?: string; sizeBytes?: number; error?: string }> {
  const session = await getSession();
  if (!session.userId) {
    return { error: "Session expired, please sign in again." };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "No file selected." };
  }
  if (!DOCUMENT_ALLOWED_TYPES.includes(file.type)) {
    return { error: "Only PDF, DOC, or DOCX is allowed." };
  }
  if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
    return {
      error: `File is ${formatFileSize(file.size)} — maximum allowed size is ${formatFileSize(MAX_DOCUMENT_SIZE_BYTES)}.`,
    };
  }

  const ext = path.extname(file.name) || ".pdf";
  const filename = `${randomUUID()}${ext}`;
  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  await mkdir(uploadsDir, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(uploadsDir, filename), buffer);

  const previousUrl = formData.get("previousUrl");
  if (typeof previousUrl === "string" && previousUrl) {
    await deleteUploadedFile(previousUrl);
  }

  return { url: `/uploads/${filename}`, sizeBytes: file.size };
}

export async function deleteDocument(url: string): Promise<{ error?: string }> {
  const session = await getSession();
  if (!session.userId) {
    return { error: "Session expired, please sign in again." };
  }
  await deleteUploadedFile(url);
  return {};
}

const VIDEO_TYPES: Record<string, string> = {
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
};

export async function uploadVideo(formData: FormData): Promise<{ url?: string; error?: string }> {
  const session = await getSession();
  if (!session.userId) {
    return { error: "Session expired, please sign in again." };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "No file selected." };
  }
  const ext = VIDEO_TYPES[file.type];
  if (!ext) {
    return { error: "Only MP4, WEBM, or MOV is allowed." };
  }
  if (file.size > MAX_VIDEO_SIZE_BYTES) {
    return {
      error: `File is ${formatFileSize(file.size)} — maximum allowed size is ${formatFileSize(MAX_VIDEO_SIZE_BYTES)}.`,
    };
  }

  const filename = `${randomUUID()}${ext}`;
  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  await mkdir(uploadsDir, { recursive: true });
  // Streamed to disk rather than copied into one more buffer, since videos can be up to 100MB.
  await pipeline(
    Readable.fromWeb(file.stream() as WebReadableStream),
    createWriteStream(path.join(uploadsDir, filename)),
  );

  return { url: `/uploads/${filename}` };
}
