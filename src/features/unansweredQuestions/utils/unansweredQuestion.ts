import { toMicroKnowledgePayload } from "@/features/aiAnswer/services/microKnowledge.service";
import type {
  AddKnowledgeDraft,
  AnswerPatternBody,
  MicroKnowledgeBody,
  QuestionChannel,
} from "../type/unansweredQuestion.type";

export const SENDER_MAX_LENGTH = 14;

/** ชื่อช่องทางเป็นชื่อเฉพาะ ไม่ต้องแปล */
export const CHANNEL_LABELS: Record<QuestionChannel, string> = {
  LINE: "LINE",
  FACEBOOK: "Facebook",
  APPLICATION: "App",
};

/** ตัดให้ยาวไม่เกิน max ตัวอักษร (นับ … ด้วย) และไม่ตัดกลาง emoji */
export const truncate = (text: string, max: number) => {
  const characters = Array.from(text);
  return characters.length > max
    ? `${characters.slice(0, max - 1).join("")}…`
    : text;
};

export const senderLabel = (customer: { id: string; name: string | null }) =>
  truncate(customer.name?.trim() || customer.id, SENDER_MAX_LENGTH);

/** การ์ดเติม " ?" ให้ท้ายคำถามเอง จึงตัด ? ที่ลูกค้าพิมพ์มาออกก่อน ไม่ให้ซ้ำ */
export const trimQuestionMark = (question: string) =>
  question.replace(/[\s?？]+$/, "");

/**
 * ตรงกับ isUsableExample ของ backend: ข้อความที่ถูกปกปิดข้อมูลส่วนตัวหรือถูกตัด
 * จะไม่ถูกใส่เป็นตัวอย่างคำถามให้อัตโนมัติ
 */
export const isAutoAddedExample = (question: string) =>
  !/\[REDACTED_[A-Z]+\]/.test(question) && !question.endsWith("…");

export const createDraft = (): AddKnowledgeDraft => ({
  title: "",
  description: "",
  category: "",
  intentKey: "",
  entityKey: "",
  topicKey: "",
  keywords: [],
  questionExamples: [],
  answer: "",
  language: "th",
  priority: 0,
  active: true,
  renderMode: "DIRECT",
});

/** backend บังคับแค่ title กับ answer ส่วน priority ต้องเป็นจำนวนเต็ม 0-100 */
export const isDraftValid = (draft: AddKnowledgeDraft) =>
  Boolean(draft.title.trim() && draft.answer.trim()) &&
  Number.isInteger(draft.priority) &&
  draft.priority >= 0 &&
  draft.priority <= 100;

export const toMicroKnowledgeBody = (
  draft: AddKnowledgeDraft
): MicroKnowledgeBody => toMicroKnowledgePayload(draft);

/** AnswerPattern ไม่มี entityKey/topicKey แต่มี renderMode */
export const toAnswerPatternBody = (
  draft: AddKnowledgeDraft
): AnswerPatternBody => {
  const body: Partial<MicroKnowledgeBody> = toMicroKnowledgePayload(draft);
  delete body.entityKey;
  delete body.topicKey;

  return {
    ...(body as Omit<MicroKnowledgeBody, "entityKey" | "topicKey">),
    renderMode: draft.renderMode,
  };
};
