import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PillTabs, type PillTab } from "@/components/common/PillTabs";
import { SwitchField } from "@/components/common/SwitchField";
import {
  CategorySelect,
  ChipEditor,
  Field,
} from "@/features/aiAnswer/components/KnowledgeFormControls";
import { useKnowledgeCategories } from "@/features/aiAnswer/hooks/useKnowledge";
import type {
  AddKnowledgeDraft,
  AnswerRenderMode,
  KnowledgeType,
} from "../type/unansweredQuestion.type";
import {
  createDraft,
  isAutoAddedExample,
  isDraftValid,
} from "../utils/unansweredQuestion";

// ตรงกับ limit ของ DTO ฝั่ง backend
const TITLE_MAX = 255;
const DESCRIPTION_MAX = 20_000;
const ANSWER_MAX = 50_000;
const KEY_MAX = 50;
const INTENT_KEY_MAX = 100;

// ค่าของ API ไม่แปล แสดงตามที่ backend เก็บ
const LANGUAGES = ["th", "en"];
const RENDER_MODES: AnswerRenderMode[] = ["DIRECT", "REWRITE"];

const TABS: PillTab<KnowledgeType>[] = [
  { value: "ANSWER_PATTERN", label: "AnswerPattern" },
  { value: "MICRO_KNOWLEDGE", label: "MicroKnowledge" },
];

type Props = {
  question: string;
  isSaving: boolean;
  onCancel: () => void;
  onSubmit: (type: KnowledgeType, draft: AddKnowledgeDraft) => void;
};

const AddKnowledgeForm = ({
  question,
  isSaving,
  onCancel,
  onSubmit,
}: Props) => {
  const { t } = useTranslation(["home", "knowledge"]);
  const categories = useKnowledgeCategories();
  const [type, setType] = useState<KnowledgeType>("ANSWER_PATTERN");
  const [draft, setDraft] = useState<AddKnowledgeDraft>(createDraft);
  const autoAdded = isAutoAddedExample(question);
  const isMicro = type === "MICRO_KNOWLEDGE";

  const set = <K extends keyof AddKnowledgeDraft>(
    key: K,
    value: AddKnowledgeDraft[K]
  ) => setDraft((current) => ({ ...current, [key]: value }));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-6 py-4">
        <PillTabs tabs={TABS} value={type} onChange={setType} />

        <div className="rounded-[10px] border bg-muted/50 px-3 py-2.5">
          <p className="text-xs text-muted-foreground">
            {t("home:unanswered.dialog.customerQuestion")}
          </p>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm text-foreground">
            {question}
          </p>
          <p
            className={`mt-1.5 text-xs ${
              autoAdded
                ? "text-muted-foreground"
                : "text-amber-700 dark:text-amber-400"
            }`}
          >
            {t(
              autoAdded
                ? "home:unanswered.dialog.autoExample"
                : "home:unanswered.dialog.noAutoExample"
            )}
          </p>
        </div>

        <Field label={t("knowledge:panel.title")} required>
          <Input
            value={draft.title}
            maxLength={TITLE_MAX}
            onChange={(event) => set("title", event.target.value)}
            placeholder={t(
              isMicro
                ? "knowledge:micro.panel.titlePlaceholder"
                : "knowledge:panel.titlePlaceholder"
            )}
          />
        </Field>

        <Field label={t("knowledge:panel.description")}>
          <Textarea
            value={draft.description}
            maxLength={DESCRIPTION_MAX}
            onChange={(event) => set("description", event.target.value)}
            className="min-h-16 resize-y"
            placeholder={t("knowledge:panel.descriptionPlaceholder")}
          />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("knowledge:panel.category")}>
            <CategorySelect
              modal
              value={draft.category}
              categories={categories.data?.data ?? []}
              onChange={(value) => set("category", value)}
            />
          </Field>

          <Field label={t("knowledge:panel.intentKey")}>
            <Input
              value={draft.intentKey}
              maxLength={INTENT_KEY_MAX}
              onChange={(event) => set("intentKey", event.target.value)}
              placeholder="member.register"
              className="h-10 font-mono text-[13px]"
            />
          </Field>
        </div>

        {isMicro && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("knowledge:micro.panel.entityKey")}>
              <Input
                value={draft.entityKey}
                maxLength={KEY_MAX}
                onChange={(event) => set("entityKey", event.target.value)}
                placeholder="product_a"
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                {t("knowledge:micro.panel.entityKeyHint")}
              </p>
            </Field>

            <Field label={t("knowledge:micro.panel.topicKey")}>
              <Input
                value={draft.topicKey}
                maxLength={KEY_MAX}
                onChange={(event) => set("topicKey", event.target.value)}
                placeholder="price"
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                {t("knowledge:micro.panel.topicKeyHint")}
              </p>
            </Field>
          </div>
        )}

        <Field label={t("knowledge:panel.keywords")}>
          <ChipEditor
            values={draft.keywords}
            addLabel={t("knowledge:panel.addKeyword")}
            onChange={(next) => set("keywords", next)}
          />
        </Field>

        <Field label={t("knowledge:panel.examples")}>
          <ChipEditor
            values={draft.questionExamples}
            addLabel={t("knowledge:panel.addQuestion")}
            onChange={(next) => set("questionExamples", next)}
          />
        </Field>

        <Field label={t("knowledge:panel.answer")} required>
          <Textarea
            value={draft.answer}
            maxLength={ANSWER_MAX}
            onChange={(event) => set("answer", event.target.value)}
            className="min-h-28 resize-y"
            placeholder={t(
              isMicro
                ? "knowledge:micro.panel.answerPlaceholder"
                : "knowledge:panel.answerPlaceholder"
            )}
          />
        </Field>

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label={t("knowledge:micro.panel.language")}>
            <Select
              value={draft.language}
              onValueChange={(value) => set("language", value)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LANGUAGES.map((language) => (
                  <SelectItem key={language} value={language}>
                    {language}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          {!isMicro && (
            <Field label={t("home:unanswered.dialog.renderMode")}>
              <Select
                value={draft.renderMode}
                onValueChange={(value) =>
                  set("renderMode", value as AnswerRenderMode)
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RENDER_MODES.map((mode) => (
                    <SelectItem key={mode} value={mode}>
                      {mode}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}

          <Field label={t("knowledge:panel.priority")}>
            <Input
              type="number"
              min={0}
              max={100}
              value={draft.priority}
              onChange={(event) => set("priority", Number(event.target.value))}
            />
          </Field>
        </div>

        <SwitchField
          label={t("knowledge:panel.active")}
          checked={draft.active}
          onCheckedChange={(checked) => set("active", checked)}
        />
      </div>

      <div className="flex shrink-0 justify-end gap-2 border-t px-6 py-4">
        <Button
          type="button"
          variant="outline"
          disabled={isSaving}
          onClick={onCancel}
        >
          {t("knowledge:panel.cancel")}
        </Button>
        <Button
          type="button"
          disabled={!isDraftValid(draft) || isSaving}
          onClick={() => onSubmit(type, draft)}
        >
          {isSaving
            ? t("knowledge:panel.publishing")
            : t("knowledge:panel.publish")}
        </Button>
      </div>
    </div>
  );
};

export default AddKnowledgeForm;
