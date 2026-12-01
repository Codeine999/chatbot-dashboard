import { useRef, useState, type SyntheticEvent } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Loader2, RotateCcw } from "lucide-react";
import ReactCrop, {
  centerCrop,
  convertToPixelCrop,
  makeAspectCrop,
  type Crop,
  type PixelCrop,
} from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useObjectUrl } from "../hooks/useObjectUrl";
import { cropImageFile } from "../utils/cropImage";

const ASPECTS = [
  { id: "free", label: null, value: undefined },
  { id: "1:1", label: "1:1", value: 1 },
  { id: "4:3", label: "4:3", value: 4 / 3 },
  { id: "16:9", label: "16:9", value: 16 / 9 },
] as const;

type AspectId = (typeof ASPECTS)[number]["id"];

/** กรอบเริ่มต้น: เต็มรูปเมื่อไม่ล็อกสัดส่วน หรือกึ่งกลาง 90% ตามสัดส่วนที่เลือก */
function initialCrop(width: number, height: number, aspect?: number): Crop {
  if (!aspect) return { unit: "%", x: 0, y: 0, width: 100, height: 100 };
  return centerCrop(
    makeAspectCrop({ unit: "%", width: 90 }, aspect, width, height),
    width,
    height
  );
}

/** popup ตัดรูปที่แนบไว้ กด "ใช้รูปนี้" แล้วได้ไฟล์ใหม่ที่ตัดแล้วไปแทนรูปเดิม */
export function ImageCropDialog({
  file,
  open,
  onOpenChange,
  onApply,
}: {
  file: File;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApply: (file: File) => void;
}) {
  const { t } = useTranslation("chat");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("line.image.cropTitle")}</DialogTitle>
          <DialogDescription>{t("line.image.cropDescription")}</DialogDescription>
        </DialogHeader>
        {/* แยก editor ออกมา: ปิด popup แล้ว state ของกรอบตัดจะเริ่มใหม่ทุกครั้งที่เปิด */}
        <CropEditor
          file={file}
          onCancel={() => onOpenChange(false)}
          onApply={(cropped) => {
            onApply(cropped);
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function CropEditor({
  file,
  onCancel,
  onApply,
}: {
  file: File;
  onCancel: () => void;
  onApply: (file: File) => void;
}) {
  const { t } = useTranslation(["chat", "common"]);
  const url = useObjectUrl(file);
  const imageRef = useRef<HTMLImageElement>(null);
  const [crop, setCrop] = useState<Crop>();
  const [pixelCrop, setPixelCrop] = useState<PixelCrop>();
  const [aspectId, setAspectId] = useState<AspectId>("free");
  const [applying, setApplying] = useState(false);

  const resetTo = (id: AspectId) => {
    const image = imageRef.current;
    if (!image) return;
    const aspect = ASPECTS.find((item) => item.id === id)?.value;
    const next = initialCrop(image.width, image.height, aspect);
    setAspectId(id);
    setCrop(next);
    setPixelCrop(convertToPixelCrop(next, image.width, image.height));
  };

  const handleImageLoad = (event: SyntheticEvent<HTMLImageElement>) => {
    const { width, height } = event.currentTarget;
    const next = initialCrop(width, height);
    setCrop(next);
    setPixelCrop(convertToPixelCrop(next, width, height));
  };

  const handleApply = async () => {
    const image = imageRef.current;
    if (!image || !pixelCrop) return;
    setApplying(true);
    try {
      onApply(await cropImageFile(image, pixelCrop, file));
    } catch {
      toast.error(t("line.image.cropFailed"));
      setApplying(false);
    }
  };

  const aspect = ASPECTS.find((item) => item.id === aspectId)?.value;
  const canApply = !!pixelCrop && pixelCrop.width >= 1 && pixelCrop.height >= 1;

  return (
    <>
      <div className="flex min-h-48 items-center justify-center overflow-hidden rounded-lg bg-muted/60 p-3">
        {url && (
          <ReactCrop
            crop={crop}
            aspect={aspect}
            keepSelection
            ruleOfThirds
            onChange={(_, percentCrop) => setCrop(percentCrop)}
            onComplete={(pixels) => setPixelCrop(pixels)}
          >
            <img
              ref={imageRef}
              src={url}
              alt={t("line.image.previewAlt")}
              onLoad={handleImageLoad}
              className="block max-h-[60vh] w-auto max-w-full select-none"
            />
          </ReactCrop>
        )}
      </div>

      <DialogFooter className="items-center gap-3 sm:justify-between">
        <div className="flex flex-wrap items-center gap-1" role="radiogroup" aria-label={t("line.image.cropAspect")}>
          {ASPECTS.map((item) => (
            <Button
              key={item.id}
              type="button"
              size="sm"
              variant={item.id === aspectId ? "secondary" : "ghost"}
              role="radio"
              aria-checked={item.id === aspectId}
              onClick={() => resetTo(item.id)}
              className={cn("h-8 px-3 tabular-nums", item.id !== aspectId && "text-muted-foreground")}
            >
              {item.label ?? t("line.image.cropFree")}
            </Button>
          ))}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => resetTo(aspectId)}
            className="h-8 px-3 text-muted-foreground"
          >
            <RotateCcw className="size-3.5" />
            {t("line.image.cropReset")}
          </Button>
        </div>

        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={applying}>
            {t("common:actions.cancel")}
          </Button>
          <Button type="button" onClick={handleApply} disabled={!canApply || applying}>
            {applying && <Loader2 className="size-4 animate-spin" />}
            {t("line.image.cropApply")}
          </Button>
        </div>
      </DialogFooter>
    </>
  );
}
