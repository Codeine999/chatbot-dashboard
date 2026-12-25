import type { AdminNotification } from "../types/notification.type";

const MAX_LINES = 3;

/** The latest questions waiting for staff, or the last message when there are none. */
export const notificationPreview = ({
  metadata,
  message,
}: AdminNotification): string[] => {
  const questions = metadata?.questions ?? [];
  if (questions.length > 0) {
    return questions
      .slice(-MAX_LINES)
      .map(({ question, summary }) => summary || question);
  }
  return [metadata?.lastMessage ?? message ?? ""];
};
