import type { SVGProps } from "react";

/** ไอคอนชุดเดียวกับ mock ใช้ path ตรงตัว (หลายตัวไม่ตรงกับ lucide) */
type IconProps = SVGProps<SVGSVGElement> & { size?: number };

const createIcon = (paths: React.ReactNode, defaultStroke = 1.8) => {
  const Icon = ({ size = 16, strokeWidth = defaultStroke, ...props }: IconProps) => (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {paths}
    </svg>
  );
  return Icon;
};

export const ProfileIcon = createIcon(
  <>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1-4 4-6 8-6s7 2 8 6" />
  </>
);
export const ShieldIcon = createIcon(
  <>
    <path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z" />
    <path d="M9 12l2.2 2.2L15.5 10" />
  </>
);
export const BellIcon = createIcon(
  <>
    <path d="M6 8a6 6 0 0112 0c0 7 3 8 3 8H3s3-1 3-8" />
    <path d="M10 20a2 2 0 004 0" />
  </>
);
export const CardIcon = createIcon(
  <>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M3 10h18" />
  </>
);
export const WorkspaceIcon = createIcon(
  <>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
  </>
);
export const ThemeIcon = createIcon(
  <>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </>
);
export const LanguageIcon = createIcon(
  <>
    <path d="M5 8l6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6" />
  </>
);
export const LogoutIcon = createIcon(<path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3M10 17l5-5-5-5M15 12H3" />);
export const ChevronIcon = createIcon(<path d="M9 6l6 6-6 6" />);
export const CloseIcon = createIcon(<path d="M6 6l12 12M18 6L6 18" />);
export const CameraIcon = createIcon(
  <>
    <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
    <circle cx="12" cy="13" r="3.5" />
  </>
);
export const UploadIcon = createIcon(<path d="M12 16V4M7 9l5-5 5 5M4 20h16" />);
export const TrashIcon = createIcon(<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />);
export const AtIcon = createIcon(
  <>
    <circle cx="12" cy="12" r="4" />
    <path d="M16 8v5a3 3 0 006 0v-1a10 10 0 10-4 8" />
  </>
);
export const MailIcon = createIcon(
  <>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M3 7l9 6 9-6" />
  </>
);
export const PhoneIcon = createIcon(
  <path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2" />
);
export const CheckIcon = createIcon(<path d="M5 12.5l4.5 4.5L19 7.5" />, 2.6);
export const EyeIcon = createIcon(
  <>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </>
);
export const EyeOffIcon = createIcon(
  <>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
    <path d="M4 4l16 16" />
  </>
);
export const KeyIcon = createIcon(
  <>
    <circle cx="8" cy="15" r="4" />
    <path d="M10.8 12.2L20 3M17 6l3 3" />
  </>
);
export const MonitorIcon = createIcon(
  <>
    <rect x="3" y="4" width="18" height="12" rx="2" />
    <path d="M8 20h8M12 16v4" />
  </>
);
export const SpinnerIcon = createIcon(<path d="M12 3a9 9 0 109 9" />);
