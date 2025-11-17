import { mkdir, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";

const uploadsDir = path.join(process.cwd(), "public", "uploads");

export type StoredAttachment = {
  key: string;
  url: string;
  name: string;
  size: number;
  type: string;
};

const ensureUploadsDir = () => mkdir(uploadsDir, { recursive: true });

export async function saveAttachmentFile(buffer: Buffer, fileName: string, mimeType: string): Promise<StoredAttachment> {
  await ensureUploadsDir();
  const extension = path.extname(fileName);
  const baseName = path.basename(fileName, extension).replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "");
  const key = `${baseName || "file"}-${crypto.randomBytes(8).toString("hex")}${extension}`;
  const filePath = path.join(uploadsDir, key);
  await writeFile(filePath, buffer);
  return {
    key,
    url: `/uploads/${key}`,
    name: fileName,
    size: buffer.length,
    type: mimeType || "application/octet-stream",
  };
}
