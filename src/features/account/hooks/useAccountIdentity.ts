import { useAuthUser } from "@/features/auth/store/auth.store";
import { resolveImageUrl } from "@/lib/url";
import type { AccountProfile } from "../type";
import { getInitials } from "../utils/profile";

// ล้างข้อมูลจำลองที่อาจเคยเก็บค้างไว้ในเบราว์เซอร์จากเวอร์ชันก่อนหน้า
try {
  localStorage.removeItem("account-mock");
} catch {
  // ข้ามกรณีเข้าถึง storage ไม่ได้
}

/** ข้อมูลของผู้ใช้ปัจจุบันที่เมนูบัญชีและป็อปอัปตั้งค่าบัญชีใช้ร่วมกัน */
export function useAccountIdentity() {
  const user = useAuthUser();

  const saved = {
    firstName: user?.firstname ?? "",
    lastName: user?.lastname ?? "",
    username: user?.username ?? "",
    email: user?.email ?? "",
    phone: user?.phone ?? "",
  };
  const profile: AccountProfile = {
    ...saved,
    displayName: saved.firstName || saved.username,
  };

  return {
    userId: user?.id ?? "",
    role: user?.role,
    /** username จริงบน server ใช้ยืนยันรหัสผ่าน */
    loginUsername: user?.username ?? "",
    image: user?.image ? resolveImageUrl(user.image) : "",
    initials: getInitials(profile.firstName, profile.lastName, profile.username),
    profile,
  };
}
