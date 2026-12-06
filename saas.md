# SaaS Migration & Dual-Mode Architecture Plan (`IS_SAAS`)

> แผนการปรับระบบ `chatbot-dashboard` ให้รองรับการทำงาน **2 โหมดจากโค้ดเบสเดียวกัน** ผ่าน License / Environment (`IS_SAAS`):
> - **`IS_SAAS = false` (Dedicated / เจ้าละ Domain):** คงพฤติกรรมเดิมทั้งหมด 100% ไม่กระทบลูกค้าเดิมแต่ละโดเมน ปิดระบบสมัครสาธารณะและส่วน SaaS Billing
> - **`IS_SAAS = true` (Full Multi-Tenant SaaS):** เปิดระบบสมัคร, Onboarding, Subscription/Quota/Billing เต็มรูปแบบ, ดึง UI/Branding/Settings จาก `companyId` ของบัญชีที่ล็อกอินเท่านั้น และ **ห้ามแสดงข้อมูล โลโก้ ไฟล์ static หรือ cache ของเจ้าอื่นเด็ดขาด**

---

## 1. สถาปัตยกรรม Dual-Mode (`IS_SAAS` + License Capabilities)

### 1.1 ปัญหาของ Vite Build-Time Env และแนวทางที่ถูกต้อง
ปัจจุบัน `Dockerfile` และ `.github/workflows/deploy.yml` ฝังค่า `VITE_*` ตอน `bun run build` ซึ่งหากใช้ `VITE_IS_SAAS` เพียงอย่างเดียวจะต้อง build Docker image แยกสำหรับทุกโดเมน

**แนวทางแนะนำ (Hybrid Runtime Config + Build Fallback):**
1. **Runtime Config (Primary):** Backend อ่าน `IS_SAAS` + Signed License ของเครื่องนั้น แล้วเปิด public endpoint `GET /api/system/config` (ไม่ต้อง login เพื่อให้หน้า `/login` และ `/owner-register` ใช้งานได้ทันที) หรือให้ Docker entrypoint เขียนไฟล์ `/config.js` (`window.__APP_CONFIG__`) ก่อนเปิด Nginx
2. **Build-time Fallback:** `VITE_IS_SAAS` ใน `.env` / `Dockerfile` ใช้เป็นค่า fallback เมื่อ dev ในเครื่องหรือเมื่อ `/system/config` ยังไม่พร้อม
3. **Backend Enforcement (Mandatory):** Frontend ใช้ Flag เพื่อ **ซ่อน UI และปิด API call (`enabled: false`)** เท่านั้น — ฝั่ง Backend **ต้อง** บังคับ Guard ตัวเดียวกัน (เช่น `IS_SAAS=false` ต้องปฏิเสธ `POST /admin/auth/owner` และ `/admin/bill/*` ด้วย `403`/`404`)

```mermaid
flowchart TD
    Env["Backend Env / Signed License (IS_SAAS + Capabilities)"] --> SysCfg["GET /api/system/config (Public)"]
    ViteEnv["VITE_IS_SAAS (Build Fallback)"] --> CfgHook["useAppConfig() / useAppFeatures()"]
    SysCfg --> CfgHook

    CfgHook -->|"IS_SAAS = false"| Dedicated["Dedicated Mode (เจ้าละ Domain)\n• ปิด /owner-register\n• คง branding/privacy เดิมของโดเมน\n• ปิด self-serve billing & paywall\n• คงพฤติกรรมเดิม 100%"]
    CfgHook -->|"IS_SAAS = true"| SaaS["SaaS Mode (Multi-Tenant)\n• เปิด /owner-register, /pricing, /reset-password\n• เปิด /bill + Plan Quota ให้ owner\n• โหลด UI/Branding/Settings จาก account.companyId\n• บังคับ Tenant Isolation & Zero Cross-Tenant Cache"]
```

### 1.2 โครงสร้าง Config กลางที่ต้องสร้างใหม่

#### 1) `src/vite-env.d.ts` (แก้ไข)
```ts
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_IS_SAAS?: string;
  readonly VITE_DOCS_URL?: string;
  readonly VITE_FEEDBACK_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare global {
  interface Window {
    __APP_CONFIG__?: {
      API_URL?: string;
      IS_SAAS?: boolean;
    };
  }
}
```

#### 2) `src/config/features.ts` (สร้างใหม่)
แยกความสามารถเป็น **Capability Flags** แทนการเขียน `if (IS_SAAS)` กระจายทั่วโปรเจกต์:

```ts
export type DeploymentMode = "dedicated" | "saas";

export type AppFeatures = {
  /** โหมด SaaS หลัก */
  isSaas: boolean;
  /** เปิดหน้าสมัครสร้างบริษัทเอง (/owner-register) และลิงก์สมัครบนหน้า Login */
  selfRegister: boolean;
  /** เปิดระบบลืมรหัสผ่านและยืนยันอีเมลสาธารณะ */
  publicPasswordReset: boolean;
  /** เปิดหน้า /bill, กระเป๋าเครดิต และประวัติการชำระเงินสำหรับ owner */
  billing: boolean;
  /** เปิดระบบแพ็กเกจรายเดือน + ตัวเช็คโควตา (Seats, Channels, Messages) */
  subscriptionQuota: boolean;
  /** เปิดหน้าตั้งค่าบริษัท (ชื่อ, โลโก้, ข้อมูลออกใบกำกับภาษี) ตาม companyId */
  workspaceSettings: boolean;
  /** รองรับการเชื่อมหลาย LINE OA / หลาย Facebook Page ต่อ 1 บริษัท */
  multiChannel: boolean;
  /** เปิดระบบเชิญทีมงานทางอีเมลแทนการตั้งรหัสผ่านให้ */
  teamInvite: boolean;
  /** โหลด title/favicon/branding จาก companyId แทน static asset ของโดเมน */
  dynamicTenantBranding: boolean;
  /** แสดงเครื่องมือ AdminToolChat (เปิดเฉพาะเมื่อต่อ API จริงแล้ว) */
  adminToolChat: boolean;
};

export type PublicSystemConfig = {
  mode: DeploymentMode;
  isSaas: boolean;
  /** แบรนด์ของแพลตฟอร์ม SaaS (เช่น keeLa) หรือแบรนด์ของโดเมนเมื่อ IS_SAAS=false */
  platformBrand: {
    name: string;
    logoUrl?: string | null;
    faviconUrl?: string | null;
    termsUrl?: string | null;
    privacyUrl?: string | null;
  };
  features: Partial<AppFeatures>;
};

const ENV_IS_SAAS =
  window.__APP_CONFIG__?.IS_SAAS ?? import.meta.env.VITE_IS_SAAS === "true";

export function resolveAppFeatures(serverConfig?: PublicSystemConfig): AppFeatures {
  const isSaas = serverConfig?.isSaas ?? ENV_IS_SAAS;

  const defaults: AppFeatures = isSaas
    ? {
        isSaas: true,
        selfRegister: true,
        publicPasswordReset: true,
        billing: true,
        subscriptionQuota: true,
        workspaceSettings: true,
        multiChannel: true,
        teamInvite: true,
        dynamicTenantBranding: true,
        adminToolChat: false, // ปิดจนกว่าจะต่อ API จริง (ปัจจุบันเป็น mock)
      }
    : {
        isSaas: false,
        selfRegister: false,
        publicPasswordReset: false,
        billing: false,
        subscriptionQuota: false,
        workspaceSettings: false,
        multiChannel: false,
        teamInvite: false,
        dynamicTenantBranding: false,
        adminToolChat: true, // คงพฤติกรรมเดิมของ dedicated mode
      };

  return { ...defaults, ...(serverConfig?.features ?? {}), isSaas };
}
```

