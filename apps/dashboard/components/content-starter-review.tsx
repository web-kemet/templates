"use client";

import { useState } from "react";
import { starterCopySuggestions } from "@bubbles/locale/content-starter-copy";

export function ContentStarterReview({
  values,
  locale,
  disabled,
  onApply,
}: {
  values: Record<string, string>;
  locale: "en" | "ar" | "tr";
  disabled?: boolean;
  onApply: (field: string, expected: string) => void;
}) {
  const [reviewNote, setReviewNote] = useState(false);
  const suggestions = starterCopySuggestions(values);
  const words = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  return (
    <>
      {suggestions.length > 0 && (
        <section
          className="m-starter-review"
          aria-label={words(
            "Review starter wording",
            "مراجعة النصوص الأولية",
            "Başlangıç metinlerini gözden geçirin",
          )}
        >
          <details>
            <summary>
              {words(
                "Review starter wording",
                "مراجعة النصوص الأولية",
                "Başlangıç metinlerini gözden geçirin",
              )}{" "}
              ({suggestions.length})
            </summary>
            <p>
              {words(
                "Some fields still contain older starter wording. Review each suggestion before using it. Your own wording and policy documents are not replaced. Changes stay in this form until you save or publish.",
                "لا تزال بعض الحقول تحتوي على نصوص أولية قديمة. راجع كل اقتراح قبل استخدامه. لا يتم استبدال نصوصك الخاصة أو وثائق السياسات. تبقى التعديلات في هذا النموذج حتى تحفظها أو تنشرها.",
                "Bazı alanlarda eski başlangıç metinleri bulunuyor. Kullanmadan önce her öneriyi inceleyin. Kendi metinleriniz ve politika belgeleriniz değiştirilmez. Değişiklikler kaydedene veya yayımlayana kadar bu formda kalır.",
              )}
            </p>
            {suggestions.map((suggestion) => (
              <article
                key={suggestion.field}
                data-starter-field={suggestion.field}
              >
                <h3>
                  {
                    suggestion.label[
                      locale === "tr" ? 2 : locale === "ar" ? 1 : 0
                    ]
                  }{" "}
                  — {suggestion.language === "ar" ? "العربية" : "English"}
                </h3>
                <p>
                  <strong>
                    {words("Current wording", "النص الحالي", "Mevcut metin")}
                  </strong>
                </p>
                <blockquote dir={suggestion.language === "ar" ? "rtl" : "ltr"}>
                  {suggestion.previous}
                </blockquote>
                <p>
                  <strong>
                    {words(
                      "Suggested wording",
                      "النص المقترح",
                      "Önerilen metin",
                    )}
                  </strong>
                </p>
                <blockquote dir={suggestion.language === "ar" ? "rtl" : "ltr"}>
                  {suggestion.replacement ||
                    words(
                      "Remove this footer note.",
                      "إزالة ملاحظة التذييل هذه.",
                      "Bu alt bilgi notunu kaldırın.",
                    )}
                </blockquote>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onApply(suggestion.field, suggestion.previous);
                    setReviewNote(true);
                    requestAnimationFrame(() =>
                      document
                        .getElementById(
                          `text-${suggestion.field.replace(/_(en|ar)$/, "-$1")}`,
                        )
                        ?.focus(),
                    );
                  }}
                >
                  {words(
                    "Use this wording",
                    "استخدام هذا النص",
                    "Bu metni kullan",
                  )}
                </button>
              </article>
            ))}
          </details>
        </section>
      )}
      {reviewNote && (
        <p role="status">
          {words(
            "Review the selected field. Save or publish when you are ready; previewing alone does not save it.",
            "راجع الحقل المحدد، ثم احفظ أو انشر عندما تكون جاهزًا؛ المعاينة وحدها لا تحفظه.",
            "Seçtiğiniz alanı inceleyin. Hazır olduğunuzda kaydedin veya yayımlayın; yalnızca önizleme yapmak kaydetmez.",
          )}
        </p>
      )}
    </>
  );
}
