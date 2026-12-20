import { useArabic } from "./language";
import "./LoadState.css";

export default function LoadState({ retry, label }: { retry?: () => void; label?: string }) {
  const ar = useArabic();
  return (
    <div className="load-state" role={retry ? "alert" : "status"}>
      {label && <strong>{label}</strong>}
      {retry ? <>
        <span>{ar ? "تعذر تحميل المحتوى. تحقق من الاتصال وحاول مجددًا." : "Couldn’t load this content. Check your connection and try again."}</span>
        <button type="button" onClick={retry}>{ar ? "إعادة المحاولة" : "Try again"}</button>
      </> : <span className="load-indicator" aria-label={ar ? "جارٍ التحميل" : "Loading"} role="img" />}
    </div>
  );
}