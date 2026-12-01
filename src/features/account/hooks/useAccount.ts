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
import {
  SERVER_PROFILE_FIELDS,
  type PasswordValues,
  type ProfileValues,
  type ServerProfile,
} from "../type";
import { useAccountIdentity } from "./useAccountIdentity";

const isForbiddenError = (error: unknown) =>
  isAxiosError(error) && error.response?.status === 403;

/**
 * ยังไม่มี GET /admin/me จึงดึงแถวของตัวเองจาก GET /admin/all
 * หาก role ปัจจุบันไม่มีสิทธิ์อ่าน (403) จะไม่ retry และใช้ข้อมูลตอน login แทนโดยไม่ขึ้น error
 */
export function useSyncMyProfile() {
  const userId = useAuthStore((state) => state.user?.id);
  const updateUser = useAuthStore((state) => state.updateUser);

  const query = useQuery({
    queryKey: adminListKeys.list(),
    queryFn: adminListApi.getAll,
    enabled: Boolean(userId),
    staleTime: 60 * 1000,
    retry: (failureCount, error) => !isForbiddenError(error) && failureCount < 1,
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
      role: me.role,
      image: me.image ?? "",
    });
  }, [me, userId, updateUser]);

  return {
    ...query,
    loadFailed: query.isError && !isForbiddenError(query.error),
  };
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
  const { userId } = useAccountIdentity();
  const updateUser = useAuthStore((state) => state.updateUser);
  const patchCache = usePatchMyCache();

  return useMutation({
    mutationFn: async (changes: Partial<ProfileValues>) => {
      const server = pickServerChanges(changes);
      if (!userId || Object.keys(server).length === 0) return;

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
    },
    onSuccess: () => toast.success(t("toast.profileSaved")),
    onError: (error) => toast.error(getApiErrorMessage(error, t("toast.profileFailed"))),
  });
}

export function useUploadAvatar() {
  const { t } = useTranslation("account");
  const { userId } = useAccountIdentity();
  const updateUser = useAuthStore((state) => state.updateUser);
  const patchCache = usePatchMyCache();

  return useMutation({
    mutationFn: accountApi.uploadAvatar,
    onSuccess: async (image) => {
      await patchCache(userId, { image });
      updateUser({ image });
      toast.success(t("toast.photoUploaded"));
    },
    onError: (error) => toast.error(getApiErrorMessage(error, t("toast.photoUploadFailed"))),
  });
}

export class WrongPasswordError extends Error {}

export function useChangePassword() {
  const { userId, loginUsername } = useAccountIdentity();

  return useMutation({
    // ไม่เก็บรหัสผ่านค้างใน mutation cache
    gcTime: 0,
    mutationFn: async ({ current, next }: PasswordValues) => {
      if (!userId || !loginUsername) {
        throw new Error("Missing authenticated user");
      }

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
