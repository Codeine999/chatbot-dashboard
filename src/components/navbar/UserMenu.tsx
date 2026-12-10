import { useCallback, useState } from "react";
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import { useTranslation } from "react-i18next";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme } from "@/components/context/themeProvider";
import { AccountAvatar } from "@/features/account/components/AccountAvatar";
import { AccountSettingsDialog } from "@/features/account/components/AccountSettingsDialog";
import {
  LanguageIcon,
  LogoutIcon,
  ProfileIcon,
  ShieldIcon,
  ThemeIcon,
  WorkspaceIcon,
} from "@/features/account/components/icons";
import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES, type Language } from "@/i18n/config";
import { useLanguage } from "@/i18n/useLanguage";
import { useAccountIdentity } from "@/features/account/hooks/useAccountIdentity";
import type { AccountTab } from "@/features/account/type";
import { useLogout } from "@/features/auth/hooks/useAuth";
import { SettingsDialog } from "@/features/setting/components/SettingsDialog";
import { useHotkey } from "@/hooks/useHotkey";

const ITEM_CLASS =
  "h-[34px] gap-2.5 rounded-[6px] px-2 py-0 text-sm text-acct-fg focus:bg-acct-hover focus:text-acct-fg";
/** ต้องใส่ class สีที่ตัว svg ไม่งั้นสีเริ่มต้นของ DropdownMenuItem จะทับ */
const ICON_CLASS = "text-acct-muted";
const SEPARATOR_CLASS = "bg-acct-hover";
const THEMES = ["light", "dark"] as const;
/** กล่องไอคอนและปุ่มสลับ กว้างเท่ากันทุกแถว ให้จุดเริ่มและจุดสิ้นสุดตรงกัน */
const ICON_BOX_CLASS = "flex size-4 shrink-0 items-center justify-center";
const SEGMENT_CLASS = "ml-auto flex w-[116px] gap-0.5 rounded-[6px] bg-acct-hover p-0.5";
const SEGMENT_ITEM_CLASS =
  "flex-1 cursor-pointer rounded px-2 py-px text-center text-xs text-acct-muted outline-none focus-visible:ring-2 focus-visible:ring-blue-300/50 data-[state=checked]:bg-acct-segment data-[state=checked]:text-acct-fg data-[state=checked]:shadow-[0_1px_2px_rgba(0,0,0,0.08)]";

