import { api } from "@/api/api";
import type { UpdateProfilePayload } from "../type";

export const accountApi = {
  /** แก้ไขข้อมูลและรหัสผ่านบัญชีของตัวเอง (ทุก role แก้เฉพาะ id ตัวเองได้) */
  update: async (id: string, payload: UpdateProfilePayload): Promise<void> => {
    await api.patch(`/admin/${id}`, payload);
  },

  /** ใช้ได้ทุก role คืน path ของรูปใหม่ */
  uploadAvatar: async (file: File): Promise<string> => {
    const form = new FormData();
    form.append("image", file);

    // ต้องระบุ multipart เอง ไม่งั้น axios เห็น default เป็น json แล้วแปลง FormData ทิ้งไฟล์
    const response = await api.post<{ image: string }>("/admin/profile/image", form, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 60000,
    });
    return response.data.image;
  },

  /**
   * backend ยังไม่มี endpoint ยืนยันรหัสผ่าน และ PATCH ไม่ได้ตรวจรหัสเดิม
   * จึงยืนยันด้วย login แล้วทิ้ง token ที่ได้ — รหัสผิดได้ 401 ซึ่งต้องไม่เตะผู้ใช้ออก
   */
  verifyPassword: async (username: string, password: string): Promise<void> => {
    await api.post("/admin/auth/login", { username, password }, { skipAuthLogout: true });
  },
};