#### 3) `src/features/auth/components/FeatureRoute.tsx` (สร้างใหม่)
ใช้คู่กับ `<RoleRoute>` ใน `src/App.tsx`:
```tsx
import { Navigate, Outlet } from "react-router-dom";
import type { AppFeatures } from "@/config/features";
import { useAppFeatures } from "@/hooks/useAppFeatures";

export const FeatureRoute = ({
  feature,
  redirectTo = "/",
}: {
  feature: keyof AppFeatures;
  redirectTo?: string;
}) => {
  const features = useAppFeatures();
  if (!features[feature]) return <Navigate to={redirectTo} replace />;
  return <Outlet />;
};
```

---

## 2. ผลการ Scan โค้ดเบสทั้งหมด (Full Audit ของทั้ง 22 Features + Core Layers)

ตารางด้านล่างคือผลสแกนจริงทุกโมดูลในโปรเจกต์ เพื่อดูว่าจุดไหนใช้ได้ทันที จุดไหนเป็น mock จุดไหนมีจุดรั่วข้าม tenant และต้องแก้อะไรในแต่ละโหมด:

| โมดูล / ไฟล์ | สถานะปัจจุบัน & API / Storage | เมื่อ `IS_SAAS=false` (เดิม) | เมื่อ `IS_SAAS=true` (SaaS) | ระดับงาน |
| :--- | :--- | :--- | :--- | :---: |
| **`src/features/auth`** (`Login`, `ResetPassword`, `OwnerRegister`, `auth.store.ts`, `useAuth.ts`) | JWT ใน `localStorage("auth")` **ยังไม่มี `companyId` ใน `AuthUser`**; `ResetPassword.tsx` เป็นหน้าเปล่า; `Login.tsx` ลืมรหัสผ่านเป็น `setTimeout`, ลิงก์ Terms/Privacy/NoAccount เป็น `#`; `OwnerRegister` เปิดสาธารณะตลอด + เก็บ draft ใน `localStorage` | **ต้องปิด `/owner-register`** ไม่ให้คนนอกสมัครเข้าโดเมนเฉพาะกิจ; คงหน้า Login เดิม | เพิ่ม `companyId` ใน `AuthUser`; เปิด `/owner-register` + ลิงก์จาก Login; ต่อ API ลืมรหัสผ่าน/ยืนยันอีเมลจริง; เพิ่ม CAPTCHA (Turnstile); ล้าง storage/socket/stores ทั้งหมดใน `useLogout()` และ `clearAuth()` | **Critical** |
| **`src/features/company`** (`company.service.ts`, `useCompany.ts`) | มีแค่ `GET /admin/company/brand-info` (`{ name, image }`) และ queryKey เป็น `["company", "brand-info"]` (ไม่ผูก `companyId`) | ทำงานปกติ ดึงชื่อ/โลโก้บน Sidebar | ขยายเป็น `GET/PATCH /admin/company/me` + `POST /admin/company/me/logo` ผูก `companyId` ใน queryKey; สร้าง hook `useApplyCompanyBranding()` อัปเดต Sidebar, `document.title`, favicon และ theme จากข้อมูลบริษัทของบัญชี | **Critical** |
| **`public/` & `index.html` & `nginx.conf`** | **`public/privacy.html` ฝังชื่อ `BKS` ทั่วทั้งไฟล์**, `public/logo/bks-logo.png`, `public/favicon.png` (988KB ของ BKS), `index.html` โหลด `/favicon.png` และ `<title>Dashboard</title>` | คง static `/privacy` และ `/favicon.png` ของโดเมนเดิมได้ตามปกติ | **ห้ามใช้ไฟล์ของ BKS**; เปลี่ยน default favicon/title เป็นของแพลตฟอร์ม SaaS กลาง และสลับเป็นโลโก้/ชื่อบริษัทจาก `companyId` หลัง login; ทำหน้า `/privacy` และ `/terms` ของแพลตฟอร์ม SaaS กลาง (ไม่ hardcode BKS) | **Critical** |
| **`src/features/bill`** (`Bill.tsx`, `bill.service.ts`, `bill.mock.ts`) | ต่อ API จริง (`/admin/wallet/mine`, `/admin/bill/history`, `/packages`, `/calculate-credit`, `/top-up` แนบสลิป) แต่ยัง import `billingSummaryMock` + ปุ่มดาวน์โหลด PDF เป็น mock + **ล็อก Route ไว้เฉพาะ `dev`** | ซ่อนจากลูกค้า (`owner`/`admin`) เหมือนเดิม และปิด `useWallet()`/`useBillHistory()` ไม่ให้ยิง API | เปิด route `/bill` ให้ `["owner", "dev"]`; ถอด `billingSummaryMock`; เพิ่มส่วน **Subscription Plan / Current Tier / Quota Bars**, เชื่อม Payment Gateway อัตโนมัติ (PromptPay QR Webhook / Stripe / Omise) และดาวน์โหลดใบเสร็จ PDF จริง | **Critical** |
| **`src/features/adminList`** (`AdminList.tsx`, `AddAdminDialog.tsx`) | `GET /admin/all`, `POST /admin` สร้างบัญชีใหม่พร้อมตั้งรหัสผ่านให้; **Route `/admin-list` ใน `App.tsx` ยังไม่มี `<RoleRoute>`** และปุ่มเพิ่มแอดมินไม่ได้ซ่อนจาก role `admin` | คงการทำงานเดิม แต่ควรซ่อนปุ่ม "เพิ่มแอดมิน" สำหรับ `role === "admin"` | เพิ่ม **Seat Quota Bar** (เช่น ใช้ไป 3/5 คน ตามแพ็กเกจ) + ปุ่มอัปเกรด; เพิ่มระบบ **Invite by Email** (ส่งลิงก์เชิญแทนตั้งรหัสให้) + จัดการลบ/ปิดใช้งาน/แก้สิทธิ์พนักงานภายใน `companyId` ตัวเอง | **High** |
| **`src/features/setting/connection`** (`LineConnection`, `FacebookConnection`) | `/admin/line/channel` (1 LINE OA), `/admin/facebook/channel` (1 Facebook Page) แบบกรอก Token/Secret เอง | ทำงานปกติแบบ 1 LINE + 1 FB ต่อโดเมน | แสดง Webhook URL ที่แยก tenant ชัดเจน (Backend ออก URL ที่มี `channelId`/`tenantKey`); เพิ่ม **Facebook OAuth Login** เชื่อมเพจอัตโนมัติ; รองรับหลาย LINE OA / หลายเพจตามโควตาแพ็กเกจ | **High** |
| **`src/features/setting/clearSession`** (`ClearSession.tsx`, `clearSession.service.ts`) | `POST /admin/ai-chat/clear-all`, `GET/PUT /admin/chat-pipeline`; **ใน `App.tsx` ไม่มี `<RoleRoute roles={["owner", "dev"]} />`** (ซ่อนแค่ใน Sidebar) | เพิ่ม `<RoleRoute roles={["owner", "dev"]} />` กัน `admin` พิมพ์ URL ตรง | ฝั่ง Backend ต้องรับประกันว่า `clear-all` ล้างเฉพาะ `companyId` ของผู้เรียก; สวิตช์ `chat-pipeline` ต้องแยกชัดเจนว่าเป็น **per-company pause** (ให้ `owner` ใช้ได้) ไม่ใช่ global kill-switch ที่ปิดบอตทุกร้านพร้อมกัน | **High** |
| **`src/features/setting/aiSetting`** (`AiSetting.tsx`, `aiProvider.service.ts`) | `/admin/ai-settings`, `/admin/ai-providers/catalog`, `/admin/ai-providers/settings` (`systemPrompt` ส่งเฉพาะ `dev`) | ทำงานปกติ | ตรวจว่า `ai-settings` และ `ai-providers/settings` ผูกกับ `companyId` และจำกัดโมเดลที่เลือกได้ตามแพ็กเกจ (เช่น Starter ใช้รุ่นประหยัด, Pro ปลดล็อกรุ่นใหญ่) | **Medium** |
| **`src/features/setting/components/SettingsDialog.tsx`** | ป็อปอัปตั้งค่าใน `UserMenu` ปรับได้แค่ **ภาษา** กับ **ธีม** | ทำงานปกติ | แยกเป็น 2 ส่วน: (1) User Preferences (ภาษา/ธีม) และ (2) **Workspace Settings (`/setting/workspace`)** ให้ `owner` แก้ข้อมูลบริษัทตาม `companyId` | **High** |
| **`src/features/setting/overallSetting` & `selectMenu`** | ถูก comment ปิดใน `navigation.ts` แต่ **Route ยังเข้าได้ทาง URL ตรง** และ `SelectMenu.tsx` ใช้ `sidebarMenuOptionsMock` | ปิด route ที่ไม่ใช้ | **ลบหรือปิด route เหล่านี้ไม่ให้ลูกค้า SaaS เข้าถึงหน้า mock** | **Medium** |
| **`src/features/internalCustomerChat`** (`useAppChat.ts`, `useCustomerPreviewChat.ts`) | **`localStorage(GUEST_KEY)` เก็บ guest tokens** และ **`sessionStorage(SESSION_KEY)` เก็บ preview session** โดย **ไม่แยกตาม `companyId` และไม่ล้างตอน logout** | ทำงานปกติ (แนะนำล้างตอน logout ด้วย) | **CRITICAL LEAK:** ต้องผูก key ด้วย `companyId` (เช่น `app-chat-guests:${companyId}`) และล้างทั้ง `localStorage`/`sessionStorage` เมื่อ logout หรือสลับบริษัท | **High** |
| **`src/features/presence` & `src/lib/socket.ts`** | Shared Socket.IO `/admin`; `presence.client.ts` เก็บ `let disabled = false` และ `typingStates` ไว้ระดับ module + `usePresenceStore` **ไม่ถูกรีเซ็ตตอน logout** | ทำงานปกติ | เพิ่ม `presenceClient.reset()` + `usePresenceStore.getState().clear()` + `disconnectAdminSocket()` ใน `useLogout()` และ `clearAuth()`; ฝั่ง Backend ต้องผูก socket room กับ `companyId` จาก JWT เสมอ | **High** |
| **`src/features/notifications`** (`NotificationBell.tsx`, `useNotifications.ts`) | REST `/admin/notifications` + Socket `/admin`; ปุ่มเฟืองตั้งค่าแจ้งเตือนใน `NotificationBell` ยังไม่มี handler | ทำงานปกติ | ผูก queryKey ด้วย `companyId` (หรือล้างหมดใน `useLogout()`); เชื่อมปุ่มตั้งค่าแจ้งเตือนหรือซ่อนเมื่อยังไม่เปิดใช้ | **Medium** |
| **`src/features/home`** (`Home.tsx`, `OverviewCard.tsx`, `AccountOverviewCard.tsx`) | `OverviewCard`: การ์ดที่ 4 (`Active now`) **hardcode `0`**, และดึงเฉพาะ `line?.[0]`, `facebook?.[0]`; `AccountOverviewCard`: เรียก `useAdminUsage(isDev)` เฉพาะ `dev` | คงพฤติกรรมเดิม (ใส่ `?.` กันจอขาว) | เมื่อ `IS_SAAS=true`: เปิดให้ `owner` เห็นยอดเครดิตคงเหลือ/โควตาแพ็กเกจใน `AccountOverviewCard` (`enabled: isDev \|\| features.billing`), รวมยอดทุกเพจใน `line[]`/`facebook[]`, เพิ่ม **Onboarding Checklist Card** สำหรับร้านใหม่ที่ยังไม่ได้เชื่อม LINE/FB หรือเพิ่มความรู้, และซ่อน/ต่อ API จริงให้การ์ด `Active now` | **High** |
| **`src/features/LineChat`** (`LineChat.tsx`, `useLineChat.ts`, `inboxConversations.service.ts`) | Unified inbox `/admin/inbox/conversations` (LINE + FB), `drafts`/`sendStates` แยกตามห้อง, `BotMode` (`auto`/`admin`/`paused`/`done`), ครอปรูป, fallback avatars | ทำงานปกติ | พร้อมใช้งาน Multi-tenant (Backend กรองด้วย `companyId`); เสริม: แสดงชื่อเพจ/OA เมื่อรองรับ `multiChannel`, และตรวจไม่ให้ส่งข้อความได้เมื่อเครดิต/โควตาหมด (แสดงแบนเนอร์แจ้งเตือน) | **Low-Medium** |
| **`src/features/aiAnswer`** (`AiAnswer.tsx`, `knowledge.service.ts`, `microKnowledge.service.ts`) | CRUD Knowledge & Micro-Knowledge + Categories + Retrieval test | ทำงานปกติ | เพิ่มตัวนับโควตาเอกสาร/ความรู้ตามแพ็กเกจ (เช่น `45 / 100 รายการ`) เมื่อ `features.subscriptionQuota=true` | **Low** |
| **`src/features/unansweredQuestions`** | รายการคำถามที่บอตตอบไม่ได้ + เพิ่มเข้าคลังความรู้ + ลบ | ทำงานปกติ | พร้อมใช้ใน SaaS (Backend กรอง `companyId`) | **Low** |
| **`src/features/chatbot`** (`Chatbot.tsx`, `adminChat.service.ts`, `chatSidebar.mock.ts`) | AI Chat สำหรับแอดมิน (`/admin/ai-chat/*`); มี `chatSidebar.mock.ts` | ทำงานปกติ | พร้อมใช้ใน SaaS; แสดงเครดิตคงเหลือของแอดมิน/บริษัท และบล็อกเมื่อเครดิตหมด | **Low** |
| **`src/features/user`** (`User.tsx`, `user.service.ts`) | `/users`, `/users/counts`, `/users/line` | ทำงานปกติ | พร้อมใช้ใน SaaS (ตรวจว่า Backend กรอง `companyId` ที่ `/users*`) | **Low** |
| **`src/features/richMenu`** | CRUD Rich Menu + Validate + Link + Rich Menu Replies | ทำงานปกติ | พร้อมใช้ใน SaaS; กรณี `multiChannel` ต้องเลือกได้ว่าจะผูกกับ LINE OA ตัวไหน | **Low-Medium** |
| **`src/features/usage`** (`Usage.tsx`, `UsageGraph.tsx`, `analytics.service.ts`) | `UsageGraph.tsx` เปิดให้ทุก role; `Usage.tsx` ล็อกเฉพาะ `dev` และมี **`tokenChannel.mock.ts`** + `analytics.mock.ts` fallback | คงเดิม | เมื่อ `IS_SAAS=true`: เปิดหน้าสรุปการใช้เครดิตจริง (ตัดส่วน mock ออก) ให้ `owner` ดูต้นทุนของบริษัทตัวเองได้; ปิดการ fallback ไป mock data บน Production SaaS | **Medium** |
| **`src/features/report/analytics`** (`ChatAnalyticsPage`, `DecisionLogReportCard`) | ล็อกเฉพาะ `dev`; มี `chatAnalytics.mock.ts` fallback | คงเดิม (เฉพาะ `dev`) | แยกชัดเจน: `DecisionLogReportCard` เฉพาะ Platform `dev`; ส่วนกราฟสรุปคุณภาพแชท (ไม่รวม debug prompt ภายใน) สามารถเปิดเป็นฟีเจอร์แพ็กเกจ Pro ให้ `owner` ได้ | **Low-Medium** |
| **`src/features/account`** (`AccountSettingsDialog`, `ProfilePanel`, `SecurityPanel`) | ยิง API จริงทุก role แล้ว (ถอด mock ออกแล้ว); **ปุ่มเมนู "การแจ้งเตือน" ใน Dialog ยังขึ้น toast "ยังไม่เปิดใช้งาน"** | ทำงานปกติ | ซ่อนปุ่มเมนู "การแจ้งเตือน" จนกว่าจะทำจริง; ฝั่ง Backend เพิ่ม `currentPassword` verification ใน `PATCH /admin/:id` | **Low** |
| **`src/features/product` & `src/features/order`** | **100% Mock Data** (`product.mock.ts`, `22/66 mock-up address my, bangkok 13432`); `/order` ยังเปิด route ไว้ใน `App.tsx` | ซ่อนตามเดิม | ปิด route `/order*` และ `/product*` เมื่อ `IS_SAAS=true` จนกว่าจะต่อ API จริง | **Medium** |
| **`src/components/AdminToolChat.tsx` & `NavbarActions.tsx`** | ปุ่ม **Ask** บน Navbar และหน้าต่างแชทลอยที่ **ตอบกลับเป็น Mock Text 100%** | คงเดิม | ซ่อนปุ่ม Ask และไม่ mount `<AdminToolChat />` เมื่อ `!features.adminToolChat` (คือซ่อนอัตโนมัติใน `IS_SAAS=true` จนกว่าจะเชื่อม API จริง) | **Medium** |

