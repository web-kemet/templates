"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Pause, Play, ChevronLeft, ChevronRight } from "@bubbles/ui";
const image = (name: string) => `/bubbles/${name}.webp`;
const scene = (name: string) => `/bubbles/scenes/${name}.webp`;
export const brandProducts = [
  {
    name: "Honey + musk",
    ar: "عسل + مسك",
    src: image("honey"),
    background: scene("honey-pot-on-yellow-background"),
  },
  {
    name: "Aloe vera",
    ar: "ألوفيرا",
    src: image("aloe-vera"),
    background: scene("aloever-on-white-background"),
  },
  {
    name: "Lavender",
    ar: "لافندر",
    src: image("lavender"),
    background: scene("lavander-field"),
  },
  {
    name: "Strawberry",
    ar: "فراولة",
    src: image("strawberry"),
    background: scene("piled-strawberry"),
  },
  {
    name: "Coffee",
    ar: "قهوة",
    src: image("coffee"),
    background: scene("coffee-beans-full"),
  },
  {
    name: "Charcoal + musk",
    ar: "فحم + مسك",
    src: image("musk-charcoal"),
    background: scene("diagonal-coal-piled-on-white-background"),
  },
];
export type ShowcaseProduct = {
  handle?: string;
  targetAvailable?: boolean;
  name: string;
  ar: string;
  src: string;
  background: string;
  heroSrc?: string;
  alt?: string;
  altAr?: string;
};
function useReducedMotion() {
  // Start still until browser preference is known; the server and first client render agree.
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return reduced;
}
export function HeroMedia({
  ar,
  enabled,
  children,
  products,
}: {
  ar: boolean;
  enabled: boolean;
  children: ReactNode;
  products?: ShowcaseProduct[];
}) {
  const heroSlides = useMemo(
    () =>
      (products || brandProducts).map((p: ShowcaseProduct, i) => ({
        backgroundImage: { src: p.background, alt: "" },
        productImage: {
          src:
            p.heroSrc || (i === 0 && !products ? image("hero-honey") : p.src),
          alt: p.alt || p.name,
          altAr: p.altAr || p.ar,
        },
        name: p.name,
        ar: p.ar,
      })),
    [products],
  );
  const [position, setActive] = useState(0),
    [paused, setPaused] = useState(false),
    [hover, setHover] = useState(false),
    [focused, setFocused] = useState(false),
    [ready, setReady] = useState(false);
  const active = position % heroSlides.length;
  const root = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const loads = heroSlides
      .flatMap((s) => [s.backgroundImage.src, s.productImage.src])
      .map(
        (src) =>
          new Promise<void>((resolve) => {
            const im = new Image();
            im.onload = im.onerror = () => resolve();
            im.src = src;
          }),
      );
    Promise.all(loads).then(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [enabled, heroSlides]);
  useEffect(() => {
    if (!enabled || !ready || reduced || paused || hover || focused) return;
    const timer = setInterval(() => {
      if (!document.hidden) setActive((i) => (i + 1) % heroSlides.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [enabled, ready, reduced, paused, hover, focused, active]);
  useEffect(() => {
    const el = root.current;
    if (!enabled || !el || reduced) {
      el?.style.setProperty("--hero-scroll", "0px");
      return;
    }
    let raf = 0,
      current = 0,
      target = 0;
    const paint = () => {
      current += (target - current) * 0.14;
      el.style.setProperty("--hero-scroll", `${current}px`);
      raf = Math.abs(target - current) > 0.1 ? requestAnimationFrame(paint) : 0;
    };
    const update = () => {
      const rect = el.getBoundingClientRect();
      target = Math.max(0, Math.min(-rect.top, rect.height));
      if (!raf) raf = requestAnimationFrame(paint);
    };
    update();
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    return () => {
      removeEventListener("scroll", update);
      removeEventListener("resize", update);
      cancelAnimationFrame(raf);
    };
  }, [enabled, reduced]);
  return (
    <section
      ref={root}
      className={`f-hero ${enabled ? "f-hero-image f-paired-hero" : ""}`}
      aria-label={
        enabled ? (ar ? "مجموعة المنتجات" : "Product collection") : undefined
      }
      aria-roledescription={
        enabled ? (ar ? "عرض شرائح" : "carousel") : undefined
      }
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node))
          setFocused(false);
      }}
    >
      {enabled && (
        <>
          <div className="f-hero-backgrounds" aria-hidden="true">
            {heroSlides.map((s, i) => (
              <img
                key={i}
                src={s.backgroundImage.src}
                alt={s.backgroundImage.alt}
                fetchPriority={i === 0 ? "high" : "low"}
                loading={i === 0 ? "eager" : "lazy"}
                decoding="async"
                data-active={active === i}
              />
            ))}
          </div>
          <div className="f-hero-scrim" />
        </>
      )}
      <div className="f-container f-hero-grid">
        {children}
        {enabled && (
          <div className="f-hero-art">
            <div className="f-hero-products">
              {heroSlides.map((s, i) => (
                <img
                  key={i}
                  src={s.productImage.src}
                  alt={
                    active === i
                      ? ar
                        ? s.productImage.altAr
                        : s.productImage.alt
                      : ""
                  }
                  aria-hidden={active !== i}
                  fetchPriority={i === 0 ? "high" : "low"}
                  loading={i === 0 ? "eager" : "lazy"}
                  decoding="async"
                  data-active={active === i}
                />
              ))}
            </div>
          </div>
        )}
      </div>
      {enabled && (
        <div className="f-container f-hero-controls">
          <div
            className="f-slide-dots"
            aria-label={ar ? "اختيار الشريحة" : "Choose slide"}
          >
            {heroSlides.map((s, i) => (
              <button
                key={i}
                type="button"
                aria-label={`${ar ? "عرض" : "Show"} ${ar ? s.ar : s.name}${i === 0 ? (ar ? " — البداية" : " — opening") : ""}`}
                aria-current={active === i ? "true" : undefined}
                onClick={() => setActive(i)}
              />
            ))}
          </div>
          <button
            type="button"
            className="f-motion-toggle"
            aria-label={
              paused
                ? ar
                  ? "تشغيل العرض التلقائي"
                  : "Play slideshow"
                : ar
                  ? "إيقاف العرض التلقائي"
                  : "Pause slideshow"
            }
            aria-pressed={paused}
            disabled={reduced}
            onClick={() => setPaused(!paused)}
          >
            {paused || reduced ? <Play size={16} /> : <Pause size={16} />}
          </button>
        </div>
      )}
    </section>
  );
}
const defaultProducts = brandProducts;
export function ProductSwiper({
  ar,
  products,
}: {
  ar: boolean;
  products?: ShowcaseProduct[];
}) {
  const brandProducts: ShowcaseProduct[] = products || defaultProducts;
  const [position, setIndex] = useState(0);
  const index = position % brandProducts.length;
  const start = useRef<{ x: number; y: number } | null>(null);
  const move = (delta: number) =>
    setIndex((i) => (i + delta + brandProducts.length) % brandProducts.length);
  return (
    <section
      className="f-section f-product-swiper"
      aria-roledescription={ar ? "عرض شرائح" : "carousel"}
      aria-label={ar ? "مجموعة الصابون" : "Soap collection"}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          move(ar ? -1 : 1);
        }
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          move(ar ? 1 : -1);
        }
      }}
    >
      <div className="f-container">
        <header className="f-showcase-heading">
          <div>
            <p className="f-showcase-eyebrow">
              {ar ? "مجموعة المنتجات" : "The collection"}
            </p>
            <h2>{ar ? "منتجاتنا" : "Our products"}</h2>
          </div>
          <p className="f-showcase-count" aria-live="polite">
            <span>{String(index + 1).padStart(2, "0")}</span>
            <span aria-hidden="true"> / </span>
            <span>06</span>
          </p>
        </header>
        <div
          className="f-product-stage"
          onPointerDown={(e) => {
            if (
              e.pointerType === "mouse" &&
              !(e.target as HTMLElement).closest("a,button,p,h1,h2,h3,li,span")
            ) {
              start.current = { x: e.clientX, y: e.clientY };
              e.currentTarget.setPointerCapture(e.pointerId);
            }
          }}
          onPointerUp={(e) => {
            if (e.pointerType !== "mouse" || !start.current) return;
            const dx = e.clientX - start.current.x,
              dy = e.clientY - start.current.y;
            start.current = null;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy))
              move((dx < 0 ? 1 : -1) * (ar ? -1 : 1));
          }}
          onPointerCancel={() => {
            start.current = null;
          }}
          onTouchStart={(e) => {
            start.current = {
              x: e.changedTouches[0].clientX,
              y: e.changedTouches[0].clientY,
            };
          }}
          onTouchEnd={(e) => {
            if (!start.current) return;
            const dx = e.changedTouches[0].clientX - start.current.x,
              dy = e.changedTouches[0].clientY - start.current.y;
            start.current = null;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy))
              move((dx < 0 ? 1 : -1) * (ar ? -1 : 1));
          }}
        >
          <div className="f-showcase-identity" aria-live="polite">
            <p>{ar ? "المنتجات" : "Products"}</p>
            <h3 className="f-product-corner">
              {ar ? brandProducts[index].ar : brandProducts[index].name}
            </h3>
            <a
              className="f-showcase-link"
              aria-disabled={
                brandProducts[index].targetAvailable === false || undefined
              }
              href={
                brandProducts[index].targetAvailable === false
                  ? undefined
                  : brandProducts[index].handle
                    ? `/${ar ? "ar" : "en"}/products/${encodeURIComponent(brandProducts[index].handle!)}`
                    : `/${ar ? "ar" : "en"}/shop?q=${encodeURIComponent(brandProducts[index].name.split(" +")[0])}`
              }
            >
              {brandProducts[index].targetAvailable === false
                ? ar
                  ? "المنتج غير متاح"
                  : "Product unavailable"
                : brandProducts[index].handle
                  ? ar
                    ? "عرض المنتج"
                    : "View product"
                  : ar
                    ? "استكشف المجموعة"
                    : "Explore the collection"}
              <span aria-hidden="true">{ar ? "↖" : "↗"}</span>
            </a>
          </div>
          <div className="f-showcase-images">
            {brandProducts.map((p, i) => (
              <img
                key={i}
                src={p.src}
                alt={
                  index === i ? (ar ? p.altAr || p.ar : p.alt || p.name) : ""
                }
                aria-hidden={index !== i}
                data-active={index === i}
                loading="lazy"
                decoding="async"
              />
            ))}
          </div>
          <div className="f-showcase-next" aria-hidden="true">
            <img
              src={brandProducts[(index + 1) % brandProducts.length].src}
              alt=""
              loading="lazy"
            />
            <span>{ar ? "التالي" : "Up next"}</span>
          </div>
        </div>
        <nav
          className="f-showcase-product-nav"
          aria-label={ar ? "اختيار المنتج" : "Choose a product"}
        >
          {brandProducts.map((p, i) => (
            <button
              type="button"
              key={i}
              onClick={() => setIndex(i)}
              aria-current={index === i ? "true" : undefined}
            >
              <span className="f-product-nav-number">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span>{ar ? p.ar : p.name}</span>
            </button>
          ))}
        </nav>
        <div className="f-showcase-controls">
          <button
            type="button"
            onClick={() => move(-1)}
            aria-label={ar ? "المنتج السابق" : "Previous product"}
          >
            {ar ? <ChevronRight /> : <ChevronLeft />}
          </button>
          <div className="f-slide-dots">
            {brandProducts.map((p, i) => (
              <button
                key={i}
                type="button"
                aria-label={`${ar ? "عرض" : "Show"} ${ar ? p.ar : p.name}`}
                aria-current={i === index ? "true" : undefined}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => move(1)}
            aria-label={ar ? "المنتج التالي" : "Next product"}
          >
            {ar ? <ChevronLeft /> : <ChevronRight />}
          </button>
        </div>
      </div>
    </section>
  );
}
