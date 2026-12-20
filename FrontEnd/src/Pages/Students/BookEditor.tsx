import { pdfjs } from "react-pdf";
import { useState, type FormEvent } from "react";
import { useArabic, useTranslation } from "../../language";
import type { Exhibition } from "./StudentsLogic";
import LoadState from "../../LoadState";

type Props = {
  books: Exhibition[];
  update: (id: number, saved?: Exhibition) => void;
  loading: boolean;
  error: string;
  retry: () => void;
};

export default function BookEditor({ books, update, loading, error, retry }: Props) {
  const ar = useArabic();
  const t = useTranslation();
  const [editing, setEditing] = useState<Exhibition | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [dirty, setDirty] = useState(false);
  const text = (en: string, arabic: string) => ar ? arabic : en;

  function close() {
    setEditing(undefined);
    setDirty(false);
    setNotice("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const file = data.get("file");
    if (!(file instanceof File) || !file.size) data.delete("file");
    if (editing && Number(data.get("year")) !== editing.year && editing.artworks.length &&
        !window.confirm(text("Move the linked student artwork to this year too?", "نقل أعمال الطلاب المرتبطة إلى هذه السنة أيضًا؟"))) return;
    if (editing?.pdfUrl && data.has("file") && editing.artworks.length &&
        !window.confirm(text("Replace this PDF? Existing artwork page numbers will stay the same. Check them after saving.", "استبدال الملف؟ ستبقى أرقام صفحات الأعمال كما هي. راجعها بعد الحفظ."))) return;
    setBusy(true);
    setNotice("");
    try {
      if (file instanceof File && file.size) {
        const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
        try {
          const pdf = await task.promise;
          await pdf.getPage(1);
          if (editing?.artworks.some(art => (art.pdfPage ?? 0) > pdf.numPages)) {
            setNotice(text("Some artwork links exceed this book’s page count. Update those page numbers first.", "بعض الأعمال مرتبطة بصفحات غير موجودة في الكتاب الجديد. عدّل أرقام الصفحات أولًا."));
            return;
          }
        } catch {
          setNotice(text("Choose a readable PDF without a password.", "اختر ملف PDF صالحًا بدون كلمة مرور."));
          return;
        } finally { await task.destroy(); }
      }
      const res = await fetch(editing ? "/api/exhibitions/" + editing.id : "/api/exhibitions", {
        method: editing ? "PUT" : "POST", body: data
      });
      if (!res.ok) {
        setNotice(res.status === 409 ? text("That year already has an exhibition.", "يوجد معرض لهذه السنة بالفعل.")
          : res.status === 403 ? text("Sign in as a host to make changes.", "سجّل الدخول كمشرف لتعديل المعرض.")
          : text("Couldn’t save. Check the year, title and PDF.", "تعذر الحفظ. تحقق من السنة والعنوان وملف PDF."));
        return;
      }
      const saved: Exhibition = await res.json();
      update(saved.id, saved);
      close();
      setNotice(text("Book saved.", "تم حفظ الكتاب."));
    } catch {
      setNotice(text("Couldn’t save the book. Please try again.", "تعذر حفظ الكتاب. حاول مجددًا."));
    } finally { setBusy(false); }
  }

  async function remove(book: Exhibition) {
    const note = book.artworks.length
      ? text("The gallery and student artwork will stay visible.", "سيبقى المعرض وأعمال الطلاب ظاهرة.")
      : text("This will also remove the empty exhibition year.", "ستتم أيضًا إزالة سنة المعرض الفارغة.");
    if (!window.confirm(text("Delete the book", "حذف الكتاب") + " “" + book.title + "” (" + book.year + ")?\n" + note)) return;
    setBusy(true);
    setNotice("");
    try {
      const res = await fetch("/api/exhibitions/" + book.id, { method: "DELETE" });
      if (!res.ok) throw new Error();
      update(book.id, res.status === 204 ? undefined : await res.json());
      setNotice(text("Book deleted.", "تم حذف الكتاب."));
    } catch {
      setNotice(text("Couldn’t delete the book. Please try again.", "تعذر حذف الكتاب. حاول مجددًا."));
    } finally { setBusy(false); }
  }

  return <section className="students-upload book-manager">
    <div className="students-upload-header">
      <h2>{t("Manage Student Exhibitions")}</h2>
      <p>{t("Upload an exhibition PDF for a specific year. Each year can have one exhibition book.")}</p>
    </div>
    {loading || error ? <LoadState retry={error ? retry : undefined}/> : editing === undefined ? <>
      <button className="book-primary" type="button" disabled={busy} onClick={()=>{setNotice("");setEditing(null);}}>
        {text("+ Add book", "+ إضافة كتاب")}
      </button>
      {books.map(book => <div className="book-row" key={book.id}>
        <div><strong>{book.year} · {book.title}</strong>
          {!book.pdfUrl && <p>{text("Gallery only", "معرض بدون كتاب")}</p>}
          {book.description && <p dir="auto">{book.description}</p>}
        </div>
        <div className="students-management-actions">
          <button type="button" disabled={busy} onClick={()=>{setNotice("");setEditing(book);}}>
            {book.pdfUrl ? text("Edit book", "تعديل الكتاب") : text("Add PDF", "إضافة ملف PDF")}
          </button>
          {(book.pdfUrl || !book.artworks.length) && <button type="button" className="students-delete-button"
            disabled={busy} onClick={()=>remove(book)}>{book.pdfUrl ? text("Delete book", "حذف الكتاب") : text("Remove year", "حذف السنة")}</button>}
        </div>
      </div>)}
    </> : <form data-unsaved={dirty} onChange={()=>setDirty(true)} onSubmit={save}>
      <label htmlFor="book-year">{t("Exhibition Year")}</label>
      <input id="book-year" name="year" type="number" min="1900" max="2100" required
        defaultValue={editing?.year ?? new Date().getFullYear()} disabled={busy}/>
      <label htmlFor="book-title">{t("Exhibition Title")}</label>
      <input id="book-title" name="title" maxLength={255} defaultValue={editing?.title} required disabled={busy}/>
      <label htmlFor="book-description">{text("Description (optional)", "الوصف (اختياري)")}</label>
      <textarea id="book-description" name="description" rows={4} dir="auto" maxLength={4000}
        defaultValue={editing?.description ?? ""} disabled={busy}/>
      <label htmlFor="book-file">{editing?.pdfUrl ? text("Replace PDF (optional)", "استبدال ملف PDF (اختياري)") : t("Exhibition PDF")}</label>
      <input id="book-file" name="file" type="file" accept=".pdf,application/pdf" required={!editing?.pdfUrl} disabled={busy}/>
      <div className="students-management-actions">
        <button type="submit" className="book-primary" disabled={busy}>{busy ? t("Saving...") : t("Save changes")}</button>
        <button type="button" disabled={busy} onClick={()=>{if(!dirty || window.confirm(t("Discard unsaved changes?"))) close()}}>{t("Cancel")}</button>
      </div>
    </form>}
    {notice && <p role="status" className="students-upload-message">{notice}</p>}
  </section>;
}