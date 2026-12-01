import { useTranslation } from "react-i18next";
import type { ProfileForm } from "../hooks/useProfileForm";
import type { ProfileField } from "../type";
import { DISPLAY_NAME_MAX } from "../utils/profile";
import { AvatarSection } from "./AvatarSection";
import { AtIcon, CheckIcon, MailIcon, PhoneIcon } from "./icons";
import { AccountButton, Divider, Section, TextField } from "./parts";

type Props = {
  form: ProfileForm;
  /** โหลดข้อมูลล่าสุดจาก server ไม่สำเร็จ ฟอร์มจะแสดงข้อมูลตอน login */
  loadFailed: boolean;
  onCancel: () => void;
};

export const ProfilePanel = ({ form, loadFailed, onCancel }: Props) => {
  const { t } = useTranslation("account");
  const { values, errors } = form;

  const bind = (field: ProfileField) => ({
    name: field,
    autoComplete: "off",
    value: values[field],
    // key ที่ขึ้นต้นด้วย namespace อื่น (auth:...) จะถูกแปลจาก namespace นั้น
    error: errors[field] ? t(errors[field]) : undefined,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
      form.setValue(field, event.target.value),
  });

  // backend ยังไม่มีการยืนยันอีเมล จึงถือว่าอีเมลที่บันทึกแล้วยืนยันแล้ว
  const emailVerified = Boolean(values.email) && values.email === form.savedEmail;

  return (
    <form
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        form.submit();
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-6">
        {loadFailed && (
          <p role="alert" className="shrink-0 text-[13px] text-acct-danger">
            {t("profile.loadFailed")}
          </p>
        )}

        <AvatarSection />
        <Divider />

        <fieldset disabled={form.isSaving} className="contents">
          <Section title={t("personal.title")} description={t("personal.description")}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField label={t("personal.firstName")} maxLength={100} {...bind("firstName")} />
              <TextField label={t("personal.lastName")} maxLength={100} {...bind("lastName")} />
            </div>
            <TextField
              label={t("personal.displayName")}
              hint={t("personal.displayNameHint")}
              maxLength={DISPLAY_NAME_MAX}
              {...bind("displayName")}
            />
            <TextField
              label={t("personal.username")}
              hint={t("personal.usernameUrl", { username: values.username })}
              icon={<AtIcon size={15} />}
              maxLength={100}
              {...bind("username")}
            />
          </Section>
          <Divider />

          <Section title={t("contact.title")} description={t("contact.description")}>
            <TextField
              label={t("contact.email")}
              type="email"
              icon={<MailIcon size={15} />}
              maxLength={255}
              className={emailVerified ? "pr-24" : undefined}
              trailing={
                emailVerified && (
                  <span className="pointer-events-none absolute right-2 top-1/2 inline-flex h-[22px] -translate-y-1/2 items-center gap-1 rounded-[6px] bg-acct-hover px-2 text-xs font-medium text-acct-success">
                    <CheckIcon size={12} />
                    {t("contact.verified")}
                  </span>
                )
              }
              {...bind("email")}
            />
            <TextField
              label={t("contact.phone")}
              type="tel"
              icon={<PhoneIcon size={15} />}
              maxLength={30}
              {...bind("phone")}
            />
          </Section>
        </fieldset>
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-acct-border bg-acct-surface px-6 py-3.5">
        <span aria-live="polite" className="text-[13px] leading-normal text-acct-muted">
          {form.isDirty ? t("footer.unsaved") : ""}
        </span>
        <span className="ml-auto flex gap-2">
          <AccountButton onClick={onCancel}>{t("footer.cancel")}</AccountButton>
          <AccountButton
            type="submit"
            variant="solid"
            className="px-4"
            disabled={!form.isDirty || form.isSaving}
          >
            {form.isSaving ? t("footer.saving") : t("footer.save")}
          </AccountButton>
        </span>
      </div>
    </form>
  );
};