---

## 3. แผนอุดจุดรั่วไหลข้าม Tenant ("ไม่แสดงข้อมูลหรือ UI ของเจ้าอื่น")

เพื่อให้ `IS_SAAS=true` ปลอดภัย 100% แม้มีคนสลับบัญชีต่างบริษัทบนเครื่องเดียวกัน ต้องทำ 5 มาตรการนี้พร้อมกัน:

### 3.1 เพิ่ม `companyId` เข้าสู่ `AuthUser` และ Auth Store
* **ไฟล์:** `src/features/auth/types/auth.type.ts`, `src/features/auth/store/auth.store.ts`
* **การปรับแก้:**
  ```ts
  export type Admin = {
    id: string;
    companyId: string; // <-- เพิ่มฟิลด์นี้จาก Backend LoginResponse
    username: string;
    firstname: string;
    lastname: string;
    email: string;
    phone: string;
    image: string | null;
    role: AdminRole;
    createdAt: string;
    updatedAt: string;
  };

  export type AuthUser = {
    id: string;
    companyId: string; // <-- เก็บใน auth.store
    // ...เดิม
  };
  ```
* **ป้องกันข้อมูลค้างจาก session เก่า:** ใน `ProtectedRoute.tsx` หาก `isSaas && token && !user?.companyId` ให้บังคับเรียก `GET /admin/me` เพื่อ hydrate `companyId` (หรือ `clearAuth()` ให้ login ใหม่)

