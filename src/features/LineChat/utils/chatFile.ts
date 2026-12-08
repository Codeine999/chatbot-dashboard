/** ขนาดสูงสุดของไฟล์ลูกค้าที่ backend เก็บ (PDF เท่านั้น) */
export const CHAT_FILE_MAX_BYTES = 10 * 1024 * 1024;

export const formatFileSize = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** signed URL มีอายุจำกัด (X-Amz-Date + X-Amz-Expires) URL แบบอื่นถือว่าไม่หมดอายุ */
export function isSignedUrlExpired(url: string, now = Date.now()) {
  const params = new URL(url, "http://local").searchParams;
  const date = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(params.get("X-Amz-Date") ?? "");
  const ttl = Number(params.get("X-Amz-Expires"));
  if (!date || !ttl) return false;
  const [, year, month, day, hour, minute, second] = date.map(Number);
  return now >= Date.UTC(year, month - 1, day, hour, minute, second) + ttl * 1000;
}
