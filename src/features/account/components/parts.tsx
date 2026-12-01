import { useId } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** ชิ้นส่วนที่แท็บในป็อปอัปตั้งค่าบัญชีใช้ร่วมกัน */

const accountButton = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] border font-medium outline-none transition-[background-color,box-shadow] duration-150 focus-visible:ring-[3px] focus-visible:ring-blue-300/50 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        outline:
          "border-acct-border bg-acct-surface text-acct-fg shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:bg-acct-hover",
        danger: "border-transparent bg-transparent text-acct-danger hover:bg-acct-hover",
        solid: "border-transparent bg-primary text-primary-foreground hover:bg-primary/90",
      },
      size: {
        default: "h-9 px-3.5 text-sm",
        sm: "h-8 px-3 text-[13px]",
        xs: "h-[30px] px-2.5 text-[13px]",
      },
    },
    defaultVariants: { variant: "outline", size: "default" },
  }
);

export const AccountButton = ({
  className,
  variant,
  size,
  type = "button",
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof accountButton>) => (
  <button type={type} className={cn(accountButton({ variant, size }), className)} {...props} />
);

export const Section = ({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) => (
  <section className="flex shrink-0 flex-col gap-4">
    <div className="flex flex-col gap-0.5">
      <h3 className="text-[15px] leading-normal tracking-normal text-acct-fg">{title}</h3>
      {description && <p className="text-[13px] leading-normal text-acct-muted">{description}</p>}
    </div>
    {children}
  </section>
);

export const Divider = () => <div className="h-px shrink-0 bg-acct-border" />;

/** แถวไอคอน + หัวข้อ/คำอธิบาย + ปุ่มท้ายแถว (ลืมรหัสผ่าน, อุปกรณ์ที่ล็อกอิน) */
export const ListRow = ({
  icon,
  title,
  description,
  action,
  descriptionClassName,
}: {
  icon: React.ReactNode;
  title: React.ReactNode;
  description: string;
  action?: React.ReactNode;
  descriptionClassName?: string;
}) => (
  <div className="flex shrink-0 items-center gap-3">
    <span className="flex text-acct-muted">{icon}</span>
    <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm leading-normal">
      <span className="font-medium text-acct-fg">{title}</span>
      <span className={cn("break-words text-acct-muted", descriptionClassName)}>{description}</span>
    </span>
    {action}
  </div>
);

type TextFieldProps = Omit<React.ComponentProps<"input">, "id"> & {
  label: string;
  hint?: React.ReactNode;
  /** ข้อความที่แปลแล้ว ถ้ามีจะแสดงแทน hint */
  error?: string;
  /** ไอคอนด้านซ้ายในช่อง */
  icon?: React.ReactNode;
  /** ของที่ลอยอยู่ด้านขวาในช่อง ต้องกำหนด padding ขวาเองผ่าน className */
  trailing?: React.ReactNode;
};

export const TextField = ({
  label,
  hint,
  error,
  icon,
  trailing,
  className,
  type = "text",
  children,
  ...props
}: TextFieldProps) => {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium leading-normal text-acct-fg">
        {label}
      </label>
      <div className="relative">
        {icon && (
          <span className="pointer-events-none absolute left-[11px] top-1/2 flex -translate-y-1/2 text-acct-muted">
            {icon}
          </span>
        )}
        <input
          id={id}
          type={type}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className={cn(
            "h-[38px] w-full rounded-[8px] border border-acct-border bg-acct-surface px-3 text-sm text-acct-fg shadow-[0_1px_2px_rgba(0,0,0,0.04)] outline-none transition-[border-color,box-shadow] focus:border-acct-faint focus:shadow-[0_0_0_3px_var(--acct-focus)] aria-invalid:border-acct-danger disabled:opacity-60",
            icon && "pl-[34px]",
            className
          )}
          {...props}
        />
        {trailing}
      </div>
      {children}
      {message && (
        <span
          id={messageId}
          role={error ? "alert" : undefined}
          className={cn("break-words text-xs leading-normal", error ? "text-acct-danger" : "text-acct-muted")}
        >
          {message}
        </span>
      )}
    </div>
  );
};
