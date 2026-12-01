import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";

/** รูปที่เลือกไว้รอส่ง แสดงเป็นภาพย่อเหนือช่องพิมพ์ กด X เพื่อเอาออก */
export function ImageAttachment({
  file,
  disabled,
  onRemove,
}: {
  file: File;
  disabled?: boolean;
  onRemove: () => void;
}) {
  const { t } = useTranslation("chat");
  const [url, setUrl] = useState<string>();

  // object URL ต้องคืนหน่วยความจำเมื่อเปลี่ยนรูปหรือเอาออก
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return (
    <div className="relative w-fit">
      {url && (
        <img
          src={url}
          alt={t("line.image.previewAlt")}
          className="h-20 max-w-40 rounded-lg border object-cover"
        />
      )}
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        aria-label={t("line.image.remove")}
        className="absolute -right-2 -top-2 flex size-6 cursor-pointer items-center justify-center rounded-full border bg-background text-muted-foreground shadow-sm transition hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