### 3.2 สร้างฟังก์ชันกลาง `resetClientSession()` เรียกทั้งตอน Logout และตอนโดน 401
* **ไฟล์ใหม่:** `src/features/auth/lib/resetClientSession.ts`
* **เรียกใช้ใน:** `useLogout()` (`src/features/auth/hooks/useAuth.ts`), `useLogin()` (ก่อน setAuth ใหม่), และ Axios 401 interceptor (`src/api/api.ts`)
* **สิ่งที่ต้องล้างทุกครั้ง:**
  1. `useAuthStore.getState().clearAuth()`
  2. `queryClient.clear()` (ล้าง React Query cache ทั้งหมด)
  3. `disconnectAdminSocket()` (`src/lib/socket.ts`)
  4. `presenceClient.reset()` (รีเซ็ต `disabled = false` และเคลียร์ `typingStates` Map ใน `src/features/presence/services/presence.client.ts`) + `usePresenceStore.getState().clear()`
  5. `useAdminToolChatStore.getState().reset()` & `useReturnPathStore.getState().setPath("/")`
  6. ล้าง browser storage ที่ผูกกับ tenant:
     - `sessionStorage.removeItem("customer-preview-session")` (`useCustomerPreviewChat.ts`)
     - ล้าง guest tokens ของบริษัทเดิม (หรือเก็บแยกเป็น `internal-customer-chat-guests:${companyId}`)
     - `clearOwnerRegisterDraft()`
  7. รีเซ็ต dynamic branding (คืน `document.title`, `<link rel="icon">`, และ CSS `--primary` กลับเป็นค่าเริ่มต้นของแพลตฟอร์ม SaaS)

### 3.3 ผูก `companyId` ใน React Query Keys และ Browser Storage
* **Query Key Isolation:** สำหรับข้อมูลระดับบริษัท/ตัวตน เช่น `companyKeys.me(companyId)`, `billKeys.wallet(companyId)`, `companyKeys.quotas(companyId)` ให้ใส่ `companyId` เป็นส่วนหนึ่งของ `queryKey` เสมอ เพื่อให้สลับบัญชีหรือสลับ Workspace ไม่มีทางดึง cache ข้ามบริษัทมาแสดงแม้เสี้ยววินาที
* **Storage Key Isolation:** เปลี่ยน `GUEST_KEY` ใน `src/features/internalCustomerChat/hooks/useAppChat.ts` และ `SESSION_KEY` ใน `useCustomerPreviewChat.ts` ให้ต่อท้ายด้วย `:${companyId}`

### 3.4 แยก Static Branding ของลูกค้าเดิม (`BKS`) ออกจาก SaaS
* **ปัญหาที่พบจริง:**
  - `public/privacy.html` มีคำว่า `BKS` และข้อความเฉพาะร้าน BKS
  - `public/logo/bks-logo.png` และ `public/favicon.png` (988KB) เป็นโลโก้ของ BKS
  - `src/i18n/locales/{th,en}/account.json` มี `keela.ai/u/{{username}}`
