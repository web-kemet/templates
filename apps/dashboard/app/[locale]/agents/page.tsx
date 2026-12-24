import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../lib/medusa-admin";
import { MerchantShell } from "../../../components/merchant-shell";
import {
  MerchantAgentConnection,
  MerchantAgentDismiss,
} from "../../../components/merchant-agent-connection";
export const metadata = { referrer: "same-origin" as const };
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  const t = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  let data:
    | {
        connections: Array<{
          id: string;
          name: string;
          can_propose: boolean;
          expires_at: string;
          revoked_at: string | null;
        }>;
        proposals: Array<{
          id: string;
          name: string;
          product_id: string;
          changes: Record<string, string>;
        }>;
        events: Array<{ tool: string; name: string; created_at: string }>;
      }
    | undefined;
  try {
    data = await admin("/agent-connections");
  } catch {}
  return (
    <MerchantShell locale={locale} active="settings">
      <h1>
        {t(
          "AI connections",
          "اتصالات الذكاء الاصطناعي",
          "Yapay zekâ bağlantıları",
        )}
      </h1>
      <section className="m-panel">
        <h2>
          {t(
            "Your agent, limited access",
            "وكيلك بصلاحيات محدودة",
            "Sizin aracınız, sınırlı erişim",
          )}
        </h2>
        <p>
          {t(
            "Connect an agent you trust. It can read catalog copy and, if allowed, prepare product-copy proposals. Nothing is published or changed until you review and save it. No customer data, refunds, payments, prices, stock, deletion or security changes are available.",
            "اربط وكيلاً تثق به لقراءة نصوص المنتجات واقتراح نصوص جديدة إذا سمحت بذلك. لا تُنشر التغييرات ولا تُطبق حتى تراجعها وتحفظها. لا يمكنه الوصول إلى بيانات العملاء أو المبالغ المستردة أو المدفوعات أو الأسعار أو المخزون أو الحذف أو إعدادات الأمان.",
            "Güvendiğiniz bir aracı bağlayın. Katalog metinlerini okuyabilir ve izin verirseniz ürün metni önerebilir. Siz inceleyip kaydetmeden hiçbir şey yayımlanmaz veya değiştirilmez. Müşteri verileri, iadeler, ödemeler, fiyatlar, stok, silme veya güvenlik değişiklikleri kapsam dışıdır.",
          )}
        </p>
        <p>
          {t(
            "Setup: create a named connection, then give its key to your agent's secure API/MCP settings. A local MCP connector is included with the project for compatible desktop agents; an operator installs it once. This is not a one-click connection for every AI app. Online-only MCP clients need a future OAuth-enabled connector.",
            "الإعداد: أنشئ اتصالاً باسم الوكيل ثم أدخل المفتاح في إعدادات API/MCP الآمنة لديه. يتضمن المشروع موصلاً محليًا لبرامج سطح المكتب المتوافقة يثبته المشغّل مرة واحدة. ليس اتصالاً بنقرة واحدة لجميع التطبيقات؛ تحتاج البرامج السحابية فقط إلى موصل OAuth مستقبلي.",
            "Kurulum: adlandırılmış bir bağlantı oluşturun, anahtarı aracınızın güvenli API/MCP ayarlarına girin. Uyumlu masaüstü araçları için projede yerel MCP bağlayıcısı vardır; işletmen bir kez kurar. Her uygulama için tek tıklama bağlantısı değildir. Yalnızca çevrimiçi MCP istemcileri ileride OAuth destekli bağlayıcı gerektirir.",
          )}
        </p>
      </section>
      {!data ? (
        <section className="m-panel" role="alert">
          <p>
            {t(
              "Connections are disabled or could not be loaded. No connection can be created here until access and database setup are available.",
              "الاتصالات معطلة أو تعذر تحميلها. لا يمكن إنشاء اتصال حتى يتوفر الوصول وإعداد قاعدة البيانات.",
              "Bağlantılar kapalı veya yüklenemedi. Erişim ve veritabanı kurulumu hazır olana kadar bağlantı oluşturulamaz.",
            )}
          </p>
          <a className="m-button" href={`/${locale}/agents`}>
            {t("Try again", "إعادة المحاولة", "Yeniden dene")}
          </a>
        </section>
      ) : (
        <>
          <section className="m-panel">
            <h2>{t("New connection", "اتصال جديد", "Yeni bağlantı")}</h2>
            <MerchantAgentConnection locale={locale} />
          </section>
          <section className="m-panel">
            <h2>{t("Connections", "الاتصالات", "Bağlantılar")}</h2>
            {!data.connections.length && (
              <p>
                {t(
                  "No connections yet.",
                  "لا توجد اتصالات بعد.",
                  "Henüz bağlantı yok.",
                )}
              </p>
            )}
            {data.connections.map((c) => (
              <div className="m-panel" key={c.id}>
                <h3>{c.name}</h3>
                <p>
                  {c.revoked_at
                    ? t("Revoked", "ملغى", "İptal edildi")
                    : new Date(c.expires_at).getTime() <= Date.now()
                      ? t("Expired", "منتهي", "Süresi doldu")
                      : t("Active", "نشط", "Etkin")}
                </p>
                <p>
                  {t("Expires", "ينتهي", "Bitiş")}: <bdi>{c.expires_at}</bdi>
                </p>
                {!c.revoked_at && (
                  <MerchantAgentConnection locale={locale} id={c.id} />
                )}
              </div>
            ))}
          </section>
          <section className="m-panel">
            <h2>
              {t(
                "Proposals to review",
                "اقتراحات للمراجعة",
                "İncelenecek öneriler",
              )}
            </h2>
            {!data.proposals.length && (
              <p>
                {t(
                  "No proposals yet.",
                  "لا توجد اقتراحات بعد.",
                  "Henüz öneri yok.",
                )}
              </p>
            )}
            {data.proposals.map((p) => (
              <details className="m-panel" key={p.id}>
                <summary>
                  {p.name} · <bdi>{p.product_id}</bdi>
                </summary>
                {Object.entries(p.changes).map(([key, value]) => (
                  <div key={key}>
                    <h3>
                      {key.endsWith("_ar")
                        ? key.startsWith("title")
                          ? t(
                              "Arabic title",
                              "العنوان بالعربية",
                              "Arapça başlık",
                            )
                          : t(
                              "Arabic description",
                              "الوصف بالعربية",
                              "Arapça açıklama",
                            )
                        : key.startsWith("title")
                          ? t(
                              "English title",
                              "العنوان بالإنجليزية",
                              "İngilizce başlık",
                            )
                          : t(
                              "English description",
                              "الوصف بالإنجليزية",
                              "İngilizce açıklama",
                            )}
                    </h3>
                    <p
                      dir={key.endsWith("_ar") ? "rtl" : "ltr"}
                      style={{ whiteSpace: "pre-wrap" }}
                    >
                      {value}
                    </p>
                  </div>
                ))}
                <a
                  className="m-button"
                  href={`/${locale}/products/${encodeURIComponent(p.product_id)}?agent_proposal=${encodeURIComponent(p.id)}`}
                >
                  {t(
                    "Review in product editor",
                    "المراجعة في محرر المنتج",
                    "Ürün düzenleyicide incele",
                  )}
                </a>
                <MerchantAgentDismiss locale={locale} id={p.id} />
              </details>
            ))}
          </section>
          <section className="m-panel">
            <h2>
              {t(
                "Recent agent activity",
                "نشاط الوكلاء الأخير",
                "Son aracı etkinliği",
              )}
            </h2>
            <ul>
              {data.events.map((e, i) => (
                <li key={i}>
                  {e.name} ·{" "}
                  {e.tool === "request_declined"
                    ? t("Request declined", "رُفض الطلب", "İstek reddedildi")
                    : e.tool === "list_products"
                      ? t("Read catalog", "قراءة المنتجات", "Katalog okuma")
                      : e.tool === "get_product"
                        ? t("Read product", "قراءة منتج", "Ürün okuma")
                        : t(
                            "Proposed product copy",
                            "اقتراح نص منتج",
                            "Ürün metni önerme",
                          )}{" "}
                  · <bdi>{e.created_at}</bdi>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </MerchantShell>
  );
}
