import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useUploadAvatar } from "../hooks/useAccount";
import { AccountAvatar } from "./AccountAvatar";
import { CameraIcon, SpinnerIcon } from "./icons";
import { Section } from "./parts";

const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"];
/** ตามข้อความใน mock — backend รับได้ถึง 5 MB */
const MAX_BYTES = 2 * 1024 * 1024;

export const AvatarSection = () => {
  const { t } = useTranslation("account");
  const upload = useUploadAvatar();
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = upload.isPending;

  const pickFile = () => inputRef.current?.click();

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // ล้างค่าเพื่อให้เลือกไฟล์เดิมซ้ำได้
    event.target.value = "";
    if (!file) return;

    if (!ACCEPTED_TYPES.includes(file.type)) toast.error(t("photo.typeError"));
    else if (file.size > MAX_BYTES) toast.error(t("photo.sizeError"));
    else upload.mutate(file);
  };

  return (
    <Section title={t("photo.title")} description={t("photo.description")}>
      <div className="flex flex-col items-center gap-2.5">
        <button
          type="button"
          onClick={pickFile}
          disabled={busy}
          aria-label={t("photo.change")}
          className="group relative size-[72px] shrink-0 cursor-pointer overflow-hidden rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-blue-300/50 disabled:cursor-default"
        >
          <AccountAvatar className="size-[72px] text-[22px]" />
          <span
            className={cn(
              "absolute inset-0 flex items-center justify-center bg-[rgba(9,9,11,0.5)] text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100",
              busy && "opacity-100"
            )}
          >
            {busy ? <SpinnerIcon size={18} className="animate-spin" /> : <CameraIcon size={18} />}
          </span>
        </button>

        <button
          type="button"
          onClick={pickFile}
          disabled={busy}
          className="cursor-pointer text-[13px] font-medium text-acct-fg underline-offset-4 outline-none hover:underline focus-visible:underline disabled:cursor-default disabled:opacity-60"
        >
          {t("photo.upload")}
        </button>

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_TYPES.join(",")}
          onChange={handleFile}
          className="hidden"
        />
      </div>
    </Section>
  );
};
