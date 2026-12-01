import type { PixelCrop } from "react-image-crop";

/** ชนิดที่ canvas ส่งออกได้ตรงตัว ที่เหลือ (เช่น GIF) ส่งออกเป็น PNG */
const EXPORTABLE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const QUALITY = 0.92;

/**
 * ตัดรูปตามกรอบที่เลือก แล้วคืนเป็นไฟล์ใหม่ที่ความละเอียดจริงของรูป
 * crop เป็นพิกเซลบนรูปที่แสดงอยู่ จึงต้องคูณสัดส่วนกลับเป็นขนาดจริงก่อนวาด
 */
export async function cropImageFile(
  image: HTMLImageElement,
  crop: PixelCrop,
  source: File
): Promise<File> {
  const scaleX = image.naturalWidth / image.width;
  const scaleY = image.naturalHeight / image.height;
  const width = Math.max(1, Math.round(crop.width * scaleX));
  const height = Math.max(1, Math.round(crop.height * scaleY));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D is not supported");

  context.drawImage(
    image,
    Math.round(crop.x * scaleX),
    Math.round(crop.y * scaleY),
    width,
    height,
    0,
    0,
    width,
    height
  );

  const type = EXPORTABLE_TYPES.has(source.type) ? source.type : "image/png";
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, type, QUALITY)
  );
  if (!blob) throw new Error("Could not export the cropped image");

  const extension = type === "image/jpeg" ? "jpg" : type.split("/")[1];
  const baseName = source.name.replace(/\.[^.]+$/, "") || "image";
  return new File([blob], `${baseName}-cropped.${extension}`, {
    type,
    lastModified: Date.now(),
  });
}
