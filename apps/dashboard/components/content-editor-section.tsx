"use client";
import { useRef, type ReactNode } from "react";
import { message } from "@bubbles/locale/merchant-messages";

export function ContentEditorSection({
  id,
  title,
  image,
  description,
  locale,
  children,
}: {
  id: string;
  title: string;
  image: string;
  description?: ReactNode;
  locale: "en" | "ar" | "tr";
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => dialog.current?.close();
  return (
    <section
      id={`content-${id}`}
      className="m-content-section"
      tabIndex={-1}
      aria-labelledby={`heading-${id}`}
    >
      <header className="m-content-section-heading">
        <h2 id={`heading-${id}`}>{title}</h2>
        {description && <p>{description}</p>}
      </header>
      <div className="m-content-section-layout">
        <figure className="m-content-guide">
          <img
            src={`/content-guides/${image}.webp`}
            width={1264}
            height={848}
            loading="lazy"
            decoding="async"
            alt={message(locale, "contentGuideAlt", { title })}
          />
          <figcaption>
            <span>{message(locale, "contentGuideCaption")}</span>
            <button
              ref={trigger}
              type="button"
              aria-haspopup="dialog"
              onClick={() => dialog.current?.showModal()}
            >
              {message(locale, "contentGuideEnlarge")}
            </button>
          </figcaption>
        </figure>
        <div className="m-content-section-fields">{children}</div>
      </div>
      <dialog
        ref={dialog}
        className="m-content-guide-dialog"
        aria-labelledby={`guide-title-${id}`}
        onClose={() => trigger.current?.focus()}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="m-content-guide-dialog-header">
          <h2 id={`guide-title-${id}`}>{title}</h2>
          <button type="button" onClick={close} autoFocus>
            {message(locale, "contentGuideClose")}
          </button>
        </div>
        <p>{message(locale, "contentGuideCaption")}</p>
        <div className="m-content-guide-zoom">
          <img
            src={`/content-guides/${image}.webp`}
            width={1264}
            height={848}
            loading="lazy"
            decoding="async"
            alt={message(locale, "contentGuideAlt", { title })}
          />
        </div>
      </dialog>
    </section>
  );
}
