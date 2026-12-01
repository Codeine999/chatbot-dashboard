import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import i18n from "@/i18n";
import { getApiErrorMessage } from "@/api/api";
import { knowledgeKeys } from "@/features/aiAnswer/hooks/useKnowledge";
import { microKnowledgeKeys } from "@/features/aiAnswer/hooks/useMicroKnowledge";
import { unansweredQuestionApi } from "../services/unansweredQuestion.service";
import type {
  AddKnowledgeDraft,
  KnowledgeType,
  UnansweredQuestionList,
} from "../type/unansweredQuestion.type";

export const UNANSWERED_QUESTIONS_LIMIT = 4;
const WINDOW_DAYS = 7;

export const unansweredQuestionKeys = {
  all: ["unanswered-questions"] as const,
  list: (params: { limit: number; from: string }) =>
    [...unansweredQuestionKeys.all, "list", params] as const,
};

/** เที่ยงคืนของวันแรกในช่วง 7 วัน (นับวันนี้ด้วย) ค่าคงที่ทั้งวัน query key จึงไม่เปลี่ยนทุก render */
const windowStart = () => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (WINDOW_DAYS - 1));
  return start.toISOString();
};

export function useUnansweredQuestions({ enabled }: { enabled: boolean }) {
  const params = { limit: UNANSWERED_QUESTIONS_LIMIT, from: windowStart() };

  return useQuery({
    queryKey: unansweredQuestionKeys.list(params),
    queryFn: () => unansweredQuestionApi.getList(params),
    enabled,
    staleTime: 30 * 1000,
  });
}

export function useAddKnowledgeFromQuestion() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      questionId,
      type,
      draft,
    }: {
      questionId: string;
      type: KnowledgeType;
      draft: AddKnowledgeDraft;
    }) => unansweredQuestionApi.addKnowledge(questionId, type, draft),
    onSuccess: (result, { type }) => {
      const keys =
        type === "ANSWER_PATTERN" ? knowledgeKeys : microKnowledgeKeys;
      queryClient.invalidateQueries({ queryKey: keys.list() });
      queryClient.invalidateQueries({ queryKey: keys.count() });
      toast.success(
        i18n.t(
          result.questionAdded
            ? "home:unanswered.toast.added"
            : "home:unanswered.toast.addedWithoutQuestion"
        )
      );
    },
    onError: (error) => {
      toast.error(
        getApiErrorMessage(error, i18n.t("home:unanswered.toast.failed"))
      );
    },
    // สำเร็จ ข้อนั้นหลุดจากรายการ ส่วน 409 (มีคนตรวจไปก่อน) ก็ต้องโหลดใหม่เหมือนกัน
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: unansweredQuestionKeys.all }),
  });
}

export function useDeleteUnansweredQuestion() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (questionId: string) => unansweredQuestionApi.remove(questionId),
    onSuccess: (_result, questionId) => {
      // เอาแถวออกจาก cache ทันที ไม่ต้องรอ refetch (ซึ่งจะเติมข้อถัดไปเข้ามา)
      queryClient.setQueriesData<UnansweredQuestionList>(
        { queryKey: unansweredQuestionKeys.all },
        (list) =>
          list && {
            ...list,
            items: list.items.filter((item) => item.id !== questionId),
          }
      );
      toast.success(i18n.t("home:unanswered.toast.deleted"));
    },
    onError: (error) => {
      toast.error(
        getApiErrorMessage(error, i18n.t("home:unanswered.toast.deleteFailed"))
      );
    },
    // 404 คือมีคนลบไปก่อน ก็ต้องโหลดรายการใหม่เหมือนกัน
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: unansweredQuestionKeys.all }),
  });
}
