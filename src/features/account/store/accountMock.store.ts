import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ProfileValues } from "../type";

/**
 * ข้อมูลจำลองของส่วนที่ backend ยังไม่รองรับ เก็บในเบราว์เซอร์นี้เท่านั้น
 * แยกตาม user id กันข้อมูลข้ามบัญชี เมื่อมี API จริงแล้วลบ store นี้ได้
 */
type AccountMock = {
  displayName?: string;
  /** role admin ยังแก้โปรไฟล์ตัวเองผ่าน API ไม่ได้ */
  profile?: Partial<ProfileValues>;
  /** role admin ยังลบรูปไม่ได้ จึงซ่อนรูป path นี้ไว้ (อัปโหลดรูปใหม่แล้วจะแสดงตามปกติ) */
  hiddenImage?: string;
};

type AccountMockState = {
  byUser: Record<string, AccountMock>;
  /** ไม่ persist — รีโหลดหน้าแล้วรายการอุปกรณ์จำลองกลับมาครบ */
  signedOutDeviceIds: string[];
  patch: (userId: string, patch: AccountMock) => void;
  signOutDevice: (deviceId: string) => void;
};

export const useAccountMockStore = create<AccountMockState>()(
  persist(
    (set) => ({
      byUser: {},
      signedOutDeviceIds: [],

      patch: (userId, patch) =>
        set(({ byUser }) => ({
          byUser: { ...byUser, [userId]: { ...byUser[userId], ...patch } },
        })),

      signOutDevice: (deviceId) =>
        set(({ signedOutDeviceIds }) => ({
          signedOutDeviceIds: [...signedOutDeviceIds, deviceId],
        })),
    }),
    {
      name: "account-mock",
      partialize: (state) => ({ byUser: state.byUser }),
    }
  )
);
