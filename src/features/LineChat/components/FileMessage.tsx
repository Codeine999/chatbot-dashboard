import type { MouseEvent } from "react";
import { Download, FileText } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import type { LineChatHistory } from "../types/lineChat.type";
import { CHAT_FILE_MAX_BYTES, formatFileSize, isSignedUrlExpired } from "../utils/chatFile";

/** ไฟล์ PDF จากลูกค้า: ให้ดาวน์โหลดอย่างเดียว ไม่เปิดดูในหน้าเว็บ */
export function FileMessage({
  message,
  loading,
  onExpired,
}: {
  message: LineChatHistory;
  loading?: boolean;
  onExpired?: () => void;
}) {
  const { t } = useTranslation("chat");
  const name = message.fileName || t("line.message.fileDefaultName");
  const tooLarge = (message.fileSize ?? 0) > CHAT_FILE_MAX_BYTES;

  const detail = [
    message.fileSize ? formatFileSize(message.fileSize) : null,
    message.mediaUrl
      ? null
      : t(
          tooLarge
            ? "line.message.fileTooLarge"
            : loading
              ? "line.message.fileLoading"
              : "line.message.fileUnavailable"
        ),
  ]
    .filter(Boolean)
    .join(" · ");

  const body = (
    <>
      <FileText className="size-5 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{name}</span>
        {detail && <span className="block text-xs opacity-70">{detail}</span>}
      </span>
    </>
  );
  const cardClass = "flex w-64 max-w-full items-center gap-2.5 py-0.5 text-left";

  if (!message.mediaUrl) return <div className={cardClass}>{body}</div>;

  // ลิงก์หมดอายุแล้ว: ขอลิงก์ใหม่ก่อน ไม่ปล่อยให้ไปเจอหน้า error ของที่เก็บไฟล์
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!isSignedUrlExpired(message.mediaUrl!)) return;
    event.preventDefault();
    onExpired?.();
    toast.info(t("line.message.fileExpired"));
  };

  return (
    // ห้ามแนบ Authorization: signed URL ลงลายเซ็นและสั่งดาวน์โหลดไว้แล้ว
    <a
      href={message.mediaUrl}
      download={name}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
      aria-label={t("line.message.fileDownload", { name })}
      className={`${cardClass} rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
    >
      {body}
      <Download className="size-4 shrink-0" />
    </a>
  );
}
