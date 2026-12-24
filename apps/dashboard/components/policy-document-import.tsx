"use client";
import { useEffect, useRef, useState } from "react";
import { message } from "@bubbles/locale/merchant-messages";
export function PolicyDocumentImport({
  locale,
  label,
  language,
  onApply,
}: {
  locale: "en" | "ar" | "tr";
  label: string;
  language: string;
  onApply: (text: string) => void;
}) {
  const [text, setText] = useState<string | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [confirmed, setConfirmed] = useState(false);
  const controller = useRef<AbortController | null>(null),
    sequence = useRef(0),
    input = useRef<HTMLInputElement>(null);
  useEffect(
    () => () => {
      sequence.current++;
      controller.current?.abort();
    },
    [],
  );
  const clear = () => {
    sequence.current++;
    controller.current?.abort();
    setText(null);
    setError("");
    setBusy(false);
    setConfirmed(false);
    if (input.current) input.current.value = "";
  };
  const errorMessage = (code: string) =>
    message(
      locale,
      code === "session_expired"
        ? "policyDocSession"
        : code === "protected_pdf"
          ? "policyDocProtected"
          : code === "no_text"
            ? "policyDocNoText"
            : code === "busy"
              ? "policyDocBusy"
              : code === "page_limits"
                ? "policyDocPages"
                : code === "text_limits"
                  ? "policyDocTextLimit"
                  : code === "file_limits"
                    ? "policyDocFileLimit"
                    : code === "parse_timeout"
                      ? "policyDocTimeout"
                      : "policyImportError",
    );
  return (
    <div className="m-policy-import">
      <p className="m-help">{message(locale, "uploadPolicyText")}</p>
      <input
        ref={input}
        type="file"
        aria-label={`${label} — ${language} — TXT/PDF/DOCX`}
        accept=".txt,.pdf,.docx,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        disabled={busy}
        onChange={async (e) => {
          const file = e.currentTarget.files?.[0];
          if (!file) return;
          const id = ++sequence.current;
          controller.current?.abort();
          const abort = new AbortController();
          controller.current = abort;
          setText(null);
          setError("");
          setConfirmed(false);
          setBusy(true);
          try {
            const format = file.name.split(".").pop()?.toLowerCase();
            if (!["txt", "pdf", "docx"].includes(format || ""))
              throw Error("invalid_document");
            if (
              !file.size ||
              file.size > (format === "txt" ? 80 * 1024 : 2 * 1024 * 1024)
            )
              throw Error("file_limits");
            const response = await fetch(
              `/api/merchant/policy-documents?format=${format}`,
              {
                method: "POST",
                headers: { "content-type": "application/octet-stream" },
                body: file,
                signal: abort.signal,
              },
            );
            const result = await response.json();
            if (!response.ok) throw Error(result.code || "invalid_document");
            if (
              typeof result.text !== "string" ||
              !result.text.trim() ||
              result.text.length > 20000
            )
              throw Error("invalid_document");
            if (sequence.current === id) setText(result.text);
          } catch (reason) {
            if (sequence.current === id)
              setError(
                errorMessage(
                  reason instanceof Error ? reason.message : "invalid_document",
                ),
              );
          } finally {
            if (sequence.current === id) {
              setBusy(false);
              if (input.current) input.current.value = "";
            }
          }
        }}
      />
      {busy && <p role="status">{message(locale, "policyDocReading")}</p>}
      {error && <p role="alert">{error}</p>}
      {text !== null && (
        <div className="m-policy-import-review">
          <p role="status">{message(locale, "policyDocReview")}</p>
          <label>
            {message(locale, "policyDocPreview")} — {label} — {language}
            <textarea
              aria-label={`${label} — ${language} — ${message(locale, "policyDocPreview")}`}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setConfirmed(false);
              }}
              maxLength={20000}
              rows={8}
              dir={language === "ar" ? "rtl" : "ltr"}
            />
          </label>
          <label className="m-check">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            {message(locale, "policyDocConfirm")}
          </label>
          <button
            type="button"
            className="m-button"
            disabled={!confirmed || !text.trim()}
            onClick={() => {
              onApply(text);
              clear();
            }}
          >
            {message(locale, "policyDocApply")}
          </button>
        </div>
      )}
      {(busy || text !== null || error) && (
        <button
          type="button"
          className="m-button"
          onClick={() => {
            clear();
            requestAnimationFrame(() => input.current?.focus());
          }}
        >
          {message(locale, "policyDocCancel")}
        </button>
      )}
    </div>
  );
}
