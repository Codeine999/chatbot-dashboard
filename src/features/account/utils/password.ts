import type { PasswordValues } from "../type";

/** 0 = ยังไม่พิมพ์, 4 = ครบทุกข้อ (ยาว 8+, ตัวพิมพ์ใหญ่-เล็ก, ตัวเลข, สัญลักษณ์) */
export const getPasswordStrength = (password: string): number => {
  if (!password) return 0;

  const score = [
    password.length >= 8,
    /[a-z]/.test(password) && /[A-Z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;

  return Math.max(1, score);
};

export type PasswordErrors = Partial<Record<keyof PasswordValues, string>>;

/** คืน translation key — กติกาตรงกับ addAdminSchema และ UpdateAdminDto ฝั่ง backend */
export const validatePassword = ({ current, next, confirm }: PasswordValues): PasswordErrors => {
  const errors: PasswordErrors = {};

  if (!current) errors.current = "validation.currentRequired";

  if (next.length < 8) errors.next = "auth:validation.passwordMin";
  else if (next.length > 128) errors.next = "validation.passwordMax";
  else if (!/[A-Z]/.test(next)) errors.next = "auth:validation.passwordUpper";
  else if (!/[a-z]/.test(next)) errors.next = "auth:validation.passwordLower";
  else if (!/[0-9!@#$%^&*(),.?":{}|<>]/.test(next)) errors.next = "auth:validation.passwordNumberOrSymbol";
  else if (next === current) errors.next = "validation.passwordSame";

  if (!confirm) errors.confirm = "auth:validation.confirmPasswordRequired";
  else if (confirm !== next) errors.confirm = "auth:validation.passwordMismatch";

  return errors;
};
