import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StaggerGroup } from "@/components/motion";
import { useAuthUser } from "@/features/auth/store/auth.store";
import {
  UNANSWERED_QUESTIONS_LIMIT,
  useDeleteUnansweredQuestion,
  useUnansweredQuestions,
} from "../hooks/useUnansweredQuestions";
import type { UnansweredQuestion } from "../type/unansweredQuestion.type";
import AddKnowledgeDialog from "./AddKnowledgeDialog";
import UnansweredQuestionItem from "./UnansweredQuestionItem";

/** ต้องตรงกับ @AdminGuard ของ endpoint ฝั่ง backend */
const ALLOWED_ROLES = ["dev", "owner", "admin"];

const ListSkeleton = () => (
  <ul className="mt-5 divide-y border-t" aria-busy="true">
    {Array.from({ length: UNANSWERED_QUESTIONS_LIMIT }, (_, index) => (
      <li key={index} className="flex items-center gap-3 py-4">
        <Skeleton className="size-10 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-4 w-3/5" />
          <Skeleton className="h-3.5 w-2/5" />
        </div>
        <Skeleton className="h-9 w-28 shrink-0 rounded-full" />
      </li>
    ))}
  </ul>
);

const Notice = ({ children }: { children: React.ReactNode }) => (
  <div className="mt-5 flex flex-col items-center gap-3 border-t py-10 text-center text-sm text-muted-foreground">
    {children}
  </div>
);

/** คำถามที่ AI ตอบไม่ได้ กดเพิ่มเป็นความรู้ให้ AI ใช้ตอบได้ในครั้งถัดไป */
const UnansweredQuestionsCard = () => {
  const { t } = useTranslation("home");
  const role = useAuthUser()?.role;
  const allowed = Boolean(role && ALLOWED_ROLES.includes(role));
  const { data, isPending, isError, refetch } = useUnansweredQuestions({
    enabled: allowed,
  });
  // แยก open ออกจากข้อที่เลือก เพื่อให้เนื้อหายังอยู่ระหว่าง animation ตอนปิด
  const [selected, setSelected] = useState<UnansweredQuestion | null>(null);
  const [isDialogOpen, setDialogOpen] = useState(false);

  const [pendingDelete, setPendingDelete] =
    useState<UnansweredQuestion | null>(null);
  const deleteQuestion = useDeleteUnansweredQuestion();

  const confirmDelete = () => {
    if (!pendingDelete) return;
    deleteQuestion.mutate(pendingDelete.id, {
      onSettled: () => setPendingDelete(null),
    });
  };

  const openDialog = (item: UnansweredQuestion) => {
    setSelected(item);
    setDialogOpen(true);
  };

  const renderList = () => {
    if (!allowed) return <Notice>{t("unanswered.forbidden")}</Notice>;
    if (isPending) return <ListSkeleton />;
    if (isError && !data) {
      return (
        <Notice>
          {t("unanswered.error")}
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            {t("unanswered.retry")}
          </Button>
        </Notice>
      );
    }
    const items = data?.items ?? [];
    if (items.length === 0) return <Notice>{t("unanswered.empty")}</Notice>;

    return (
      <StaggerGroup
        // รายการเปลี่ยนต้อง mount ใหม่ ไม่งั้นแถวที่เข้ามาหลัง whileInView ทำงานแล้วจะค้างซ่อนอยู่
        key={items.map((item) => item.id).join()}
        as="ul"
        inView
        stagger={0.065}
        delayChildren={0.09}
        className="mt-5 divide-y border-t"
      >
        {items.map((item) => (
          <UnansweredQuestionItem
            key={item.id}
            item={item}
            onAdd={openDialog}
            onDelete={setPendingDelete}
          />
        ))}
      </StaggerGroup>
    );
  };

  return (
    <section className="min-w-0">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-foreground">
            {t("unanswered.title")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("unanswered.subtitle")}
          </p>
        </div>
        <Link
          to="/ai-answer"
          className="shrink-0 text-sm font-medium text-foreground underline underline-offset-4 transition-opacity hover:opacity-75"
        >
          {t("unanswered.library")}
        </Link>
      </div>

      {renderList()}

      <AddKnowledgeDialog
        open={isDialogOpen}
        question={selected}
        onClose={() => setDialogOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open && !deleteQuestion.isPending) setPendingDelete(null);
        }}
        title={t("unanswered.delete.title")}
        description={t("unanswered.delete.description")}
        confirmLabel={t("unanswered.delete.confirm")}
        destructive
        isPending={deleteQuestion.isPending}
        onConfirm={confirmDelete}
      />
    </section>
  );
};

export default UnansweredQuestionsCard;
