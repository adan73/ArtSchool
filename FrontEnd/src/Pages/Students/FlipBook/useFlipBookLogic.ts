
import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type HTMLFlipBook from "react-pageflip";
import { pdfjs } from "react-pdf";

type FlipBookInstance = React.ElementRef<typeof HTMLFlipBook>;

export default function useFlipBookLogic(pdfUrl: string) {
  const bookRef = useRef<FlipBookInstance>(null);

  const [book, setBook] = useState<PDFDocumentProxy>();
  const pageCount = book?.numPages ?? 0;
  const rendered = useRef(new Set<number>());
  const [currentPage, setCurrentPage] = useState(0);
  const [pageImages, setPageImages] = useState<Record<number, string>>({});
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const loadingTask = pdfjs.getDocument({ url: pdfUrl, rangeChunkSize: 1024 * 1024 });
    let timer: number;
    let received = 0;
    let settled = false;
    function watchDownload() {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!cancelled) { setError("PDF timeout"); void loadingTask.destroy(); }
      }, 90000);
    }
    watchDownload();
    loadingTask.onProgress = ({ loaded }: { loaded: number }) => {
      if (!cancelled && !settled && loaded > received) {
        received = loaded;
        watchDownload();
      }
    };

    loadingTask.promise
      .then((document) => {
        if (cancelled) return;      
        setBook(document);
      })
      .catch((err) => {
        if (!cancelled) {
          console.error("PDF load error:", err);
          setError("Could not load exhibition PDF.");
        }
      }).finally(() => {
        settled = true;
        window.clearTimeout(timer);
      });

    return () => {
      window.clearTimeout(timer);
      cancelled = true;
      loadingTask.destroy();
    };
  }, [pdfUrl, attempt]);

  useEffect(() => {
    if (!book) return;

    let cancelled = false;

    const pdf = book;
    async function loadPages() {

      try {

        const start = Math.max(1, currentPage - 2);
        const end = Math.min(pageCount, currentPage + 7);

        for (let pageNumber = start; pageNumber <= end; pageNumber++) {
          if (cancelled) break;
          if (rendered.current.has(pageNumber)) continue;

          const page = await pdf.getPage(pageNumber);
          const viewport = page.getViewport({ scale: 1 });

          const canvas = document.createElement("canvas");
          const context = canvas.getContext("2d");

          if (!context) continue;

          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);

          await page.render({
            canvas,
            canvasContext: context,
            viewport,
          }).promise;

          if (!cancelled) {
            rendered.current.add(pageNumber);
            const image = canvas.toDataURL("image/jpeg", 0.85);
            setPageImages((previous) => ({
              ...previous,
              [pageNumber]: image,
            }));
          }
        }
      } catch (err) {
        if (!cancelled) { console.error("Page render error:", err); setError("Page unavailable"); }
      }
    }

    loadPages();

    return () => {
      cancelled = true;
    };
  }, [book, pageCount, currentPage]);

  function nextPage() {
    bookRef.current?.pageFlip()?.flipNext();
  }

  function previousPage() {
    bookRef.current?.pageFlip()?.flipPrev();
  }

const flipToRequestedPage = useCallback(
  (pageNumber: number) => {
    if (pageNumber < 1 || pageNumber > pageCount) return;

    const flipBook = bookRef.current?.pageFlip();

    if (!flipBook) return;

    const targetIndex = pageNumber - 1;

    // Jump directly to the requested page.
    flipBook.turnToPage(targetIndex);

    // Keep the page counter synchronized.
    setCurrentPage(flipBook.getCurrentPageIndex());
  },
  [pageCount]
);

  return {
    bookRef,
    pageCount,
    currentPage,
    pageImages,
    error, retry: () => {
      setError(""); setBook(undefined); setPageImages({}); setCurrentPage(0);
      rendered.current.clear(); setAttempt(n => n+1);
    },
    nextPage,
    previousPage,
    flipToRequestedPage,
    onFlip: setCurrentPage,
  };
}
