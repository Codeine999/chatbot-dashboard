import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Dialog, DialogOverlay, DialogPortal } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useSyncMyProfile } from "../hooks/useAccount";
import { useAccountIdentity } from "../hooks/useAccountIdentity";
import { useProfileForm } from "../hooks/useProfileForm";
import type { AccountTab } from "../type";
import { AccountAvatar } from "./AccountAvatar";
import { BellIcon, ChevronIcon, CloseIcon, ProfileIcon, ShieldIcon } from "./icons";
import { ProfilePanel } from "./ProfilePanel";
import { SecurityPanel } from "./SecurityPanel";

const TABS = [
  { id: "profile", labelKey: "dialog.profile", icon: ProfileIcon },
  { id: "security", labelKey: "dialog.security", icon: ShieldIcon },
] as const;

const navItemClass = (active: boolean) =>
  cn(
    "flex h-[34px] shrink-0 cursor-pointer items-center gap-2.5 rounded-[6px] px-2.5 text-left text-sm outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-blue-300/50 sm:w-full",
    active ? "bg-acct-hover font-medium text-acct-fg" : "text-acct-fg-2 hover:bg-acct-hover"
  );

type ContentProps = {
  tab: AccountTab;
  onTabChange: (tab: AccountTab) => void;
  onClose: () => void;
};

/** mount เฉพาะตอนเปิด ฟอร์มที่ยังไม่บันทึกจึงคงอยู่ตอนสลับแท็บ และถูกทิ้งตอนปิดป็อปอัป */
const AccountSettingsContent = ({ tab, onTabChange, onClose }: ContentProps) => {
  const { t } = useTranslation("account");
  const { profile } = useAccountIdentity();
  const myProfile = useSyncMyProfile();
  const form = useProfileForm();
  const activeLabel = t(TABS.find((item) => item.id === tab)?.labelKey ?? "dialog.profile");

  return (
    <>
      {/* mock กว้าง 220px แต่ฟอนต์ไทยของแอปกว้างกว่า ป้าย "รหัสผ่านและความปลอดภัย" จะถูกตัด */}
      <nav
        aria-label={t("dialog.categories")}
        className="flex shrink-0 flex-col gap-0.5 border-b border-acct-border bg-acct-sidebar px-3 py-3 sm:w-[232px] sm:border-r sm:border-b-0 sm:py-4"
      >
        <DialogPrimitive.Title className="px-2.5 pt-1 pb-2.5 text-[15px] leading-normal font-semibold tracking-normal text-acct-fg">
          {t("dialog.title")}
        </DialogPrimitive.Title>
        <span className="hidden px-2.5 pt-1.5 pb-1 text-xs leading-normal font-medium text-acct-muted sm:block">
          {t("dialog.group")}
        </span>

        <div className="flex gap-0.5 overflow-x-auto sm:flex-col">
          {TABS.map(({ id, labelKey, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? "page" : undefined}
              onClick={() => onTabChange(id)}
              className={navItemClass(tab === id)}
            >
              <Icon className="shrink-0" />
              <span className="whitespace-nowrap sm:truncate">{t(labelKey)}</span>
            </button>
          ))}
          {/* ยังไม่มีหน้าตั้งค่าการแจ้งเตือน และ mock ไม่ได้ออกแบบไว้ */}
          <button
            type="button"
            onClick={() => toast.info(t("dialog.notificationsSoon"))}
            className={navItemClass(false)}
          >
            <BellIcon className="shrink-0" />
            <span className="whitespace-nowrap sm:truncate">{t("dialog.notifications")}</span>
          </button>
        </div>

        <div className="mt-auto hidden items-center gap-2.5 rounded-[8px] p-2.5 sm:flex">
          <AccountAvatar className="size-8 text-xs" />
          <span className="flex min-w-0 flex-col leading-[1.3]">
            <span className="truncate text-[13px] font-medium text-acct-fg">{profile.displayName}</span>
            <span className="truncate text-xs text-acct-muted">{profile.email}</span>
          </span>
        </div>
      </nav>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-1.5 border-b border-acct-border pr-14 pl-6 text-sm">
          <span className="shrink-0 text-acct-muted">{t("dialog.title")}</span>
          <ChevronIcon size={14} className="shrink-0 text-acct-faint" />
          <span className="truncate font-medium text-acct-fg">{activeLabel}</span>
        </header>

        {tab === "profile" ? (
          <ProfilePanel form={form} loadFailed={myProfile.loadFailed} onCancel={onClose} />
        ) : (
          <SecurityPanel />
        )}
      </div>

      <DialogPrimitive.Close
        aria-label={t("dialog.close")}
        className="absolute top-3.5 right-3.5 flex size-7 cursor-pointer items-center justify-center rounded-[6px] text-acct-muted outline-none hover:bg-acct-hover focus-visible:ring-[3px] focus-visible:ring-blue-300/50"
      >
        <CloseIcon />
      </DialogPrimitive.Close>
    </>
  );
};

type Props = {
  open: boolean;
  tab: AccountTab;
  onTabChange: (tab: AccountTab) => void;
  onOpenChange: (open: boolean) => void;
};

/**
 * ป็อปอัป "ตั้งค่าบัญชี" ใช้ primitive ตรง ๆ เพราะ DialogContent กลาง
 * มี padding, grid และปุ่มปิดของตัวเองที่ไม่ตรงกับ mock
 */
export const AccountSettingsDialog = ({ open, tab, onTabChange, onOpenChange }: Props) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogPortal>
      <DialogOverlay className="bg-[var(--acct-overlay)]" />
      <DialogPrimitive.Content
        aria-describedby={undefined}
        // โฟกัสที่กล่องแทนปุ่มแรก ไม่ให้เมนูซ้ายขึ้นวงโฟกัสทันทีที่เปิด
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
        className="fixed top-1/2 left-1/2 z-50 flex h-[675px] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[820px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[12px] border border-acct-border bg-acct-surface text-left shadow-[0_24px_60px_rgba(0,0,0,0.28)] duration-200 outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 sm:flex-row"
      >
        <AccountSettingsContent tab={tab} onTabChange={onTabChange} onClose={() => onOpenChange(false)} />
      </DialogPrimitive.Content>
    </DialogPortal>
  </Dialog>
);
