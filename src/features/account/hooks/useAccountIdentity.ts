import { useAuthUser } from "@/features/auth/store/auth.store";
import { resolveImageUrl } from "@/lib/url";
import { useAccountMockStore } from "../store/accountMock.store";
import type { ProfileValues } from "../type";
import { getInitials } from "../utils/profile";

/** ข้อมูลของผู้ใช้ปัจจุบันที่เมนูบัญชีและป็อปอัปตั้งค่าบัญชีใช้ร่วมกัน */
export function useAccountIdentity() {
  const user = useAuthUser();
  const mock = useAccountMockStore((state) => (user ? state.byUser[user.id] : undefined));

  // PATCH /api/admin/:id เปิดให้เฉพาะสอง role นี้
  const canSaveToServer = user?.role === "dev" || user?.role === "owner";
  const overrides = canSaveToServer ? undefined : mock?.profile;

  const saved = {
    firstName: user?.firstname ?? "",
    lastName: user?.lastname ?? "",
    username: user?.username ?? "",
    email: user?.email ?? "",
    phone: user?.phone ?? "",
    ...overrides,
  };
  const profile: ProfileValues = {
    ...saved,
    displayName: mock?.displayName || saved.firstName || saved.username,
  };

  const hasImage = Boolean(user?.image) && user?.image !== mock?.hiddenImage;

  return {
    userId: user?.id ?? "",
    role: user?.role,
    /** username จริงบน server (ไม่รวมค่าจำลอง) ใช้ยืนยันรหัสผ่าน */
    loginUsername: user?.username ?? "",
    storedImage: user?.image ?? "",
    image: hasImage ? resolveImageUrl(user?.image) : "",
    initials: getInitials(profile.firstName, profile.lastName, profile.username),
    profile,
    canSaveToServer,
  };
}
