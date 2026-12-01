/** ช่องทางที่ backend เก็บใน decision log (MessageChannel) */
export type DecisionLogChannel =
  | "LINE"
  | "FACEBOOK"
  | "APPLICATION"
  | (string & {});

export type DecisionLogChannelFilter = "all" | "LINE" | "FACEBOOK" | "APPLICATION";

export type DecisionLogFallbackFilter = "all" | "fallback";

/** general / knowledge / microKnowledge / mixedKnowledge นับเฉพาะที่ตอบสำเร็จ (ไม่รวม fallback) */
export type DecisionLogCounts = {
  total: number;
  fallback: number;
  general: number;
  knowledge: number;
  microKnowledge: number;
  mixedKnowledge: number;
};

export type DecisionLogReportItem = {
  id: string;
  createdAt: string;
  channel: DecisionLogChannel;
  messageType: string;
  /** COMPLETED | ERROR */
  status: string;
  /** ข้อความลูกค้า (ปิดบังข้อมูลส่วนตัวแล้ว) null = ไม่เก็บ เช่นรูปหรือการลงทะเบียน */
  question: string | null;
  /** คำตอบสุดท้ายที่บอตส่ง */
  answer: string | null;
  /** ตัวตัดสินใจเลือกทาง */
  route: {
    action: string | null;
    intent: string | null;
    source: string | null;
    confidence: number | null;
    reason: string | null;
  };
  /** การค้นหาความรู้ */
  retrieval: {
    query: string | null;
    route: string | null;
    matchType: string | null;
    fallbackReason: string | null;
    topVectorSimilarity: number | null;
    topLexicalScore: number | null;
    candidateCount: number;
  };
  answerType: string;
  /** วิธีที่ตอบ เช่น GROUNDED, DIRECT_PRESET, FALLBACK */
  answerMode: string | null;
  isFallback: boolean;
  fallbackReason: string | null;
  handoffRequested: boolean;
  responseSource: string | null;
  /** เวลาตั้งแต่รับข้อความจนคำตอบพร้อม (มิลลิวินาที) */
  latencyMs: number | null;
};

export type DecisionLogReport = {
  counts: DecisionLogCounts;
  items: DecisionLogReportItem[];
  nextCursor: string | null;
};
