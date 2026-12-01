import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Crop, X } from "lucide-react";
import { useObjectUrl } from "../hooks/useObjectUrl";
import { ImageCropDialog } from "./ImageCropDialog";

const cornerButton =
  "absolute -top-2 flex size-6 cursor-pointer items-center justify-center rounded-full border bg-background text-muted-foreground shadow-sm transition hover:text-foreground disabled:pointer-events-none disabled:opacity-50";

/**
 * รูปที่เลือกไว้รอส่ง แสดงเป็นภาพย่อเหนือช่องพิมพ์
 * มุมขวาบน: ปุ่มตัดรูป (เปิด popup) และปุ่ม X เอารูปออก
 */
export function ImageAttachment({
  file,
  disabled,
  onRemove,
  onReplace,
}: {
  file: File;
  disabled?: boolean;
  onRemove: () => void;
  /** ได้ไฟล์ใหม่หลังตัดรูป ให้แทนรูปเดิม */
  onReplace: (file: File) => void;
}) {
  const { t } = useTranslation("chat");
  const url = useObjectUrl(file);
  const [cropOpen, setCropOpen] = useState(false);

  return (
    <div className="relative w-fit">
      {url && (
        <button
          type="button"
          onClick={() => setCropOpen(true)}
          disabled={disabled}
          aria-label={t("line.image.crop")}
          className="block cursor-zoom-in rounded-lg disabled:cursor-default"
        >
          <img
            src={url}
            alt={t("line.image.previewAlt")}
            className="h-20 max-w-40 rounded-lg border object-cover"
          />
        </button>
      )}
      <button
        type="button"
        onClick={() => setCropOpen(true)}
        disabled={disabled}
        aria-label={t("line.image.crop")}
        title={t("line.image.crop")}
        className={`${cornerButton} right-5`}
      >
        <Crop className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        aria-label={t("line.image.remove")}
        className={`${cornerButton} -right-2`}
      >
        <X className="size-3.5" />
      </button>

      <ImageCropDialog
        file={file}
        open={cropOpen}
        onOpenChange={setCropOpen}
        onApply={onReplace}
      />
    </div>
  );
}
