import type { ProfileField, ProfileValues } from "../type";

export const DISPLAY_NAME_MAX = 50;

export type ProfileErrors = Partial<Record<ProfileField, string>>;

/** กติกาตรงกับ UpdateAdminDto ฝั่ง backend คืน translation key ของ field ที่ไม่ผ่าน */
const RULES: Record<ProfileField, (value: string) => string | undefined> = {
  firstName: (value) =>
    !value ? "auth:validation.firstNameRequired" : value.length > 100 ? "validation.max100" : undefined,
  lastName: (value) =>
    !value ? "auth:validation.lastNameRequired" : value.length > 100 ? "validation.max100" : undefined,
  displayName: (value) =>
    !value ? "validation.displayNameRequired" : value.length > DISPLAY_NAME_MAX ? "validation.displayNameMax" : undefined,
  username: (value) =>
    value.length < 3 ? "auth:validation.usernameMin" : value.length > 100 ? "validation.max100" : undefined,
  email: (value) =>
    !value
      ? "auth:validation.emailRequired"
      : value.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
        ? "auth:validation.emailInvalid"
        : undefined,
  phone: (value) =>
    value.length < 3 || value.length > 30 ? "auth:validation.phoneInvalid" : undefined,
};

/** ตรวจเฉพาะ field ที่แก้ ข้อมูลเก่าที่ไม่ตรงกติกาจะได้ไม่บล็อกการแก้ field อื่น */
export const validateProfile = (changes: Partial<ProfileValues>): ProfileErrors =>
  Object.fromEntries(
    (Object.entries(changes) as [ProfileField, string][]).flatMap(([field, value]) => {
      const error = RULES[field](value);
      return error ? [[field, error]] : [];
    })
  );

export const getInitials = (firstName = "", lastName = "", username = "") => {
  const initials = `${firstName.charAt(0)}${lastName.charAt(0)}`.trim();
  return (initials || username.slice(0, 2)).toUpperCase();
};
