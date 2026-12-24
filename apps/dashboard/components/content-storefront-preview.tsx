"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { renderContentPreview } from "../lib/content-preview-actions";
import "../../storefront/app/furni.css";

type Locale = "en" | "ar" | "tr";
export function ContentStorefrontPreview({
  locale,
  disabled,
  previewAction,
}: {
  locale: Locale;
  disabled?: boolean;
  previewAction: typeof renderContentPreview;
}) {
  const words = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement | null>(null);
  const generation = useRef(0);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [view, setView] = useState<ReactNode>(null);
  const [frameMounted, setFrameMounted] = useState(false);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [page, setPage] = useState("");
  const [language, setLanguage] = useState<"en" | "ar">(
    locale === "ar" ? "ar" : "en",
  );
  const [width, setWidth] = useState("1280");
  useEffect(() => {
    if (!target) return;
    target.ownerDocument.documentElement.lang = language;
    target.ownerDocument.documentElement.dir =
      language === "ar" ? "rtl" : "ltr";
  }, [target, language]);

  const load = async (nextPage = page, nextLanguage = language) => {
    if (!form.current || busy) return;
    const request = ++generation.current;
    setBusy(true);
    setError(false);
    setView(null);
    const data = new FormData(form.current);
    data.set("_preview_page", nextPage);
    data.set("_preview_language", nextLanguage);
    try {
      const result = await previewAction(data);
      if (request !== generation.current) return;
      if (result.error) setError(true);
      else {
        setView(result.view);
        setFrameMounted(true);
      }
    } catch {
      if (request === generation.current) setError(true);
    } finally {
      if (request === generation.current) setBusy(false);
    }
  };
  const title = words(
    "Preview current edits",
    "معاينة التعديلات الحالية",
    "Geçerli düzenlemeleri önizle",
  );
  return (
    <>
      <button
        type="button"
        ref={trigger}
        disabled={disabled || !ready}
        aria-haspopup="dialog"
        onClick={() => {
          form.current = trigger.current?.closest("form") || null;
          dialog.current?.showModal();
          void load();
        }}
      >
        {title}
      </button>
      <dialog
        className="m-storefront-preview"
        ref={dialog}
        aria-labelledby="storefront-preview-title"
        onClose={() => {
          generation.current++;
          setBusy(false);
          setView(null);
          setError(false);
          trigger.current?.focus();
        }}
      >
        <header>
          <h2 id="storefront-preview-title">{title}</h2>
          <button
            type="button"
            autoFocus
            onClick={() => dialog.current?.close()}
          >
            {words("Close", "إغلاق", "Kapat")}
          </button>
        </header>
        <p>
          {words(
            "Private, read-only view of your current edits using the store layout. Nothing is saved or published. Refresh to include further edits. Shopping and links are disabled.",
            "معاينة خاصة للقراءة فقط لتعديلاتك الحالية بتصميم المتجر. لا يتم حفظ أو نشر أي شيء. حدّث المعاينة لإظهار التعديلات اللاحقة. التسوق والروابط معطّلة.",
            "Geçerli düzenlemelerinizin mağaza düzenindeki özel, salt okunur görünümü. Hiçbir şey kaydedilmez veya yayımlanmaz. Sonraki düzenlemeleri görmek için yenileyin. Alışveriş ve bağlantılar devre dışıdır.",
          )}
        </p>
        {locale === "tr" && (
          <p>
            Mağaza içeriği İngilizce ve Arapça olarak önizlenebilir; Türkçe
            mağaza içeriği oluşturulmaz.
          </p>
        )}
        <div className="m-storefront-preview-controls">
          <label>
            {words("Page", "الصفحة", "Sayfa")}
            <select
              aria-label={words("Page", "الصفحة", "Sayfa")}
              value={page}
              disabled={busy}
              onChange={(e) => {
                setPage(e.target.value);
                void load(e.target.value, language);
              }}
            >
              {[
                ["", words("Home", "الرئيسية", "Ana sayfa")],
                ["shop", words("Shop", "المتجر", "Mağaza")],
                ["about", words("About us", "من نحن", "Hakkımızda")],
                ["contact", words("Contact", "اتصل بنا", "İletişim")],
                [
                  "privacy",
                  words(
                    "Privacy policy",
                    "سياسة الخصوصية",
                    "Gizlilik politikası",
                  ),
                ],
                ["terms", words("Terms", "الشروط", "Koşullar")],
                [
                  "shipping",
                  words("Shipping policy", "سياسة الشحن", "Kargo politikası"),
                ],
                [
                  "returns",
                  words("Returns policy", "سياسة الإرجاع", "İade politikası"),
                ],
              ].map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            {words("Content language", "لغة المحتوى", "İçerik dili")}
            <select
              aria-label={words(
                "Content language",
                "لغة المحتوى",
                "İçerik dili",
              )}
              value={language}
              disabled={busy}
              onChange={(e) => {
                const value = e.target.value as "en" | "ar";
                setLanguage(value);
                void load(page, value);
              }}
            >
              <option value="en">English</option>
              <option value="ar">العربية</option>
            </select>
          </label>
          <label>
            {words("Screen size", "حجم الشاشة", "Ekran boyutu")}
            <select value={width} onChange={(e) => setWidth(e.target.value)}>
              <option value="1280">
                {words("Desktop", "كمبيوتر", "Masaüstü")} — 1280px
              </option>
              <option value="390">
                {words("Mobile", "هاتف", "Mobil")} — 390px
              </option>
            </select>
          </label>
          <button type="button" disabled={busy} onClick={() => void load()}>
            {words("Refresh preview", "تحديث المعاينة", "Önizlemeyi yenile")}
          </button>
        </div>
        {busy && (
          <p role="status">
            {words(
              "Loading preview…",
              "جارٍ تحميل المعاينة…",
              "Önizleme yükleniyor…",
            )}
          </p>
        )}
        {error && (
          <p role="alert">
            {words(
              "Preview unavailable. Check the content fields and try again. Your edits have not been saved or published.",
              "المعاينة غير متاحة. راجع حقول المحتوى وحاول مجددًا. لم يتم حفظ أو نشر تعديلاتك.",
              "Önizleme kullanılamıyor. İçerik alanlarını kontrol edip tekrar deneyin. Düzenlemeleriniz kaydedilmedi veya yayımlanmadı.",
            )}
          </p>
        )}
        {frameMounted && (
          <div className="m-storefront-preview-viewport" hidden={!view}>
            <iframe
              title={title}
              sandbox="allow-same-origin"
              referrerPolicy="no-referrer"
              style={{ width: Number(width) }}
              srcDoc={
                '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}html{color-scheme:light}</style></head><body></body></html>'
              }
              onLoad={(e) => {
                const doc = e.currentTarget.contentDocument;
                if (!doc || doc.documentElement.dataset.previewInitialized)
                  return;
                doc.documentElement.dataset.previewInitialized = "true";
                for (const style of document.head.querySelectorAll(
                  'link[rel="stylesheet"], style',
                ))
                  doc.head.append(style.cloneNode(true));
                setTarget(doc.body);
              }}
            />
            {target && view && createPortal(view, target)}
          </div>
        )}
      </dialog>
    </>
  );
}
