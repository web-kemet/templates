"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
export function Submit({
  children,
  label,
  className,
  disabled = false,
}: {
  children: React.ReactNode;
  label?: string;
  className?: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      aria-label={label}
      className={className}
      aria-busy={pending}
    >
      {pending ? "…" : children}
    </button>
  );
}
export function StorySlider({ ar }: { ar: boolean }) {
  const [index, setIndex] = useState(0);
  const slides = ar
    ? [
        [
          "هوية bubbles",
          "ألوان هادئة وأشكال بسيطة من مجموعة bubbles. تصفّح الصابون واختر ما يناسب روتينك اليومي.",
        ],
        [
          "تفاصيل تستحقّ العناية",
          "يمكنك استكشاف كتالوج التطوير وإضافة المنتجات إلى سلة Medusa. الدفع الإلكتروني غير متاح بعد.",
        ],
        [
          "مساحة لعلامتك",
          "هذا المحتوى تحريري توضيحي، وليس شهادات عملاء أو ادعاءات عن منتجات نهائية.",
        ],
      ]
    : [
        [
          "Meet bubbles",
          "Quiet colors and simple shapes from the bubbles collection. Browse the soaps and find a place for them in your daily routine.",
        ],
        [
          "The everyday details",
          "Explore the development catalog and add products to a Medusa cart. Online payment is not available yet.",
        ],
        [
          "Room for your brand",
          "This is editorial preview content, not customer testimonials or claims about finished products.",
        ],
      ];
  return (
    <section className="f-section f-stories">
      <div className="f-container">
        <h2>{ar ? "من عالم bubbles" : "From the world of bubbles"}</h2>
        <div className="f-story-controls">
          <button
            aria-label={ar ? "السابق" : "Previous story"}
            onClick={() => setIndex((index + 2) % 3)}
          >
            ←
          </button>
          <div aria-live="polite">
            <p className="f-quote">“{slides[index][1]}”</p>
            <strong>{slides[index][0]}</strong>
            <p>{ar ? "محتوى تحريري توضيحي" : "Preview editorial"}</p>
          </div>
          <button
            aria-label={ar ? "التالي" : "Next story"}
            onClick={() => setIndex((index + 1) % 3)}
          >
            →
          </button>
        </div>
        <div className="f-dots">
          {slides.map((s, i) => (
            <button
              key={s[0]}
              aria-label={`${ar ? "الشريحة" : "Slide"} ${i + 1}`}
              aria-pressed={index === i}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