* **วิธีแก้ให้ของเดิม (`IS_SAAS=false`) ยังทำงานปกติ และ `IS_SAAS=true` ไม่มีคราบของเจ้าอื่น:**
  1. เก็บไฟล์ของ SaaS กลางแยกไว้ เช่น `public/saas/favicon.png`, `public/saas/privacy.html`, `public/saas/terms.html`
  2. ใน `nginx.conf` หรือ Docker entrypoint:
     - เมื่อ `IS_SAAS=false`: `/privacy` เสิร์ฟ `privacy.html` ของโดเมนเดิม, `/favicon.png` เป็นของโดเมนเดิม
     - เมื่อ `IS_SAAS=true`: `/privacy` เสิร์ฟ `saas/privacy.html`, `/terms` เสิร์ฟ `saas/terms.html`, และ `<head>` โหลด neutral SaaS favicon/title จนกว่าจะ login แล้วดึงจาก `companyId`
  3. ป้องกันการ fallback ไปภาพ/ชื่อของร้านใดร้านหนึ่ง — ถ้าบริษัทใหม่ยังไม่ได้อัปโหลดโลโก้ ให้แสดง **Initials Avatar จากชื่อบริษัทของ `companyId` นั้น** หรือโลโก้กลางของแพลตฟอร์ม SaaS เท่านั้น

### 3.5 ล้าง/ซ่อน Mock UI ทั้งหมดในโหมด SaaS
เมื่อ `IS_SAAS=true`:
* ปิด `<AdminToolChat />` และปุ่ม `Ask` บน Navbar (`!features.adminToolChat`)
* ปิด Route `/order*`, `/product*`, `/setting/admin/over-all`, `/setting/admin/select-menu`
* ปิดการ fallback ไป mock ใน `analytics.service.ts` และ `chatAnalytics.service.ts` (ถ้า API error ให้แสดง Error/Empty state จริง ไม่ใช่ข้อมูลปลอม)
* เอาปุ่ม "การแจ้งเตือน" ที่ยังไม่เปิดใช้งานใน `AccountSettingsDialog.tsx` ออก
* ถอด `billingSummaryMock` ออกจาก `Bill.tsx`

---

## 4. ระบบ Setting UI Data จาก Account `companyId`

เพื่อให้ทุกหน้า UI ของผู้ใช้แต่ละรายสะท้อนตัวตนและการตั้งค่าของบริษัทตัวเอง (`account.companyId`) 100%:

### 4.1 โครงสร้างข้อมูลบริษัท (`src/features/company/type.ts`)
ขยายจาก `{ name, image }` เดิมเป็น:

```ts
export type CompanyPlanTier = "free" | "starter" | "pro" | "business" | "enterprise";

export type CompanyQuota = {
  maxAdmins: number;
  usedAdmins: number;
  maxChannels: number;
  usedChannels: number;
  maxKnowledgeItems: number;
  usedKnowledgeItems: number;
  monthlyMessageLimit: number | null;
  monthlyMessagesUsed: number;
};

export type CompanyProfile = {
  id: string;
  name: string;
  image: string | null;
  businessType: string | null;
  /** ตั้งค่าหน้าตา UI เฉพาะของบริษัท (Optional) */
  uiSettings?: {
    primaryColor?: string | null;
    defaultLanguage?: "th" | "en";
    timezone?: string;
    sidebarSubtitle?: string | null;
  };
  /** ข้อมูลสำหรับออกใบกำกับภาษี (ใช้ใน IS_SAAS=true) */
  taxProfile?: {
    legalName?: string | null;
    taxId?: string | null;
    branch?: string | null;
    address?: string | null;
    billingEmail?: string | null;
  };
  /** แพ็กเกจและสิทธิ์ของบริษัทนี้ */
  subscription?: {
    plan: CompanyPlanTier;
    status: "trialing" | "active" | "past_due" | "canceled";
    trialEndsAt: string | null;
    currentPeriodEnd: string | null;
    quotas: CompanyQuota;
  };
};
```

### 4.2 API และ Hooks (`src/features/company/`)
* `GET /admin/company/me` (หรือขยาย `/admin/company/brand-info` ให้ backward-compatible โดยคืน `name`, `image` เหมือนเดิม + เพิ่มฟิลด์ใหม่)
  - **Backend ต้องอ่าน `companyId` จาก JWT ของบัญชีที่ล็อกอินเท่านั้น** ห้ามรับ `companyId` จาก query/body ของผู้ใช้ทั่วไป
* `PATCH /admin/company/me` (เฉพาะ `owner` / `dev`) — แก้ `name`, `businessType`, `uiSettings`, `taxProfile`
* `POST /admin/company/me/logo` (เฉพาะ `owner` / `dev`) — อัปโหลดโลโก้บริษัท (validate `png`/`jpeg`/`webp`, ไม่รับ `svg` กัน XSS)
* **Hook `useCompanyProfile()`:**
  - `queryKey: ["company", companyId, "profile"]`
  - `enabled: Boolean(token && companyId)`
  - เมื่อ `IS_SAAS=false` และ Backend เก่ายังไม่มี `/admin/company/me` ให้ fallback เรียก `/admin/company/brand-info` ได้อย่างไร้รอยต่อ

### 4.3 Hook `useApplyCompanyBranding()` (เรียกใน `src/layout.tsx`)
ทำงานอัตโนมัติทันทีที่โหลดข้อมูลบริษัทของ `account.companyId` สำเร็จ:
1. **Sidebar Logo & Name (`Sidebar.tsx`):** ใช้ `company.image` และ `company.name` (ถ้าไม่มีรูปแสดงตัวอักษรย่อของชื่อบริษัทนั้น)
2. **Browser Tab Title (`document.title`):**
   - `IS_SAAS=true`: ตั้งเป็น `${company.name} · Dashboard` (คืนค่าเป็นชื่อแพลตฟอร์ม SaaS เมื่อ logout)
   - `IS_SAAS=false`: คงค่าเดิมของโดเมน
3. **Dynamic Favicon (`<link rel="icon">`):**
   - `IS_SAAS=true`: อัปเดต `href` เป็น `resolveImageUrl(company.image)` หากบริษัทมีโลโก้ มิฉะนั้นใช้ favicon กลางของแพลตฟอร์ม SaaS
4. **Company Theme Accent (`--primary` / `--button-primary` / `--icons`):**
   - หาก `company.uiSettings?.primaryColor` ถูกตั้งไว้ (ผ่านการ validate hex color `#RRGGBB` เท่านั้น กัน CSS injection!) ให้ตั้ง CSS variable บน `document.documentElement.style` และลบออกเมื่อ logout
5. **Default Language:** หากผู้ใช้ยังไม่เคยเลือกภาษาเองใน `localStorage` ให้ใช้ `company.uiSettings.defaultLanguage`

---

## 5. แผนเจาะลึกทีละหน้า (หน้าไหนบ้าง เขียนยังไง ปรับเปลี่ยนยังไงบ้าง)

### 5.1 หน้าที่ต้อง "สร้างใหม่" (เฉพาะ `IS_SAAS=true`)

