import { useCallback, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { getApiErrorMessage } from "@/api/api";
import { adminListKeys } from "@/features/adminList/hooks/useAdminList";
import { adminListApi } from "@/features/adminList/services/adminList.service";
import type { AdminAccount } from "@/features/adminList/type";
import { useAuthStore } from "@/features/auth/store/auth.store";
import { accountApi } from "../services/account.service";
import { useAccountMockStore } from "../store/accountMock.store";
import {
  SERVER_PROFILE_FIELDS,
  type PasswordValues,
  type ProfileValues,
  type ServerProfile,
} from "../type";
import { useAccountIdentity } from "./useAccountIdentity";

/**
 * ยังไม่มี GET /admin/me จึงดึงแถวของตัวเองจาก GET /admin/all (อ่านได้ทุก role)
 * แล้ว sync เข้า auth store ให้ navbar กับป็อปอัปเห็นข้อมูลล่าสุดชุดเดียวกัน
 */
export function useSyncMyProfile() {
  const userId = useAuthStore((state) => state.user?.id);
  const updateUser = useAuthStore((state) => state.updateUser);

  const query = useQuery({
    queryKey: adminListKeys.list(),
    queryFn: adminListApi.getAll,
    staleTime: 60 * 1000,
    select: useCallback(
      (admins: AdminAccount[]) => admins.find((admin) => admin.id === userId),
      [userId]
    ),
  });

  const me = query.data;
  useEffect(() => {
    if (!me || me.id !== userId) return;
    updateUser({
      firstname: me.firstName,
      lastname: me.lastName,
      username: me.username,
      email: me.email,
      phone: me.phone,
      image: me.image ?? "",
    });
  }, [me, userId, updateUser]);

  return query;
}

/** แก้แถวของตัวเองใน cache ก่อน refetch ไม่ให้ข้อมูลเก่าเขียนทับ auth store ที่เพิ่งอัปเดต */
function usePatchMyCache() {
  const queryClient = useQueryClient();

  return async (userId: string, patch: Partial<AdminAccount>) => {
    await queryClient.cancelQueries({ queryKey: adminListKeys.all });
    queryClient.setQueryData<AdminAccount[]>(adminListKeys.list(), (admins) =>
      admins?.map((admin) => (admin.id === userId ? { ...admin, ...patch } : admin))
    );
    void queryClient.invalidateQueries({ queryKey: adminListKeys.all });
  };
}

const pickServerChanges = (changes: Partial<ProfileValues>): Partial<ServerProfile> =>
  Object.fromEntries(
    SERVER_PROFILE_FIELDS.flatMap((field) =>
      changes[field] === undefined ? [] : [[field, changes[field]]]
    )
  );

export function useSaveProfile() {
  const { t } = useTranslation("account");
  const { userId, canSaveToServer } = useAccountIdentity();
  const updateUser = useAuthStore((state) => state.updateUser);
  const patchCache = usePatchMyCache();
  const patchMock = useAccountMockStore((state) => state.patch);
  const mockProfile = useAccountMockStore((state) => state.byUser[userId]?.profile);

  return useMutation({
    mutationFn: async (changes: Partial<ProfileValues>) => {
      const server = pickServerChanges(changes);

      if (canSaveToServer && Object.keys(server).length > 0) {
        // backend เก็บอีเมลเป็นตัวพิมพ์เล็ก ฝั่งนี้ต้องตรงกันไม่งั้นค่าจะเพี้ยนจนกว่าจะ refetch
        if (server.email) server.email = server.email.toLowerCase();
        await accountApi.update(userId, server);

        const { firstName, lastName, ...rest } = server;
        await patchCache(userId, server);
        updateUser({
          ...rest,
          ...(firstName !== undefined && { firstname: firstName }),
          ...(lastName !== undefined && { lastname: lastName }),
        });
      }

      // บันทึกค่าจำลองหลังจากของจริงผ่านแล้ว ถ้า API ล้มจะไม่บันทึกครึ่ง ๆ
      if (changes.displayName !== undefined) {
        patchMock(userId, { displayName: changes.displayName });
      }
      if (!canSaveToServer && Object.keys(server).length > 0) {
        patchMock(userId, { profile: { ...mockProfile, ...server } });
      }
    },
    onSuccess: (_, changes) => {
      if (!canSaveToServer) {
        toast.warning(t("mock.title"), { description: t("mock.profile") });
        return;
      }
      if (changes.displayName === undefined) {
        toast.success(t("toast.profileSaved"));
      } else if (Object.keys(pickServerChanges(changes)).length > 0) {
        toast.success(t("toast.profileSaved"), { description: t("mock.displayName") });
      } else {
        toast.warning(t("mock.title"), { description: t("mock.displayName") });
      }
    },
    onError: (error) => toast.error(getApiErrorMessage(error, t("toast.profileFailed"))),
  });
}

export function useUploadAvatar() {
  const { t } = useTranslation("account");
  const { userId } = useAccountIdentity();
  const updateUser = useAuthStore((state) => state.updateUser);
  const patchCache = usePatchMyCache();
  const patchMock = useAccountMockStore((state) => state.patch);

  return useMutation({
    mutationFn: accountApi.uploadAvatar,
    onSuccess: async (image) => {
      patchMock(userId, { hiddenImage: undefined });
      await patchCache(userId, { image });
      updateUser({ image });
      toast.success(t("toast.photoUploaded"));
    },
    onError: (error) => toast.error(getApiErrorMessage(error, t("toast.photoUploadFailed"))),
  });
}

export function useRemoveAvatar() {
  const { t } = useTranslation("account");
  const { userId, storedImage, canSaveToServer } = useAccountIdentity();
  const updateUser = useAuthStore((state) => state.updateUser);
  const patchCache = usePatchMyCache();
  const patchMock = useAccountMockStore((state) => state.patch);

  return useMutation({
    mutationFn: async () => {
      if (!canSaveToServer) {
        patchMock(userId, { hiddenImage: storedImage });
        return;
      }
      await accountApi.update(userId, { image: null });
      await patchCache(userId, { image: null });
      updateUser({ image: "" });
    },
    onSuccess: () => {
      if (canSaveToServer) toast.success(t("toast.photoRemoved"));
      else toast.warning(t("mock.title"), { description: t("mock.photoRemove") });
    },
    onError: (error) => toast.error(getApiErrorMessage(error, t("toast.photoRemoveFailed"))),
  });
}

export class WrongPasswordError extends Error {}

export function useChangePassword() {
  const { userId, loginUsername, canSaveToServer } = useAccountIdentity();

  return useMutation({
    // ไม่เก็บรหัสผ่านค้างใน mutation cache
    gcTime: 0,
    mutationFn: async ({ current, next }: PasswordValues) => {
      if (!canSaveToServer) return;

      try {
        await accountApi.verifyPassword(loginUsername, current);
      } catch (error) {
        if (isAxiosError(error) && error.response?.status === 401) {
          throw new WrongPasswordError();
        }
        throw error;
      }
      await accountApi.update(userId, { password: next });
    },
  });
}
