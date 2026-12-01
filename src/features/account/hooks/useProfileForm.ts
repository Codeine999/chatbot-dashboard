import { useState } from "react";
import type { ProfileField, ProfileValues } from "../type";
import { validateProfile, type ProfileErrors } from "../utils/profile";
import { useSaveProfile } from "./useAccount";
import { useAccountIdentity } from "./useAccountIdentity";

/**
 * เก็บเฉพาะ field ที่ผู้ใช้พิมพ์ทับ ค่าที่เหลืออ่านจากโปรไฟล์ปัจจุบันเสมอ
 * ข้อมูลจาก server ที่มาทีหลังจึงไม่ทับสิ่งที่กำลังพิมพ์
 */
export function useProfileForm() {
  const { profile } = useAccountIdentity();
  const save = useSaveProfile();
  const [draft, setDraft] = useState<Partial<ProfileValues>>({});
  const [errors, setErrors] = useState<ProfileErrors>({});

  const changes: Partial<ProfileValues> = Object.fromEntries(
    (Object.entries(draft) as [ProfileField, string][])
      .map(([field, value]) => [field, value.trim()] as const)
      .filter(([field, value]) => value !== profile[field])
  );
  const isDirty = Object.keys(changes).length > 0;

  const setValue = (field: ProfileField, value: string) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const submit = () => {
    if (!isDirty || save.isPending) return;

    const nextErrors = validateProfile(changes);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    save.mutate(changes, { onSuccess: () => setDraft({}) });
  };

  return {
    values: { ...profile, ...draft },
    savedEmail: profile.email,
    errors,
    isDirty,
    isSaving: save.isPending,
    setValue,
    submit,
  };
}

export type ProfileForm = ReturnType<typeof useProfileForm>;
