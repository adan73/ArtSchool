
import { useCallback, useEffect, useRef, useState } from "react";
import type HTMLFlipBook from "react-pageflip";
import { pdfjs } from "react-pdf";

type FlipBookInstance = React.ElementRef<typeof HTMLFlipBook>;

export default function useFlipBookLogic(pdfUrl: string) {
  const bookRef = useRef<FlipBookInstance>(null);

  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const [pageImages, setPageImages] = useState<Record<number, string>>({});
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const loadingTask = pdfjs.getDocument({ url: pdfUrl });

    setPageCount(0);
    setCurrentPage(0);
    setPageImages({});
    setError("");

    loadingTask.promise
      .then((document) => {
        if (cancelled) return;      
        setPageCount(document.numPages);
      })
      .catch((err) => {
        if (!cancelled) {
          console.error("PDF load error:", err);
          setError("Could not load exhibition PDF.");
        }
      });

    return () => {
      cancelled = true;
      loadingTask.destroy();
    };
  }, [pdfUrl]);

  useEffect(() => {
    if (!pageCount) return;

    let cancelled = false;

    async function loadPages() {
      const loadingTask = pdfjs.getDocument({ url: pdfUrl });

      try {
        const pdf = await loadingTask.promise;

        const start = Math.max(1, currentPage - 2);
        const end = Math.min(pageCount, currentPage + 7);

        for (let pageNumber = start; pageNumber <= end; pageNumber++) {
          if (cancelled) break;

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
            const image = canvas.toDataURL("image/jpeg", 0.85);
            setPageImages((previous) => ({
              ...previous,
              [pageNumber]: image,
            }));
          }
        }
      } catch (err) {
        if (!cancelled) console.error("Page render error:", err);
      }
    }

    loadPages();

    return () => {
      cancelled = true;
    };
  }, [pdfUrl, pageCount, currentPage]);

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
    error,
    nextPage,
    previousPage,
    flipToRequestedPage,
    onFlip: setCurrentPage,
  };
}
