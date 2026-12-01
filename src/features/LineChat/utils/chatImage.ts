/** ตรงกับที่ backend รับ (POST .../conversations/:id/images) */
export const CHAT_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
export const CHAT_IMAGE_ACCEPT = CHAT_IMAGE_TYPES.join(",");
export const CHAT_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** อัปโหลดรูปนานกว่าข้อความ (backend ย่อรูปแล้วเก็บก่อนส่ง) จึงรอได้นานกว่า timeout ปกติ 15 วินาที */
export const CHAT_IMAGE_TIMEOUT_MS = 60_000;

/** key ข้อความ error ใน namespace chat หรือ null ถ้าส่งได้ */
export const validateChatImage = (file: File): string | null => {
  if (!(CHAT_IMAGE_TYPES as readonly string[]).includes(file.type)) return "line.image.invalidType";
  if (file.size > CHAT_IMAGE_MAX_BYTES) return "line.image.tooLarge";
  return null;
};

/** body multipart: ไฟล์ชื่อ image + clientRequestId กันส่งซ้ำ */
export const toChatImageForm = (file: File, clientRequestId: string) => {
  const form = new FormData();
  form.append("clientRequestId", clientRequestId);
  form.append("image", file);
  return form;
};