| เส้นทาง (Route) | ไฟล์ที่จะสร้าง | หน้าที่ & รายละเอียดการเขียน |
| :--- | :--- | :--- |
| `/setting/workspace` | `src/features/setting/workspace/WorkspaceSettings.tsx` | **หน้าตั้งค่าบริษัทตาม `companyId` (เฉพาะ `owner`/`dev`):** แท็บ 1 ข้อมูลบริษัท + อัปโหลดโลโก้ + ประเภทธุรกิจ; แท็บ 2 ตั้งค่า UI (สีแบรนด์หลัก, ภาษาเริ่มต้น, Timezone, คำบรรยายใต้โลโก้) พร้อม Live Preview; แท็บ 3 ข้อมูลออกใบกำกับภาษี (ชื่อนิติบุคคล, เลขผู้เสียภาษี 13 หลัก, สาขา, ที่อยู่, อีเมลรับใบเสร็จ) |
| `/verify-email` | `src/features/auth/VerifyEmail.tsx` | รับ `?token=...` จากลิงก์อีเมลหลังสมัคร `/owner-register` ยิง `POST /admin/auth/verify-email` แสดงสถานะสำเร็จ/หมดอายุ + ปุ่มส่งลิงก์ยืนยันใหม่ |
| `/invite/:token` | `src/features/auth/AcceptInvite.tsx` | สำหรับพนักงานที่ได้รับลิงก์เชิญจาก `owner` ใน `/admin-list`: ดึงชื่อบริษัทและอีเมลจาก `GET /admin/invites/:token` ให้พนักงานกรอกชื่อ-นามสกุลและตั้งรหัสผ่านเอง (`POST /admin/invites/:token/accept`) |
| `/pricing` (หรือ section ใน `/bill`) | `src/features/bill/components/PlanCatalogSection.tsx` | ตารางเปรียบเทียบแพ็กเกจ (Free/Trial, Starter, Pro, Business) แสดงโควตา Seats / Channels / Messages / Credits พร้อมปุ่มอัปเกรด/เปลี่ยนแผน |
| `/superadmin/*` (Phase 5) | `src/features/superadmin/*` | คอนโซลแยกสำหรับผู้ให้บริการ SaaS (`role === "dev"` เท่านั้น): รายชื่อบริษัททั้งหมด, อนุมัติสลิปเติมเงิน, ดูการใช้งานรวม, ปรับโควตา/ขยาย Trial, ระงับบัญชีค้างชำระ |

### 5.2 หน้าเดิมที่ต้อง "ปรับเปลี่ยน" (รายไฟล์)

#### 1) Routing & Navigation (`src/App.tsx`, `src/config/navigation.ts`, `src/components/Sidebar.tsx`, `src/components/navbar/CommandPalette.tsx`)
* **`src/App.tsx`:**
  - ครอบ `/owner-register` ด้วย `<FeatureRoute feature="selfRegister" redirectTo="/login" />`
  - ครอบ `/reset-password` ด้วย `<FeatureRoute feature="publicPasswordReset" redirectTo="/login" />` (หรือเปิดทั้ง 2 โหมดหาก Backend มี API แล้ว)
  - ครอบ `/bill` ด้วย `<RoleRoute roles={features.billing ? ["owner", "dev"] : ["dev"]} />`
  - ครอบ `/setting/workspace` ด้วย `<FeatureRoute feature="workspaceSettings" />` + `<RoleRoute roles={["owner", "dev"]} />`
  - ครอบ `/setting/clear-session` ด้วย `<RoleRoute roles={["owner", "dev"]} />` (แก้ช่องโหว่เดิมที่ `admin` เข้า URL ตรงได้)
  - ครอบ `/order*`, `/setting/admin/over-all`, `/setting/admin/select-menu` ด้วย `<RoleRoute roles={["dev"]} />` และปิดเมื่อ `IS_SAAS=true`
* **`src/config/navigation.ts`:**
  - เพิ่มฟิลด์ `feature?: keyof AppFeatures` และ `saasRoles?: AdminRole[]` ใน `NavItem`
  - ปรับฟังก์ชัน filter เมนูกลาง `getVisibleNavGroups(role, features)` ให้ทั้ง `Sidebar.tsx` และ `CommandPalette.tsx` ใช้ logic เดียวกัน:
    - เมนู `/bill`: `IS_SAAS=false` -> `["dev"]`, `IS_SAAS=true` -> `["owner", "dev"]`
    - เพิ่มเมนู `item.settingWorkspace` (`/setting/workspace`, `roles: ["owner", "dev"]`, `feature: "workspaceSettings"`)

#### 2) หน้า Login & Reset Password (`src/features/auth/Login.tsx`, `src/features/auth/ResetPassword.tsx`, `src/features/auth/components/LoginBrandPanel.tsx`)
* **`Login.tsx`:**
  - เมื่อ `features.selfRegister === true`: เปลี่ยนลิงก์ `href="#"` ด้านล่างเป็น `<Link to="/owner-register">สมัครใช้งานฟรี</Link>`
  - เปลี่ยนลิงก์ `Terms` และ `Privacy` จาก `href="#"` เป็นลิงก์จริง (`/terms`, `/privacy` หรือ URL จาก `platformBrand`)
  - เชื่อม `resetPassword()` กับ API จริง `POST /admin/auth/forgot-password` (ลบ `setTimeout` mock ออก) และซ่อนปุ่มลืมรหัสผ่านถ้า `!features.publicPasswordReset`
  - เพิ่ม widget CAPTCHA (เช่น Cloudflare Turnstile) เมื่อ `features.isSaas === true`
* **`ResetPassword.tsx`:**
  - เขียนฟอร์มตั้งรหัสผ่านใหม่จริง รับ `?token=` จาก URL ใช้ตัวตรวจรหัสผ่านชุดเดียวกับ `src/features/account/utils/password.ts` ยิง `POST /admin/auth/reset-password` แล้ว redirect ไป `/login`
* **`LoginBrandPanel.tsx`:**
  - รับชื่อแบรนด์/คำโปรยจาก `platformBrand` (เมื่อ `IS_SAAS=false` แสดงแบรนด์โดเมนเดิม, เมื่อ `IS_SAAS=true` แสดงแบรนด์ SaaS กลาง)

#### 3) หน้าสมัครสมาชิก (`src/features/auth/register/OwnerRegister.tsx`)
* หลังสมัคร Step 3 สำเร็จ:
  - ถ้า Backend เปิด `requireEmailVerification` -> พาไปหน้าแจ้งให้ยืนยันอีเมล (`/verify-email?sent=1`)
  - ถ้าล็อกอินเข้าทันที -> redirect ไปหน้า `/` พร้อมเปิด **Onboarding Checklist**
  - ล้าง `ownerRegister.draft` ออกจาก `localStorage` ทันที
  - เพิ่ม checkbox ยอมรับ Terms of Service & Privacy Policy ก่อนกดยืนยันสมัคร (จำเป็นสำหรับ PDPA / SaaS)

