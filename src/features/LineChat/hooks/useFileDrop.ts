import { useRef, useState, type DragEvent } from "react";

const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes("Files");

/**
 * รับไฟล์ที่ลากจากเครื่องมาวางบนพื้นที่หนึ่ง
 * กระจาย dropProps ใส่ element นั้น และใช้ isDragging แสดงกรอบบอกให้วาง
 */
export const useFileDrop = ({
  disabled,
  onDrop,
}: {
  disabled: boolean;
  onDrop: (files: File[]) => void;
}) => {
  const [isDragging, setIsDragging] = useState(false);
  // ลากรูปที่อยู่ในหน้าเองก็มีชนิด "Files" ต้องแยกออก ไม่งั้นรูปในแชทถูกแนบกลับเข้าไป
  const fromPageRef = useRef(false);

  const accepts = (event: DragEvent) => !fromPageRef.current && hasFiles(event);

  const handleOver = (event: DragEvent) => {
    if (!accepts(event)) return;
    // ต้องกันไว้แม้ตอน disabled ไม่งั้นเบราว์เซอร์จะเปิดไฟล์แทนหน้าเว็บ
    event.preventDefault();
    event.dataTransfer.dropEffect = disabled ? "none" : "copy";
    setIsDragging(!disabled);
  };

  return {
    isDragging: isDragging && !disabled,
    dropProps: {
      onDragStart: () => {
        fromPageRef.current = true;
      },
      onDragEnd: () => {
        fromPageRef.current = false;
      },
      onDragEnter: handleOver,
      onDragOver: handleOver,
      onDragLeave: (event: DragEvent) => {
        // ย้ายเมาส์ข้าม element ลูกก็เกิด dragleave ปิดกรอบเฉพาะตอนออกนอกพื้นที่จริง
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        setIsDragging(false);
      },
      onDrop: (event: DragEvent) => {
        if (!accepts(event)) return;
        event.preventDefault();
        setIsDragging(false);
        if (!disabled) onDrop(Array.from(event.dataTransfer.files));
      },
    },
  };
};
