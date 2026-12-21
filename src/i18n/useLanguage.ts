import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { flushSync } from "react-dom";

import {
  DEFAULT_LANGUAGE,
  LANGUAGE_LABELS,
  SUPPORTED_LANGUAGES,
  isSupportedLanguage,
  type Language,
} from "./config";

/**
 * อ่าน/เปลี่ยนภาษาปัจจุบัน
 *
 * ตัว i18next-browser-languagedetector เขียนลง localStorage ให้เองตอน changeLanguage
 * จึงไม่ต้อง setItem ซ้ำที่นี่ (ต่างจาก themeProvider ที่จัดการ localStorage เอง)
 */
export const useLanguage = () => {
  const { i18n } = useTranslation();

  const language: Language = isSupportedLanguage(i18n.resolvedLanguage)
    ? i18n.resolvedLanguage
    : DEFAULT_LANGUAGE;

  const setLanguage = useCallback(
    (next: Language) => {
      if (next === language) return;

      // เบราว์เซอร์เก่า หรือผู้ใช้ปิดการเคลื่อนไหว: เปลี่ยนทันที
      if (
        typeof document.startViewTransition !== "function" ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        void i18n.changeLanguage(next);
        return;
      }

      // ให้ข้อความเก่าจางไปเป็นข้อความใหม่ (ความเร็วอยู่ที่ .lang-fade ใน index.css)
      const root = document.documentElement;
      root.classList.add("lang-fade");
      const transition = document.startViewTransition(() => {
        flushSync(() => void i18n.changeLanguage(next));
      });
      // ถูกข้ามเพราะกดซ้ำเร็ว ๆ: ภาษาเปลี่ยนแล้ว ไม่ต้องทำอะไร
      transition.ready.catch(() => undefined);
      void transition.finished.finally(() => root.classList.remove("lang-fade"));
    },
    [i18n, language]
  );

  return {
    language,
    setLanguage,
    languages: SUPPORTED_LANGUAGES,
    labels: LANGUAGE_LABELS,
  };
};
