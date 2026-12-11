"use client";
import { useParams } from "next/navigation";
export default function ErrorPage({ reset }: { reset: () => void }) {
  const locale = useParams().locale === "ar" ? "ar" : "en";
  return (
    <main className="m-login">
      <div className="m-panel">
        <h1>{locale === "ar" ? "الخدمة غير متاحة" : "Service unavailable"}</h1>
        <p role="alert">
          {locale === "ar"
            ? "خدمة الإدارة غير متاحة أو لا تملك صلاحية هذا الطلب. لم يتم تسجيل خروجك تلقائيًا. أعد المحاولة أو راجع مسؤول المتجر."
            : "The merchant service is unavailable or access was denied. You have not been automatically signed out. Retry or contact the store administrator."}
        </p>
        <button onClick={reset} className="m-button">
          {locale === "ar" ? "إعادة المحاولة" : "Try again"}
        </button>
      </div>
    </main>
  );
}
