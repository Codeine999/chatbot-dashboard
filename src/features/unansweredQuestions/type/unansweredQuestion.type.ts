import type {
  CreateMicroKnowledgePayload,
  MicroKnowledgeDraft,
} from "@/features/aiAnswer/type/microKnowledge.type";

export type QuestionChannel = "LINE" | "FACEBOOK" | "APPLICATION";

/** หนึ่งรายการจาก GET /api/admin/decision-logs/unanswered */
export type UnansweredQuestion = {
  id: string;
  /** ISO string */
  askedAt: string;
  channel: QuestionChannel;
  conversationId: string | null;
  question: string;
  customer: {
    /** user id ของช่องทางนั้น ใช้แสดงแทนเมื่อไม่มีชื่อ */
    id: string;
    name: string | null;
    pictureUrl: string | null;
  };
};

export type UnansweredQuestionList = {
  items: UnansweredQuestion[];
  nextCursor: string | null;
};

export type KnowledgeType = "ANSWER_PATTERN" | "MICRO_KNOWLEDGE";

export type AnswerRenderMode = "DIRECT" | "REWRITE";

/** ฟอร์มเดียวใช้ได้ทั้งสองแท็บ สลับแท็บแล้วค่าที่กรอกไว้ไม่หาย */
export type AddKnowledgeDraft = MicroKnowledgeDraft & {
  renderMode: AnswerRenderMode;
};

/** Body ของ POST .../unanswered/:id/micro-knowledge */
export type MicroKnowledgeBody = CreateMicroKnowledgePayload;

/** Body ของ POST .../unanswered/:id/answer-patterns */
export type AnswerPatternBody = Omit<
  CreateMicroKnowledgePayload,
  "entityKey" | "topicKey"
> & { renderMode: AnswerRenderMode };

export type AddKnowledgeResponse = {
  knowledge: { id: string };
  /** false = backend ไม่ได้ใส่ข้อความลูกค้าเป็นตัวอย่าง เพราะถูกปกปิดหรือถูกตัด */
  questionAdded: boolean;
};
