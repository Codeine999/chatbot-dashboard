export type AccountTab = "profile" | "security";

/** field ที่ PATCH /api/admin/:id รับ และตรงกับข้อมูลใน auth store */
export const SERVER_PROFILE_FIELDS = [
  "firstName",
  "lastName",
  "username",
  "email",
  "phone",
] as const;

export type ServerProfileField = (typeof SERVER_PROFILE_FIELDS)[number];

export type ServerProfile = Record<ServerProfileField, string>;

/** ค่าทั้งหมดในฟอร์มโปรไฟล์ — displayName ยังไม่มีใน backend */
export type ProfileValues = ServerProfile & { displayName: string };

export type ProfileField = keyof ProfileValues;

export type UpdateProfilePayload = Partial<ServerProfile> & {
  password?: string;
  /** null = ลบรูปโปรไฟล์ */
  image?: null;
};

export type PasswordValues = {
  current: string;
  next: string;
  confirm: string;
};

export type DeviceSession = {
  id: string;
  browser: string;
  os: string;
  /** 0 = อุปกรณ์ที่กำลังใช้อยู่ */
  daysAgo: number;
};