#### 4) หน้าแรก (`src/features/Home.tsx`, `OverviewCard.tsx`, `AccountOverviewCard.tsx`)
* **`Home.tsx`:**
  - เมื่อ `IS_SAAS=true` เพิ่ม Banner 2 ตัวบนสุดแบบมีเงื่อนไข:
    1. `<SubscriptionBanner />` — แสดงเฉพาะเมื่อใกล้หมด Trial (≤ 3 วัน), เครดิตใกล้หมด, หรือสถานะ `past_due` พร้อมปุ่มไป `/bill`
    2. `<OnboardingChecklistCard />` — แสดงเฉพาะร้านใหม่ที่ยังเชื่อม Channel ไม่ครบหรือยังไม่มีข้อมูลความรู้ (กดซ่อนได้)
* **`AccountOverviewCard.tsx`:**
  - เปลี่ยน `useAdminUsage(isDev)` เป็น `useAdminUsage(isDev || (features.billing && user?.role === "owner"))` เพื่อให้เจ้าของร้านใน SaaS เห็นยอดเครดิตคงเหลือของบริษัทตัวเอง (และไม่ยิง API เมื่อ `IS_SAAS=false` สำหรับลูกค้า)
* **`OverviewCard.tsx`:**
  - ใส่ optional chaining (`?.`) และ fallback ฟิลด์เดิมให้ครบทุกจุด + รวมยอดทุกเพจใน `line[]` และ `facebook[]` (รองรับ `multiChannel`)
  - การ์ดที่ 4 (`Active now`): ซ่อนหรือเปลี่ยนเป็น metric จริง (เช่น "รอแอดมินตอบตอนนี้" จาก `inboxCounts.allChannels.status.waitingAdmin`) แทนการ hardcode `0`

#### 5) หน้าการเงิน & แพ็กเกจ (`src/features/bill/Bill.tsx`)
* ถอด `billingSummaryMock` ออกจาก `Bill.tsx` เปลี่ยนมาอ่านจาก `wallet` และ `company.subscription` จริง
* เพิ่มการ์ด **แผนปัจจุบัน & โควตาการใช้งาน** (Seats, Channels, Knowledge, Messages)
* เพิ่มตัวเลือกชำระเงินใน `TopUpCreditsDialog`:
  - แท็บ 1: **PromptPay QR อัตโนมัติ / บัตรเครดิต** (Payment Gateway Webhook เติมเครดิตทันที)
  - แท็บ 2: **โอนเงินแนบสลิป** (ของเดิมเก็บไว้เป็นทางเลือก)
* เปลี่ยนปุ่มดาวน์โหลดใบเสร็จจาก toast mock เป็นเรียก `GET /admin/bill/invoices/:id/pdf` (blob download) โดยดึงข้อมูลผู้ซื้อจาก `company.taxProfile`

#### 6) หน้าจัดการทีม (`src/features/adminList/AdminList.tsx`, `AddAdminDialog.tsx`)
* ซ่อนปุ่ม "เพิ่มแอดมิน" เมื่อ `user?.role === "admin"` (แก้ทั้ง 2 โหมด)
* เมื่อ `features.subscriptionQuota`: แสดง `ใช้ไป X / Y บัญชี` และ disable ปุ่มเพิ่มพร้อมปุ่มอัปเกรดเมื่อเต็มโควตา
* เมื่อ `features.teamInvite`: เพิ่มโหมด **ส่งคำเชิญทางอีเมล (`POST /admin/invites`)** + ตารางคำเชิญที่รอตอบรับ (Resend / Revoke)

#### 7) หน้าเชื่อมต่อช่องทาง (`src/features/setting/connection/`)
* เมื่อ `features.multiChannel`:
  - แสดงรายการช่องทางที่เชื่อมแล้วแบบ List (เพิ่ม/ลบได้หลาย LINE OA และหลาย Facebook Page) พร้อมตัวนับโควตา (`1 / 3 ช่องทาง`)
  - เพิ่มปุ่ม **Connect with Facebook (OAuth)** สำหรับเลือกเพจโดยไม่ต้องก๊อป Access Token เอง (ยังคงโหมด Manual Token ไว้สำหรับ `IS_SAAS=false` หรือ Advanced mode)

#### 8) เมนูผู้ใช้ (`src/components/navbar/UserMenu.tsx`) & Navbar (`src/components/navbar/NavbarActions.tsx`)
* **`UserMenu.tsx`:**
  - เมื่อ `features.workspaceSettings && (role === "owner" || role === "dev")`: ให้เมนู "ตั้งค่า Workspace" พาไปหน้า `/setting/workspace` (หรือเปิด SettingsDialog ที่มีแท็บ Workspace + Appearance)
  - เมื่อ `features.billing && (role === "owner" || role === "dev")`: เพิ่มเมนูลัดไปหน้า `/bill` (แพ็กเกจและเครดิต)
* **`NavbarActions.tsx` & `src/layout.tsx`:**
  - ซ่อนปุ่ม `Ask` และไม่ mount `<AdminToolChat />` เมื่อ `!features.adminToolChat`

---

## 6. สิ่งที่ฝั่ง Backend ต้องทำคู่กัน (API & Security Contract)

Frontend ไม่สามารถรับประกันความปลอดภัยของ Multi-tenant ได้ด้วยตัวเอง ฝั่ง Backend ต้องมีครบทุกข้อนี้:

1. **Public System Config & License Guard:**
   - `GET /api/system/config` คืน `{ mode, isSaas, platformBrand, features }` จาก env/license ฝั่ง server
   - Guard ปิด route สาธารณะเมื่อ `IS_SAAS=false`: `POST /admin/auth/owner`, `POST /admin/auth/audit-owner`, `POST /admin/auth/forgot-password` (ถ้าปิด)
2. **JWT & Strict Tenant Scoping (`companyId`):**
   - คืน `companyId` ใน `LoginResponse.admin` และฝังใน JWT payload
   - **ทุก Repository/Query** (Inbox, Messages, Users, Knowledge, Micro-Knowledge, Rich Menu, Unanswered Questions, Analytics, Notifications, AI Chat, Uploads/R2 Key Prefix) ต้องมี `WHERE companyId = req.user.companyId` เสมอ
   - WebSocket `/admin` (`socket.io`): join room แบบ `company:${companyId}` เท่านั้น ห้าม broadcast ข้ามบริษัท
3. **Company Profile & Branding APIs:**
   - `GET /admin/company/me` (ทุก role ในบริษัทอ่านชื่อ/โลโก้/uiSettings ของบริษัทตัวเองได้)
   - `PATCH /admin/company/me` และ `POST /admin/company/me/logo` (เฉพาะ `owner` / `dev` ของบริษัทนั้น)
4. **Auth & Security Hardening:**
   - `PATCH /admin/:id`: บังคับ `req.params.id === req.user.id` สำหรับ `admin`, strip ฟิลด์ `role`/`companyId`/`aiBudgetLimitCredit`, และรับ `currentPassword` ตรวจ `bcrypt.compare` เมื่อเปลี่ยนรหัสผ่าน
   - เพิ่ม API: `POST /admin/auth/verify-email`, `POST /admin/auth/forgot-password`, `POST /admin/auth/reset-password`, `POST/DELETE /admin/invites`
   - Rate-limit + ตรวจ Turnstile token ที่ `/login` และ `/owner-register` เมื่อ `IS_SAAS=true`