export const UserMenu = () => {
  const { t } = useTranslation("account");
  const logout = useLogout();
  const { theme, setTheme } = useTheme();
  const { language, setLanguage } = useLanguage();
  const { profile } = useAccountIdentity();

  const [menuOpen, setMenuOpen] = useState(false);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  // แยก open กับ tab กันเนื้อหาสลับระหว่าง animation ตอนปิด
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountTab, setAccountTab] = useState<AccountTab>("profile");

  const openAccount = useCallback((tab: AccountTab) => {
    setMenuOpen(false);
    setAccountTab(tab);
    setAccountOpen(true);
  }, []);
  useHotkey("p", useCallback(() => openAccount("profile"), [openAccount]), { shift: true });

  // เหมือน SettingsDialog: ค่า system ถือเป็นสว่างจนกว่าผู้ใช้จะเลือกเอง
  const themeValue = theme === "dark" ? "dark" : "light";

  return (
    <>
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger
          aria-label={t("menu.trigger")}
          className="cursor-pointer rounded-full outline-none transition-shadow focus-visible:shadow-[0_0_0_3px_rgba(147,197,253,0.5)] data-[state=open]:shadow-[0_0_0_2px_var(--background),0_0_0_4px_var(--acct-solid)]"
        >
          <AccountAvatar className="size-[38px]" />
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          sideOffset={7}
          aria-label={t("menu.label")}
          className="w-[260px] rounded-[10px] border-acct-border bg-acct-surface p-1 shadow-[0_10px_30px_rgba(0,0,0,0.12),0_2px_6px_rgba(0,0,0,0.05)]"
        >
          <div className="flex items-center gap-2.5 p-2">
            <AccountAvatar className="size-9" />
            <span className="flex min-w-0 flex-col leading-[1.35]">
              <span className="truncate text-sm font-semibold text-acct-fg">{profile.displayName}</span>
              <span className="truncate text-xs text-acct-muted">{profile.email}</span>
            </span>
          </div>
          <DropdownMenuSeparator className={SEPARATOR_CLASS} />

          <DropdownMenuItem className={ITEM_CLASS} onSelect={() => openAccount("profile")}>
            <ProfileIcon className={ICON_CLASS} />
            {t("menu.profile")}
            <span aria-hidden="true" className="ml-auto font-mono text-[11px] tracking-[0.06em] text-acct-faint">
              ⇧⌘P
            </span>
          </DropdownMenuItem>
          <DropdownMenuItem className={ITEM_CLASS} onSelect={() => openAccount("security")}>
            <ShieldIcon className={ICON_CLASS} />
            {t("menu.security")}
          </DropdownMenuItem>
          {/* ปิดเมนูก่อนเปิดป็อปอัป ไม่งั้นเมนูค้างทับและกดในป็อปอัปไม่ได้ (เหมือนตั้งค่าบัญชี) */}
          <DropdownMenuItem
            className={ITEM_CLASS}
            onSelect={() => {
              setMenuOpen(false);
              setWorkspaceOpen(true);
            }}
          >
            <WorkspaceIcon className={ICON_CLASS} />
            {t("menu.workspace")}
          </DropdownMenuItem>
          <DropdownMenuSeparator className={SEPARATOR_CLASS} />

          <div className="flex h-[34px] items-center gap-2.5 px-2 text-sm text-acct-fg">
            <span className={ICON_BOX_CLASS}>
              <LanguageIcon className={ICON_CLASS} />
            </span>
            {t("menu.language")}
            <DropdownMenuRadioGroup
              value={language}
              onValueChange={(value) => setLanguage(value as Language)}
              aria-label={t("menu.language")}
              className={SEGMENT_CLASS}
            >
              {SUPPORTED_LANGUAGES.map((code) => (
                <DropdownMenuPrimitive.RadioItem
                  key={code}
                  value={code}
                  // สลับภาษาแล้วเมนูไม่ปิด
                  onSelect={(event) => event.preventDefault()}
                  className={SEGMENT_ITEM_CLASS}
                >
                  {LANGUAGE_LABELS[code].short}
                </DropdownMenuPrimitive.RadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </div>

          <div className="flex h-[34px] items-center gap-2.5 px-2 text-sm text-acct-fg">
            <span className={ICON_BOX_CLASS}>
              <ThemeIcon className={ICON_CLASS} />
            </span>
            {t("menu.theme")}
            <DropdownMenuRadioGroup
              value={themeValue}
              onValueChange={(value) => setTheme(value as (typeof THEMES)[number])}
              aria-label={t("menu.theme")}
              className={SEGMENT_CLASS}
            >
              {THEMES.map((value) => (
                <DropdownMenuPrimitive.RadioItem
                  key={value}
                  value={value}
                  // สลับธีมแล้วเมนูไม่ปิด
                  onSelect={(event) => event.preventDefault()}
                  className={SEGMENT_ITEM_CLASS}
                >
                  {t(`menu.${value}`)}
                </DropdownMenuPrimitive.RadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </div>
          <DropdownMenuSeparator className={SEPARATOR_CLASS} />

          <DropdownMenuItem
            className={`${ITEM_CLASS} text-acct-danger focus:text-acct-danger`}
            onSelect={logout}
          >
            <LogoutIcon className="text-acct-danger" />
            {t("menu.logout")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AccountSettingsDialog
        open={accountOpen}
        tab={accountTab}
        onTabChange={setAccountTab}
        onOpenChange={setAccountOpen}
      />
      <SettingsDialog open={workspaceOpen} onOpenChange={setWorkspaceOpen} />
    </>
  );
};
