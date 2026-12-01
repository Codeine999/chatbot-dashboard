/** ตรงกับที่ backend รับ (POST .../conversations/:id/images) */
export const CHAT_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
/** ใส่นามสกุลด้วย เพราะบางเครื่องไม่ระบุ type ของไฟล์ */
export const CHAT_IMAGE_ACCEPT = [...CHAT_IMAGE_TYPES, ".jpg", ".jpeg", ".png"].join(",");
/** backend รับรูปไม่เกิน 50MB แล้วย่อเหลือ ≤2048px ก่อนส่งให้ลูกค้า */
export const CHAT_IMAGE_MAX_MB = 50;

/** อัปโหลดนานกว่าข้อความ (backend ย่อรูปแล้วเก็บก่อนส่ง) รูปใหญ่จึงต้องรอได้นาน */
export const CHAT_IMAGE_TIMEOUT_MS = 120_000;

/** ข้อความ error (key ใน namespace chat + ค่าแทน) หรือ null ถ้าส่งได้ */
export const validateChatImage = (file: File): { key: string; values?: Record<string, unknown> } | null => {
  if (!(CHAT_IMAGE_TYPES as readonly string[]).includes(file.type)) return { key: "line.image.invalidType" };
  if (file.size === 0) return { key: "line.image.empty" };
  if (file.size > CHAT_IMAGE_MAX_MB * 1024 * 1024) return { key: "line.image.tooLarge", values: { max: CHAT_IMAGE_MAX_MB } };
  return null;
};

/** body multipart: ไฟล์ชื่อ image + clientRequestId กันส่งซ้ำ */
export const toChatImageForm = (file: File, clientRequestId: string) => {
  const form = new FormData();
  form.append("clientRequestId", clientRequestId);
  form.append("image", file);
  return form;
};