5. **Plan Quota & AI Cost Guardrails:**
   - Enforce โควตาใน Backend ก่อน `POST /admin`, `PUT /admin/*/channel`, `POST /knowledge`, และก่อนรัน AI reply (คืน error code มาตรฐานเช่น `QUOTA_EXCEEDED` / `INSUFFICIENT_CREDITS` / `SUBSCRIPTION_EXPIRED` เพื่อให้ Frontend แสดง Upgrade Prompt ได้ถูกต้อง)
   - `PUT /admin/chat-pipeline` และ `POST /admin/ai-chat/clear-all` ต้องมีผลเฉพาะ `companyId` นั้นเท่านั้น

---

## 7. ลำดับการพัฒนาเป็นเฟส (Implementation Roadmap)

### Phase 0 — Foundation & Zero-Leak Safety (ทำก่อนเพื่อน ไม่มีผลกระทบต่อของเดิม)
- [ ] เพิ่ม `companyId` ใน `AuthUser` / `auth.store.ts`
- [ ] สร้าง `src/config/features.ts`, `useAppFeatures()`, `<FeatureRoute />`, รองรับ `VITE_IS_SAAS` + `window.__APP_CONFIG__` + `GET /api/system/config`
- [ ] สร้าง `resetClientSession()` ล้าง React Query, Socket, Presence, Stores และ `companyId`-scoped Storage ตอน Logout / 401
- [ ] ปิดช่องโหว่ Route เดิม (`/setting/clear-session`, `/order*`, `/setting/admin/over-all`, `/setting/admin/select-menu`) และซ่อน mock `AdminToolChat` เมื่อ `IS_SAAS=true`
- [ ] ปิด `/owner-register` อัตโนมัติเมื่อ `IS_SAAS=false`

### Phase 1 — Dynamic Branding & Company Settings from `companyId`
- [ ] ขยาย `src/features/company/` (`useCompanyProfile(companyId)`, `useUpdateCompanyProfile`, `useUploadCompanyLogo`)
- [ ] สร้าง `useApplyCompanyBranding()` ใน `layout.tsx` (Sidebar, `document.title`, favicon, `--primary` ที่ validate แล้ว)
- [ ] แยก `public/saas/privacy.html`, `terms.html`, `favicon.png` ออกจากไฟล์ของ BKS ใน `Dockerfile` / `nginx.conf`
- [ ] สร้างหน้า `/setting/workspace` สำหรับ `owner` แก้ไขข้อมูลบริษัท, โลโก้, UI Settings และข้อมูลออกใบกำกับภาษี

### Phase 2 — SaaS Auth, Onboarding & Team Invites
- [ ] เชื่อมปุ่มสมัคร (`/owner-register`), Terms/Privacy และ `POST /admin/auth/forgot-password` ใน `Login.tsx` + Turnstile CAPTCHA
- [ ] ทำหน้า `ResetPassword.tsx`, `VerifyEmail.tsx`, และ `AcceptInvite.tsx`
- [ ] เพิ่ม Onboarding Checklist บนหน้า `Home.tsx` สำหรับบริษัทที่เพิ่งสมัครใหม่
- [ ] เพิ่มระบบ Invite พนักงานทางอีเมลใน `AdminList.tsx`

### Phase 3 — Subscription, Quotas & Self-Serve Billing
- [ ] เปิด `/bill` ให้ `owner` เมื่อ `features.billing = true` และถอด `billingSummaryMock`
- [ ] เพิ่มหน้า/ส่วนเลือกแพ็กเกจ (`PlanCatalogSection`) + แถบโควตา (`QuotaBanner`) + หน้าต่างแจ้งอัปเกรดเมื่อ Backend ตอบ `QUOTA_EXCEEDED`
- [ ] เชื่อม Payment Gateway อัตโนมัติ (PromptPay QR Webhook / Stripe / Omise) และดาวน์โหลดใบกำกับภาษี PDF จริง
- [ ] เปิดแสดงยอดเครดิตใน `AccountOverviewCard` ให้ `owner` เมื่อ `features.billing = true`

### Phase 4 — Multi-Channel & OAuth
- [ ] เพิ่ม Facebook OAuth Login ใน `FacebookConnection.tsx`
- [ ] ขยาย `Connection`, `OverviewCard`, `LineChat` และ `RichMenu` ให้รองรับหลาย LINE OA / หลาย Facebook Page ต่อ 1 `companyId`

### Phase 5 — Platform Superadmin Console
- [ ] สร้างโมดูล `/superadmin/*` แยกขาดจากหน้าของ Tenant สำหรับ `dev` ดูรายชื่อบริษัท, อนุมัติสลิป, จัดการแพ็กเกจ/โควตา และดู Decision Log / Usage รวมทั้งระบบ

---

## 8. QA & Verification Matrix (ต้องเทสครบทั้ง 2 โหมดก่อนปล่อย)

| กรณีทดสอบ | ผลที่คาดหวังเมื่อ `IS_SAAS=false` | ผลที่คาดหวังเมื่อ `IS_SAAS=true` |
| :--- | :--- | :--- |
| เข้า `/owner-register` ตรงผ่าน URL | Redirect กลับ `/login` (และ Backend ตอบ `403`/`404`) | เปิดหน้าสมัคร 3 ขั้นตอนได้ปกติ + มี CAPTCHA และช่องยอมรับ Terms |
| เข้า `/login` | ไม่แสดงปุ่มสมัครสาธารณะ, แสดงแบรนด์/Privacy ของโดเมนเดิม | แสดงปุ่มสมัคร, ลืมรหัสผ่านจริง, และ Terms/Privacy ของแพลตฟอร์ม SaaS |
| Login บัญชี บริษัท A -> Logout -> Login บริษัท B บนเบราว์เซอร์เดียวกัน | ทำงานปกติ ไม่มีข้อมูลค้าง | **ห้ามเห็น** โลโก้ ชื่อบริษัท แชท แจ้งเตือน guest test chat หรือ presence ของบริษัท A แม้เสี้ยววินาที; title/favicon เปลี่ยนเป็นของบริษัท B ทันที |
| Login เป็น `owner` | ไม่เห็นเมนู `/bill` และไม่ยิง `GET /admin/wallet/mine` | เห็นเมนู `/bill` และ `/setting/workspace`, แก้ชื่อ/โลโก้/สีบริษัทแล้วอัปเดตทั้งแอปทันที |
| Login เป็น `admin` | เข้า `/setting/clear-session` หรือ `/setting/workspace` ไม่ได้ (Redirect `/`) | เข้า `/bill`, `/setting/workspace`, `/setting/clear-session` ไม่ได้; ไม่เห็นปุ่มเพิ่มแอดมิน |
| ตรวจหน้าเว็บทุกหน้าเมื่อ `IS_SAAS=true` | — | **ไม่มี** คำว่า `BKS`, ไม่มี `bks-logo.png`, ไม่มีข้อความ `mock`, และไม่มี `AdminToolChat` ปลอมโผล่ใน DOM/Network |
| เปลี่ยนข้อมูลบริษัทใน `/setting/workspace` | — | บันทึกผ่าน `PATCH /admin/company/me` (ใช้ `companyId` จาก JWT), โลโก้/ชื่อ/สีอัปเดตทันทีโดยไม่กระทบบริษัทอื่น |
