import { useTranslation } from "react-i18next";
import { motion, useReducedMotion } from "framer-motion";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StaggerItem } from "@/components/motion";
import { MOTION_SPRING } from "@/lib/motion";
import type { UnansweredQuestion } from "../type/unansweredQuestion.type";
import {
  CHANNEL_LABELS,
  senderLabel,
  trimQuestionMark,
} from "../utils/unansweredQuestion";

type Props = {
  item: UnansweredQuestion;
  onAdd: (item: UnansweredQuestion) => void;
};

const UnansweredQuestionItem = ({ item, onAdd }: Props) => {
  const { t } = useTranslation("home");
  const prefersReduced = useReducedMotion();

  return (
    <StaggerItem
      as="li"
      y={12}
      className="group -mx-2 flex items-center justify-between gap-4 rounded-xl px-2 py-4 transition-colors duration-250 hover:bg-accent/40"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-sm font-semibold text-amber-700 transition-transform duration-300 ease-out group-hover:scale-105 dark:bg-amber-500/10 dark:text-amber-400">
          ?
        </span>
        <div className="min-w-0">
          <p
            title={item.question}
            className="truncate text-[15px] text-foreground"
          >
            {t("unanswered.question", {
              question: trimQuestionMark(item.question),
            })}
          </p>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">
            {t("unanswered.meta", {
              sender: senderLabel(item.customer),
              channel: CHANNEL_LABELS[item.channel] ?? item.channel,
            })}
          </p>
        </div>
      </div>
      <motion.div
        whileTap={prefersReduced ? undefined : { scale: 0.96 }}
        transition={MOTION_SPRING.snappy}
        className="shrink-0"
      >
        <Button
          variant="outline"
          className="group/btn shrink-0 rounded-full px-4"
          onClick={() => onAdd(item)}
        >
          <Plus className="size-4 transition-transform duration-300 ease-out group-hover/btn:rotate-90" />
          {t("unanswered.add")}
        </Button>
      </motion.div>
    </StaggerItem>
  );
};

export default UnansweredQuestionItem;
