import { createContext, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import arabic from "./arabic";
import "./language.css";

type Language = "en" | "ar";
const LanguageContext = createContext<{ language: Language; posts: Record<string, string>; toggle: () => void } | null>(null);

function savedLanguage(): Language {
  try {
    return localStorage.getItem("artschool.language") === "ar" ? "ar" : "en";
  } catch {
    return "en";
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState(savedLanguage);
  const [posts, setPosts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (language !== "ar") return;
    const controller = new AbortController();
    let timer: number | undefined;
    async function refresh() {
      try {
        const response = await fetch("/api/translations/ar", { signal: controller.signal });
        if (response.ok) setPosts(await response.json());
      } catch {
        // Keep the original post visible while offline or waiting for Google.
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(refresh, 15000);
      }
    }
    void refresh();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [language]);

  const toggle = () => setLanguage(current => current === "en" ? "ar" : "en");

  useLayoutEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    try {
      localStorage.setItem("artschool.language", language);
    } catch {
      // Language switching also works when browser storage is disabled.
    }
  }, [language]);

  return <LanguageContext.Provider value={{ language, toggle, posts }}>{children}</LanguageContext.Provider>;
}

function translateArabic(text: string) {
  if (Object.prototype.hasOwnProperty.call(arabic, text)) return arabic[text];
  return text.replace(/^Grades?(?=\s+\d)/i, prefix =>
    arabic[prefix.length === 5 ? "Grade" : "Grades"]);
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

export function LanguageButton() {
  const context = useContext(LanguageContext);
  if (!context) return null;
  const arabicActive = context.language === "ar";
  return (
    <button type="button" className="language-switch" onClick={context.toggle}
      lang={arabicActive ? "en" : "ar"} dir={arabicActive ? "ltr" : "rtl"}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
        strokeWidth="1.6" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <ellipse cx="12" cy="12" rx="4" ry="9" />
        <path d="M3 12h18" />
      </svg>
      {arabicActive ? "English" : "العربية"}
    </button>
  );
}