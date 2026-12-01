import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/api/api";
import { cn } from "@/lib/utils";
import { useChangePassword, WrongPasswordError } from "../hooks/useAccount";
import { useAccountIdentity } from "../hooks/useAccountIdentity";
import type { PasswordValues } from "../type";
import { getPasswordStrength, validatePassword, type PasswordErrors } from "../utils/password";
import { EyeIcon, EyeOffIcon } from "./icons";
import { AccountButton, Section, TextField } from "./parts";

const EMPTY: PasswordValues = { current: "", next: "", confirm: "" };
/** ตำแหน่ง = ระดับ 0-4 */
const STRENGTH_KEYS = [
  "",
  "password.level.weak",
  "password.level.fair",
  "password.level.good",
  "password.level.strong",
];

const strengthColor = (level: number) =>
  level <= 1 ? "bg-acct-danger" : level === 2 ? "bg-acct-warning" : "bg-acct-strength";

const PasswordInput = (props: React.ComponentProps<typeof TextField>) => {
  const { t } = useTranslation("account");
  const [visible, setVisible] = useState(false);

  return (
    <TextField
      {...props}
      type={visible ? "text" : "password"}
      className="pr-10"
      trailing={
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? t("password.hide") : t("password.show")}
          aria-pressed={visible}
          className="absolute right-1 top-1/2 flex size-[30px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-[6px] text-acct-muted outline-none hover:bg-acct-hover focus-visible:ring-[3px] focus-visible:ring-blue-300/50"
        >
          {visible ? <EyeOffIcon size={15} /> : <EyeIcon size={15} />}
        </button>
      }
    />
  );
};

export const ChangePasswordSection = () => {
  const { t } = useTranslation("account");
  const { loginUsername, canSaveToServer } = useAccountIdentity();
  const changePassword = useChangePassword();
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<PasswordErrors>({});
  const strength = getPasswordStrength(values.next);
  const isComplete = Boolean(values.current && values.next && values.confirm);

  const bind = (field: keyof PasswordValues) => ({
    value: values[field],
    error: errors[field] ? t(errors[field]) : undefined,
    maxLength: 128,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      const { value } = event.target;
      setValues((current) => ({ ...current, [field]: value }));
      setErrors((current) => ({ ...current, [field]: undefined }));
    },
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!isComplete || changePassword.isPending) return;

    const nextErrors = validatePassword(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    changePassword.mutate(values, {
      onSuccess: () => {
        setValues(EMPTY);
        if (canSaveToServer) toast.success(t("toast.passwordChanged"));
        else toast.warning(t("mock.title"), { description: t("mock.password") });
      },
      onError: (error) => {
        if (error instanceof WrongPasswordError) {
          setErrors({ current: "validation.currentWrong" });
          return;
        }
        toast.error(getApiErrorMessage(error, t("toast.passwordFailed")));
      },
    });
  };

  return (
    <Section title={t("password.title")} description={t("password.description")}>
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* ให้ password manager รู้ว่ารหัสใหม่เป็นของบัญชีไหน */}
        <input type="text" autoComplete="username" value={loginUsername} readOnly hidden />

        <fieldset disabled={changePassword.isPending} className="contents">
          <PasswordInput
            label={t("password.current")}
            autoComplete="current-password"
            {...bind("current")}
          />
          <PasswordInput label={t("password.next")} autoComplete="new-password" {...bind("next")}>
            <div className="flex gap-1" aria-hidden="true">
              {[1, 2, 3, 4].map((segment) => (
                <span
                  key={segment}
                  className={cn(
                    "h-1 flex-1 rounded-full transition-colors",
                    segment <= strength ? strengthColor(strength) : "bg-acct-hover"
                  )}
                />
              ))}
            </div>
            <span aria-live="polite" className="text-xs leading-normal text-acct-muted">
              {strength > 0 && (
                <>
                  {t("password.strength")}{" "}
                  <b className="font-medium text-acct-fg">{t(STRENGTH_KEYS[strength])}</b>
                  {" · "}
                </>
              )}
              {t("password.rules")}
            </span>
          </PasswordInput>
          <PasswordInput
            label={t("password.confirm")}
            autoComplete="new-password"
            {...bind("confirm")}
          />
        </fieldset>

        <div className="flex flex-col items-start gap-2">
          <AccountButton
            type="submit"
            variant="solid"
            className="px-4"
            disabled={!isComplete || changePassword.isPending}
          >
            {changePassword.isPending ? t("footer.saving") : t("password.submit")}
          </AccountButton>
          {!canSaveToServer && (
            <span className="text-xs leading-normal text-acct-muted">{t("password.mockNote")}</span>
          )}
        </div>
      </form>
    </Section>
  );
};
