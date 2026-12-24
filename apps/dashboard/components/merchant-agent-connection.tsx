"use client";
import { useActionState } from "react";
import { manageAgent, type AgentConnectionState } from "../lib/agent-actions";
export function MerchantAgentConnection({
  locale,
  id,
}: {
  locale: "en" | "ar" | "tr";
  id?: string;
}) {
  const [state, action, pending] = useActionState(manageAgent, {
    status: "idle",
  } as AgentConnectionState);
  const t = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  return (
    <form action={action} className="m-action-form" aria-busy={pending}>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="operation" value={id ? "revoke" : "create"} />
      {id && <input type="hidden" name="id" value={id} />}
      {state.status === "error" && (
        <p role="alert">
          {t(
            "The request was not confirmed. Reload the connection list before retrying. Check your password and authentication code; access may also be disabled or temporarily limited.",
            "لم يتم تأكيد الطلب. أعد تحميل قائمة الاتصالات قبل المحاولة مجددًا. تحقق من كلمة المرور ورمز المصادقة؛ قد يكون الوصول معطلاً أو محدودًا مؤقتًا.",
            "İstek onaylanamadı. Yeniden denemeden önce bağlantı listesini yenileyin. Parolanızı ve doğrulama kodunu kontrol edin; erişim kapalı veya geçici olarak sınırlı olabilir.",
          )}
        </p>
      )}
      {state.status === "revoked" && (
        <p role="status">
          {t("Connection revoked.", "أُلغي الاتصال.", "Bağlantı iptal edildi.")}
        </p>
      )}
      {state.token && (
        <div className="m-notice" role="status">
          <p>
            {t(
              "Copy this key now. It cannot be shown again after leaving this page. Keep it in your agent's secure connection settings—not in a prompt or chat. Valid for 30 days; revoke at any time below.",
              "انسخ المفتاح الآن. لن يظهر مجددًا بعد مغادرة الصفحة. احفظه في إعدادات الاتصال الآمنة للوكيل، لا في المحادثة. صالح لمدة 30 يومًا ويمكن إلغاؤه أدناه.",
              "Anahtarı şimdi kopyalayın. Sayfadan ayrıldıktan sonra tekrar gösterilmez. Sohbete değil, aracınızın güvenli bağlantı ayarlarına kaydedin. 30 gün geçerlidir; aşağıdan iptal edebilirsiniz.",
            )}
          </p>
          <label>
            {t("Connection key", "مفتاح الاتصال", "Bağlantı anahtarı")}
            <input
              readOnly
              value={state.token}
              dir="ltr"
              autoComplete="off"
              onFocus={(e) => e.currentTarget.select()}
            />
          </label>
        </div>
      )}
      {!state.token && state.status !== "revoked" && (
        <fieldset
          disabled={pending}
          style={{ border: 0, padding: 0, margin: 0 }}
        >
          {!id && (
            <>
              <label>
                {t("Agent name", "اسم الوكيل", "Aracı adı")}
                <input name="name" required maxLength={60} />
              </label>
              <p>
                {t(
                  "Catalog reading, including drafts, is included. Customer details, orders, payment credentials and security settings are excluded.",
                  "يتضمن قراءة المنتجات والمسودات. لا يشمل بيانات العملاء أو الطلبات أو بيانات الدفع أو إعدادات الأمان.",
                  "Taslaklar dahil katalog okuma dahildir. Müşteri bilgileri, siparişler, ödeme bilgileri ve güvenlik ayarları kapsam dışıdır.",
                )}
              </p>
              <label className="m-check">
                <input name="can_propose" type="checkbox" value="yes" />
                {t(
                  "Also allow product-copy proposals (I review and save changes myself)",
                  "السماح أيضًا باقتراح نصوص المنتجات (أراجع التغييرات وأحفظها بنفسي)",
                  "Ürün metni önerilerine de izin ver (değişiklikleri kendim inceleyip kaydederim)",
                )}
              </label>
              <label>
                {t("Current password", "كلمة المرور الحالية", "Geçerli parola")}
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  maxLength={128}
                />
              </label>
              <label>
                {t(
                  "Authenticator code, if enabled",
                  "رمز المصادقة إن كان مفعلاً",
                  "Etkinse doğrulama kodu",
                )}
                <input
                  name="mfa_code"
                  inputMode="numeric"
                  maxLength={8}
                  autoComplete="one-time-code"
                />
              </label>
            </>
          )}
          <label className="m-check">
            <input name="confirm" type="checkbox" value="yes" required />
            {id
              ? t(
                  "Revoke this connection's access",
                  "إلغاء وصول هذا الاتصال",
                  "Bu bağlantının erişimini iptal et",
                )
              : t(
                  "I trust this agent with the selected access and understand catalog copy is sent to it.",
                  "أثق بهذا الوكيل للوصول المحدد وأفهم أن نصوص المنتجات ستُرسل إليه.",
                  "Seçili erişim için bu aracıya güveniyorum; katalog metinlerinin ona gönderileceğini anlıyorum.",
                )}
          </label>
          <button type="submit" disabled={pending} className="m-button">
            {pending
              ? "…"
              : id
                ? t("Revoke access", "إلغاء الوصول", "Erişimi iptal et")
                : t("Create connection", "إنشاء اتصال", "Bağlantı oluştur")}
          </button>
        </fieldset>
      )}
    </form>
  );
}

export function MerchantAgentDismiss({
  locale,
  id,
}: {
  locale: "en" | "ar" | "tr";
  id: string;
}) {
  const [state, action, pending] = useActionState(manageAgent, {
    status: "idle",
  } as AgentConnectionState);
  const t = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  return (
    <form action={action} className="m-action-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="operation" value="dismiss" />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="confirm" value="yes" />
      {state.status === "error" && (
        <p role="alert">
          {t(
            "Dismissal was not confirmed. Reload before trying again.",
            "لم يتم تأكيد الاستبعاد. أعد التحميل قبل المحاولة مجددًا.",
            "Önerinin kaldırılması onaylanamadı. Yeniden denemeden önce yenileyin.",
          )}
        </p>
      )}
      <button className="m-button m-outline" type="submit" disabled={pending}>
        {pending
          ? "…"
          : t("Dismiss proposal", "استبعاد الاقتراح", "Öneriyi kaldır")}
      </button>
    </form>
  );
}
