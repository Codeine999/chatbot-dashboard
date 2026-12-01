import { useTranslation } from "react-i18next";
import type { ProfileForm } from "../hooks/useProfileForm";
import type { ProfileField } from "../type";
import { AvatarSection } from "./AvatarSection";
import { MailIcon, PhoneIcon } from "./icons";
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
          <Section title={t("personal.title")}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField label={t("personal.firstName")} maxLength={100} {...bind("firstName")} />
              <TextField label={t("personal.lastName")} maxLength={100} {...bind("lastName")} />
            </div>
          </Section>

          <div className="flex shrink-0 flex-col gap-4">
            <TextField
              label={t("contact.email")}
              type="email"
              icon={<MailIcon size={15} />}
              maxLength={255}
              {...bind("email")}
            />
            <TextField
              label={t("contact.phone")}
              type="tel"
              icon={<PhoneIcon size={15} />}
              maxLength={30}
              {...bind("phone")}
            />
          </div>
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
