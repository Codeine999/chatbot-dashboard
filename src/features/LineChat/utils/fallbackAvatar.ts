/**
 * รูปสัตว์สำรองสำหรับลูกค้าที่ไม่มีรูปโปรไฟล์ (Facebook ยังดึงรูปจริงไม่ได้)
 * ใส่ไฟล์เพิ่มใน src/assets/avatar ได้เลย ระบบจะหยิบไปใช้เอง
 */
const AVATARS = Object.entries(
  import.meta.glob<string>("@/assets/avatar/*.{png,jpg,jpeg,webp}", {
    eager: true,
    query: "?url",
    import: "default",
  })
)
  // เรียงตามชื่อไฟล์ ลำดับจะได้ไม่เปลี่ยนตาม bundler
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([, url]) => url);

/** แปลง id เป็นตัวเลขแบบคงที่ (FNV-1a) id เดิมได้เลขเดิมทุกครั้ง */
const hash = (value: string) => {
  let result = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    result ^= value.charCodeAt(i);
    result = Math.imul(result, 0x01000193);
  }
  return result >>> 0;
};

/**
 * เลือกรูปจาก id ของลูกค้า: คนเดิมได้รูปเดิมเสมอ ทั้งตอน poll รีเฟรช หรือเปิดคนละเครื่อง
 * ไม่ต้องเก็บอะไรไว้ในเบราว์เซอร์ ถ้าสุ่มใหม่ทุก render รูปจะเปลี่ยนตัวทุก 2 วินาที
 */
export const fallbackAvatar = (seed: string): string | null =>
  AVATARS.length > 0 && seed ? AVATARS[hash(seed) % AVATARS.length] : null;
