import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

export default function GalleryLightbox({ items, index, onChange, onClose }) {
  const closeRef = useRef(null);
  const item = items[index];

  useEffect(() => {
    if (!item) return undefined;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKey = (event) => {
      if (event.key === "Escape") onClose();
      if (event.key === "Tab") {
        const buttons=[...closeRef.current?.closest('[role="dialog"]').querySelectorAll('button')||[]];
        if(event.shiftKey && document.activeElement===buttons[0]){event.preventDefault();buttons.at(-1)?.focus();}
        else if(!event.shiftKey && document.activeElement===buttons.at(-1)){event.preventDefault();buttons[0]?.focus();}
      }
      if (event.key === "ArrowRight") onChange((index + 1) % items.length);
      if (event.key === "ArrowLeft") onChange((index - 1 + items.length) % items.length);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
      previousFocus?.focus();
    };
  }, [index, item, items.length, onChange, onClose]);

  if (!item) return null;

  
  
  
  const portalTarget =
    (typeof document !== "undefined" && document.querySelector(".site-shell")) ||
    (typeof document !== "undefined" ? document.body : null);
  if (!portalTarget) return null;

  return createPortal(
    <div
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`${item.title} - image ${index + 1} of ${items.length}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="lightbox-card">
        <div className="lightbox-top">
          <div>
            <span>{item.category || "Gallery"}</span>
            <strong>{item.title}</strong>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close gallery">
            <X size={20} strokeWidth={1.3} />
          </button>
        </div>

        <figure className="lightbox-figure">
          <img src={item.src} alt={item.title} />
          <figcaption>
            <span>{item.title}</span>
            <span>
              {String(index + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}
            </span>
          </figcaption>
        </figure>
      </div>

      <button
        type="button"
        className="lightbox-nav is-prev"
        aria-label="Previous image"
        onClick={() => onChange((index - 1 + items.length) % items.length)}
      >
        <ChevronLeft size={24} strokeWidth={1.2} />
      </button>

      <button
        type="button"
        className="lightbox-nav is-next"
        aria-label="Next image"
        onClick={() => onChange((index + 1) % items.length)}
      >
        <ChevronRight size={24} strokeWidth={1.2} />
      </button>
    </div>,
    portalTarget,
  );
}
