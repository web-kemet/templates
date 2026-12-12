"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

const SHOW_DELAY = 120;
const MAX_WAIT = 8000;

/** Images outside the viewport, hidden slides and lazy content never gate a page. */
function visibleImage(image: HTMLImageElement) {
  const rect = image.getBoundingClientRect();
  if (
    rect.width <= 0 ||
    rect.height <= 0 ||
    rect.bottom <= 0 ||
    rect.right <= 0 ||
    rect.top >= innerHeight ||
    rect.left >= innerWidth
  )
    return false;
  for (let el: Element | null = image; el; el = el.parentElement) {
    const style = getComputedStyle(el);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      Number(style.opacity) === 0 ||
      (el.getAttribute("aria-hidden") === "true" &&
        !el.classList.contains("f-hero-backgrounds"))
    )
      return false;
  }
  return true;
}

export function PageImageLoader({ ar }: { ar: boolean }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [visible, setVisible] = useState(false);
  const dismiss = useRef<() => void>(() => {});
  useEffect(() => {
    let disposed = false;
    let finished = false;
    let showTimer: ReturnType<typeof setTimeout> | undefined;
    let limitTimer: ReturnType<typeof setTimeout> | undefined;
    let scanFrame = 0;
    let collecting = true;
    const pending = new Set<HTMLImageElement>();
    const cleanups: (() => void)[] = [];
    setVisible(false);
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(showTimer);
      clearTimeout(limitTimer);
      observer.disconnect();
      cleanups.forEach((clean) => clean());
      if (!disposed) setVisible(false);
    };
    dismiss.current = finish;
    const track = (image: HTMLImageElement) => {
      // Complete includes failed images: an error must never strand the visitor.
      if (image.complete || pending.has(image) || !visibleImage(image)) return;
      pending.add(image);
      const settled = () => {
        pending.delete(image);
        image.removeEventListener("load", settled);
        image.removeEventListener("error", settled);
        if (!collecting && pending.size === 0) finish();
      };
      image.addEventListener("load", settled);
      image.addEventListener("error", settled);
      cleanups.push(() => {
        image.removeEventListener("load", settled);
        image.removeEventListener("error", settled);
      });
      // Account for a load completing between inspection and listener registration.
      if (image.complete) settled();
    };
    const scan = () => {
      if (finished || disposed) return;
      document.querySelectorAll<HTMLImageElement>("img").forEach(track);
    };
    const observer = new MutationObserver(() => {
      if (collecting) scan();
    });
    // Wait for the route's committed DOM, not an arbitrary loading duration.
    scanFrame = requestAnimationFrame(() => {
      observer.observe(document.body, { childList: true, subtree: true });
      scan();
      collecting = false;
      if (!pending.size) {
        finish();
        return;
      }
      showTimer = setTimeout(() => {
        if (!disposed && !finished) setVisible(true);
      }, SHOW_DELAY);
      limitTimer = setTimeout(finish, MAX_WAIT);
    });
    return () => {
      disposed = true;
      cancelAnimationFrame(scanFrame);
      finish();
    };
  }, [pathname, search]);

  // A dismissible, non-blocking panel: no focus trap, scroll lock or minimum dwell time.
  if (!visible) return null;
  return (
    <aside
      className="b-image-loader"
      aria-label={ar ? "تحميل صور الصفحة" : "Page image loading"}
    >
      <div className="b-image-loader-symbol" aria-hidden="true">
        <span />
        <span />
      </div>
      <div>
        <p role="status">{ar ? "جارٍ تحميل الصور…" : "Loading images…"}</p>
        <button type="button" onClick={() => dismiss.current()}>
          {ar ? "إخفاء" : "Dismiss"}
        </button>
      </div>
    </aside>
  );
}
