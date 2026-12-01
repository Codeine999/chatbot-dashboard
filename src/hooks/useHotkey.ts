import { useEffect } from "react";

/**
 * ฟังคีย์ลัดแบบ ⌘/Ctrl + key เช่น useHotkey("k", () => setOpen(true))
 * ส่ง { shift: true } เมื่อคีย์ลัดต้องกด Shift ด้วย (event.key จะเป็นตัวพิมพ์ใหญ่)
 */
export function useHotkey(
  key: string,
  handler: () => void,
  { shift = false }: { shift?: boolean } = {}
) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (shift && !event.shiftKey) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === key) {
        event.preventDefault();
        handler();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [key, handler, shift]);
}
