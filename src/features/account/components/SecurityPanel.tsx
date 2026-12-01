import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { MOCK_OTHER_DEVICES } from "../mock/devices.mock";
import { useAccountIdentity } from "../hooks/useAccountIdentity";
import { useAccountMockStore } from "../store/accountMock.store";
import type { DeviceSession } from "../type";
import { getCurrentDevice } from "../utils/currentDevice";
import { ChangePasswordSection } from "./ChangePasswordSection";
import { KeyIcon, MonitorIcon } from "./icons";
import { AccountButton, Divider, ListRow, Section } from "./parts";

/** backend ยังไม่มีทั้งอีเมลรีเซ็ตรหัสผ่านและรายการ session ทั้งสองส่วนนี้จึงเป็นของจำลอง */
export const SecurityPanel = () => {
  const { t } = useTranslation("account");
  const { profile } = useAccountIdentity();
  const signedOut = useAccountMockStore((state) => state.signedOutDeviceIds);
  const signOutDevice = useAccountMockStore((state) => state.signOutDevice);
  const [currentDevice] = useState(() => getCurrentDevice());

  const devices = [
    currentDevice,
    ...MOCK_OTHER_DEVICES.filter((device) => !signedOut.includes(device.id)),
  ];

  const handleSignOut = (device: DeviceSession) => {
    signOutDevice(device.id);
    toast.warning(t("mock.title"), { description: t("mock.device") });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-6">
      <ChangePasswordSection />
      <Divider />

      <ListRow
        icon={<KeyIcon />}
        title={t("forgot.title")}
        description={t("forgot.description", { email: profile.email })}
        action={
          <AccountButton
            className="h-8 text-[13px]"
            onClick={() => toast.warning(t("mock.title"), { description: t("mock.resetLink") })}
          >
            {t("forgot.action")}
          </AccountButton>
        }
      />
      <Divider />

      <Section title={t("devices.title")} description={t("devices.description")}>
        {devices.map((device) => {
          const isCurrent = device.daysAgo === 0;
          return (
            <ListRow
              key={device.id}
              icon={<MonitorIcon />}
              title={
                <>
                  {t("devices.name", { browser: device.browser, os: device.os })}
                  {isCurrent && (
                    <span className="ml-1.5 text-xs font-medium text-acct-success">
                      {t("devices.current")}
                    </span>
                  )}
                </>
              }
              description={`${t("devices.mockCity")} · ${
                isCurrent ? t("devices.activeNow") : t("devices.daysAgo", { count: device.daysAgo })
              }`}
              descriptionClassName="text-[13px]"
              action={
                !isCurrent && (
                  <AccountButton size="xs" onClick={() => handleSignOut(device)}>
                    {t("devices.signOut")}
                  </AccountButton>
                )
              }
            />
          );
        })}
      </Section>
    </div>
  );
};
