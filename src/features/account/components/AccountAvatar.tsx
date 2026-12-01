import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useAccountIdentity } from "../hooks/useAccountIdentity";

/** รูปของผู้ใช้ปัจจุบัน ถ้าไม่มีรูปเป็นตัวย่อบนพื้นไล่สีตาม mock — ขนาดและขนาดอักษรกำหนดผ่าน className */
export const AccountAvatar = ({ className }: { className?: string }) => {
  const { image, initials, profile } = useAccountIdentity();

  return (
    <Avatar className={cn("size-9 text-[13px]", className)}>
      <AvatarImage src={image} alt={profile.displayName} className="object-cover" />
      <AvatarFallback className="bg-linear-135 from-[#e0e7ff] to-[#fce7f3] font-semibold text-[#3730a3]">
        {initials}
      </AvatarFallback>
    </Avatar>
  );
};
