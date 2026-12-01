import { api } from "@/api/api";

export type AiProviderSetting = {
  scope: string;
  provider: string;
  model: string;
  updatedAt: string;
};

export type AiProviderCatalogItem = {
  provider: string;
  label: string;
  available: boolean;
  models: string[];
};

export type UpdateAdminAiProviderSettingInput = {
  scope: "ADMIN";
  provider: string;
  model: string;
};

export type LineBotInfo = {
  userId: string;
  basicId: string;
  premiumId?: string;
  displayName: string;
  pictureUrl?: string;
  chatMode: "chat" | "bot";
  markAsReadMode: "auto" | "manual";
  aiProviderSettings?: AiProviderSetting[];
};

export type ChannelMessageCounts = {
  total: number;
  received: number;
  /** เฉพาะข้อความที่แอดมินเป็นคนส่ง */
  sent: number;
  /** ข้อความที่บอตตอบเอง ไม่นับใน sent */
  automated: { ai: number; system: number };
};

/** นับตามเวลาไทย: month = YYYY-MM, date = วันนี้ */
export type ChannelMessages = {
  month: string;
  date: string;
  timezone: string;
  today: ChannelMessageCounts;
  thisMonth: ChannelMessageCounts;
};

type LineFollowerNumbers = {
  status: "ready" | "unready" | "out_of_service" | "unavailable";
  followers: number | null;
  targetedReaches: number | null;
  blocks: number | null;
  changePercent: number | null;
  sinceDate: string | null;
};

export type FacebookPageStats = {
  pageId: string;
  pageName: string | null;
  status: "ready" | "unavailable";
  /** มีเมื่อ status = "unavailable" */
  reason?: "token" | "permission" | "error";
  followers: number | null;
  changePercent: number | null;
  sinceDate: string | null;
  messages: ChannelMessages;
};

/** field ชั้นบนสุดเป็นของ LINE; facebook ว่างเมื่อยังไม่ได้เชื่อมเพจ */
export type LineFollowerStats = LineFollowerNumbers & {
  line: (LineFollowerNumbers & { messages: ChannelMessages })[];
  facebook: FacebookPageStats[];
};

export type LineMessageUsage = {
  sentThisMonth: { period: string; count: number };
  quotaUsed: number;
};

export const lineOaApi = {
  getInfo: async (): Promise<LineBotInfo> => {
    const res = await api.get<LineBotInfo>("/line/admin/info");
    return res.data;
  },

  getFollowers: async (): Promise<LineFollowerStats> => {
    const res = await api.get<LineFollowerStats>("/line/admin/followers");
    return res.data;
  },

  getMessageUsage: async (): Promise<LineMessageUsage> => {
    const res = await api.get<LineMessageUsage>(
      "/line/admin/message-usage"
    );
    return res.data;
  },

  getMyAiProviderCatalog: async (): Promise<AiProviderCatalogItem[]> => {
    const res = await api.get<AiProviderCatalogItem[]>(
      "/admin/ai-providers/catalog/me"
    );
    return res.data;
  },

  updateAdminAiProviderSetting: async (
    input: UpdateAdminAiProviderSettingInput
  ): Promise<AiProviderSetting> => {
    const res = await api.patch<AiProviderSetting>(
      "/admin/ai-providers/settings/me",
      input
    );
    return res.data;
  },
};
