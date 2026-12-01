import axios from "axios";
import i18n from "@/i18n";
import { getApiErrorMessage } from "@/api/api";

const t = (key: string, values?: Record<string, unknown>) => i18n.t(`chat:line.image.error.${key}`, values);

/** รหัสที่ backend ใส่ไว้ใน "Message was not delivered (CODE)" ตอนช่องทางไม่รับข้อความ */
const deliveryCodeMessage = (code: string) => {
  if (code === "OUTSIDE_REPLY_WINDOW") return t("outsideWindow");
  if (code === "FB_NOT_CONFIGURED") return t("pageNotConnected");
  if (code === "NO_RECIPIENT") return t("noRecipient");
  if (code.endsWith("_NOT_SUPPORTED")) return t("notSupported");
  if (code.endsWith("_URL")) return t("storageNotReady");
  if (code.startsWith("FB_HTTP_")) return t("platformRejected", { code });
  return t("notDelivered", { code });
};

/**
 * ข้อความภาษาของผู้ใช้สำหรับการส่งรูปที่ล้มเหลว แยกตามสาเหตุที่แก้ได้
 * (ไฟล์ใหญ่ ชนิดไม่ถูก หมดเวลา ช่องทางไม่รับ) ที่ไม่รู้จักใช้ข้อความจาก backend
 */
export function chatAttachmentErrorMessage(error: unknown): string {
  if (!axios.isAxiosError(error)) return t("generic");
  if (error.code === "ECONNABORTED") return t("timeout");
  if (!error.response) return t("offline");

  const status = error.response.status;
  const raw = getApiErrorMessage(error, "");
  const delivered = /not delivered \(([A-Z0-9_]+)\)/.exec(raw);
  if (delivered) return deliveryCodeMessage(delivered[1]);

  if (status === 413) {
    if (/megapixel/i.test(raw)) return t("tooManyPixels");
    const max = /(\d+)\s*MB/i.exec(raw)?.[1];
    return max ? t("tooLarge", { max }) : t("tooLargeServer");
  }
  if (/not a JPEG|must be a/i.test(raw)) return t("invalidType");
  if (/damaged|incomplete/i.test(raw)) return t("corrupt");
  if (/must not be empty/i.test(raw)) return t("empty");
  if (/not supported/i.test(raw)) return t("notSupported");
  if (/already used/i.test(raw)) return t("duplicate");
  if (status === 503 && /storage/i.test(raw)) return t("storageNotReady");
  if (status === 503) return t("platformBusy");
  return raw || t("generic");
}

/**
 * LINE ตอบ 200 แม้ส่งไม่ถึง (outbox จะลองใหม่เองหรือหยุด) จึงดูจาก sentStatus
 * คืน null เมื่อส่งสำเร็จ
 */
export function chatDeliveryStatusMessage(sentStatus: string | undefined): { level: "error" | "warning"; text: string } | null {
  const status = sentStatus?.toLowerCase();
  if (status === "failed") return { level: "error", text: t("lineRejected") };
  if (status === "unknown") return { level: "warning", text: t("lineUnknown") };
  if (status === "pending" || status === "sending") return { level: "warning", text: t("lineRetrying") };
  return null;
}
