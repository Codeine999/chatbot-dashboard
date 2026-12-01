import { useEffect, useState } from "react";

/** สร้าง object URL ของไฟล์ และคืนหน่วยความจำเมื่อไฟล์เปลี่ยนหรือ component ถูกถอด */
export function useObjectUrl(file: File | Blob | null | undefined) {
  const [url, setUrl] = useState<string>();

  useEffect(() => {
    if (!file) {
      setUrl(undefined);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return url;
}
