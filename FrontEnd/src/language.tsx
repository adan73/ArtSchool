import { createContext, useContext } from "react";
import arabic from "./arabic";

export type Language = "en" | "ar";
export const LanguageContext = createContext<{ language: Language; posts: Record<string, string>; toggle: () => void } | null>(null);

function translateArabic(text: string) {
  if (Object.prototype.hasOwnProperty.call(arabic, text)) return arabic[text];
  return text.replace(/^Grades?(?=\s+\d)/i, prefix =>
    arabic[prefix.length === 5 ? "Grade" : "Grades"]);
}

export function useArabic() {
  return useContext(LanguageContext)?.language === "ar";
}

export function useTranslation() {
  return useContext(LanguageContext)?.language === "ar" ? translateArabic : (text: string) => text;
}

export function usePostTranslation() {
  const context = useContext(LanguageContext);
  return (source: string) => {
    if (!source || context?.language !== "ar") return source;
    return Object.prototype.hasOwnProperty.call(context.posts, source)
      ? context.posts[source] : translateArabic(source);
  };
}

