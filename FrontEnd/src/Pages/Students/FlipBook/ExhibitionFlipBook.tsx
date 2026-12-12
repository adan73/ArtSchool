
import { forwardRef, useEffect } from "react";
import type { HTMLAttributes } from "react";
import HTMLFlipBook from "react-pageflip";
import { pdfjs } from "react-pdf";

import useFlipBookLogic from "./useFlipBookLogic";
import "./ExhibitionFlipBook.css";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

type Props = {
  pdfUrl: string;
  title: string;
  requestedPage?: number;
  pageRequestId?: number;
};

type BookPageProps = HTMLAttributes<HTMLDivElement> & {
  pageNumber: number;
  image?: string;
};

const BookPage = forwardRef<HTMLDivElement, BookPageProps>(
  ({ pageNumber, image, ...props }, ref) => (
    <div {...props} ref={ref} className="flipbook-page">
      {image ? (
        <img
          src={image}
          alt={`Exhibition catalog page ${pageNumber}`}
          className="flipbook-image"
          draggable={false}
        />
      ) : (
        <div className="flipbook-page-placeholder">
          Loading page {pageNumber}...
        </div>
      )}

      <span className="flipbook-page-number">{pageNumber}</span>
    </div>
  )
);

BookPage.displayName = "BookPage";

export default function ExhibitionFlipBook({
  pdfUrl,
  requestedPage,
    pageRequestId,

}: Props) {
  const {
  bookRef,
  pageCount,
  currentPage,
  pageImages,
  error,
  flipToRequestedPage,
  nextPage,
  previousPage,
  onFlip,
} = useFlipBookLogic(pdfUrl);

useEffect(() => {
  if (!pageRequestId || !requestedPage || pageCount === 0) {
    return;
  }

  flipToRequestedPage(requestedPage);
}, [
  pageRequestId,
  requestedPage,
  pageCount,
  flipToRequestedPage,
]);

  if (error) {
    return <p role="alert">{error}</p>;
  }

  if (!pageCount) {
    return <p className="flipbook-status">Loading exhibition book...</p>;
  }
  return (
    <div className="exhibition-flipbook">
      <div className="flipbook-stage">
        <HTMLFlipBook
          ref={bookRef}
          width={400}
          height={400}
          size="stretch"
          minWidth={220}
          maxWidth={400}
          minHeight={220}
          maxHeight={400}
          drawShadow={true}
          flippingTime={850}
          usePortrait={true}
          startZIndex={0}
          autoSize={true}
          maxShadowOpacity={0.4}
          showCover={true}
          mobileScrollSupport={true}
          clickEventForward={true}
          useMouseEvents={true}
          swipeDistance={30}
          showPageCorners={true}
          disableFlipByClick={false}
          onFlip={(event) => onFlip(event.data)}
          className="flipbook-book"
          style={{}}
          startPage={0}
        >
          {Array.from({ length: pageCount }, (_, index) => (
            <BookPage
              key={index + 1}
              pageNumber={index + 1}
              image={pageImages[index + 1]}
            />
          ))}
        </HTMLFlipBook>
      </div>

      <div className="flipbook-controls">
        <button
          type="button"
          onClick={previousPage}
          disabled={currentPage === 0}
        >
          ‹ Previous
        </button>

        <span>
          Page {currentPage + 1} of {pageCount}
        </span>

        <button
          type="button"
          onClick={nextPage}
          disabled={currentPage >= pageCount - 1}
        >
          Next ›
        </button>
      </div>

      <div className="flipbook-footer">
        <p>Click or drag a page corner to turn the page.</p>
        <a href={pdfUrl} target="_blank" rel="noreferrer">
          Open original PDF ↗
        </a>
      </div>
    </div>
  );
}
