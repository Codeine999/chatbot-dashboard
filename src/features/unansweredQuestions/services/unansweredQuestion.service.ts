import { api } from "@/api/api";
import type {
  AddKnowledgeDraft,
  AddKnowledgeResponse,
  KnowledgeType,
  UnansweredQuestionList,
} from "../type/unansweredQuestion.type";
import {
  toAnswerPatternBody,
  toMicroKnowledgeBody,
} from "../utils/unansweredQuestion";

const BASE = "/admin/decision-logs/unanswered";

export const UNANSWERED_ENDPOINTS = {
  list: BASE,
  item: (id: string) => `${BASE}/${id}`,
  answerPattern: (id: string) => `${BASE}/${id}/answer-patterns`,
  microKnowledge: (id: string) => `${BASE}/${id}/micro-knowledge`,
} as const;

export const unansweredQuestionApi = {
  /** เฉพาะที่ยังไม่ได้ตรวจ (status=OPEN เป็นค่า default) เรียงใหม่สุดก่อนจาก backend */
  getList: async (params: {
    limit: number;
    from: string;
  }): Promise<UnansweredQuestionList> => {
    const response = await api.get<UnansweredQuestionList>(
      UNANSWERED_ENDPOINTS.list,
      { params }
    );
    return response.data;
  },

  /** เอาออกจากรายการนี้ถาวร (ตอบ 204) decision log ฝั่ง backend ยังอยู่ */
  remove: async (questionId: string): Promise<void> => {
    await api.delete(UNANSWERED_ENDPOINTS.item(questionId));
  },

  addKnowledge: async (
    questionId: string,
    type: KnowledgeType,
    draft: AddKnowledgeDraft
  ): Promise<AddKnowledgeResponse> => {
    const [url, body] =
      type === "ANSWER_PATTERN"
        ? [
            UNANSWERED_ENDPOINTS.answerPattern(questionId),
            toAnswerPatternBody(draft),
          ]
        : [
            UNANSWERED_ENDPOINTS.microKnowledge(questionId),
            toMicroKnowledgeBody(draft),
          ];
    const response = await api.post<AddKnowledgeResponse>(url, body);
    return response.data;
  },
};
