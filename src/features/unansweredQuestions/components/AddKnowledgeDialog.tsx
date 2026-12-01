import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAddKnowledgeFromQuestion } from "../hooks/useUnansweredQuestions";
import type { UnansweredQuestion } from "../type/unansweredQuestion.type";
import AddKnowledgeForm from "./AddKnowledgeForm";

type Props = {
  open: boolean;
  question: UnansweredQuestion | null;
  onClose: () => void;
};

const AddKnowledgeDialog = ({ open, question, onClose }: Props) => {
  const { t } = useTranslation("home");
  const addKnowledge = useAddKnowledgeFromQuestion();
  // ฟอร์มใหม่ทุกครั้งที่เปิด รวมถึงเปิดข้อเดิมซ้ำ
  const [session, setSession] = useState(0);

  const close = () => {
    setSession((value) => value + 1);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !addKnowledge.isPending) close();
      }}
    >
      <DialogContent
        className="flex max-h-[85svh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
        // กันข้อมูลที่กรอกหายจากการเผลอคลิกข้างนอก หรือกด Esc เพื่อยกเลิกในช่องพิมพ์
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => {
          const target = event.target;
          if (
            target instanceof HTMLInputElement ||
            target instanceof HTMLTextAreaElement
          ) {
            event.preventDefault();
          }
        }}
      >
        <DialogHeader className="border-b px-6 py-4 pr-12">
          <DialogTitle>{t("unanswered.dialog.title")}</DialogTitle>
          <DialogDescription>
            {t("unanswered.dialog.description")}
          </DialogDescription>
        </DialogHeader>

        {question && (
          <AddKnowledgeForm
            key={`${question.id}:${session}`}
            question={question.question}
            isSaving={addKnowledge.isPending}
            onCancel={close}
            onSubmit={(type, draft) =>
              addKnowledge.mutate(
                { questionId: question.id, type, draft },
                { onSuccess: close }
              )
            }
          />
        )}
      </DialogContent>
    </Dialog>
  );
};

export default AddKnowledgeDialog;
