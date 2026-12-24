import { message } from "@bubbles/locale/merchant-messages";
import { admin, AdminError } from "../lib/medusa-admin";
import {
  LayoutDashboard,
  Package,
  ReceiptText,
  Users,
  ShoppingBag,
  MobileDrawer,
  MobileDrawerLink,
} from "@bubbles/ui";
import { requireMerchant } from "../lib/medusa-admin";
import { merchantLogout } from "../lib/merchant-actions";
import { MerchantSubmit } from "./merchant-submit";
export async function MerchantShell({
  locale,
  active,
  children,
}: {
  locale: "ar" | "en" | "tr";
  active:
    | "setup"
    | "overview"
    | "products"
    | "discounts"
    | "settings"
    | "content"
    | "media"
    | "shipping"
    | "commerce"
    | "blog"
    | "payments"
    | "orders"
    | "reports"
    | "customers"
    | "taxonomy";
  children: React.ReactNode;
}) {
  const user = await requireMerchant(locale);
  const ar = locale === "ar";
  let settings: Record<string, string> | undefined;
  try {
    settings = (
      await admin<{ settings: Record<string, string> }>("/brand-settings")
    ).settings;
  } catch (error) {
    if (error instanceof AdminError && [401, 403].includes(error.status))
      throw error;
  }
  const storeName =
    settings?.[ar ? "name_ar" : "name_en"] ||
    (ar ? "المتجر" : locale === "tr" ? "Mağaza" : "Store");
  const sections = [
    {
      id: "setup",
      label: ar
        ? "إعداد المتجر"
        : locale === "tr"
          ? "Mağaza kurulumu"
          : "Store setup",
      href: `/${locale}/setup`,
      Icon: LayoutDashboard,
    },
    {
      id: "taxonomy",
      label: message(locale, "taxonomyTitle"),
      href: `/${locale}/taxonomy`,
      Icon: Package,
    },
    {
      id: "customers",
      label: message(locale, "m0137"),
      href: `/${locale}/customers`,
      Icon: Users,
    },
    {
      id: "reports",
      label: message(locale, "m0386"),
      href: `/${locale}/reports`,
      Icon: ReceiptText,
    },
    {
      id: "orders",
      label: message(locale, "m0387"),
      href: `/${locale}/orders`,
      Icon: ShoppingBag,
    },
    {
      id: "payments",
      label: message(locale, "m0388"),
      href: `/${locale}/payments`,
      Icon: ReceiptText,
    },
    {
      id: "blog",
      label: message(locale, "m0389"),
      href: `/${locale}/blog`,
      Icon: ReceiptText,
    },
    {
      id: "commerce",
      label: message(locale, "m0390"),
      href: `/${locale}/commerce`,
      Icon: ReceiptText,
    },
    {
      id: "shipping",
      label: message(locale, "m0391"),
      href: `/${locale}/shipping`,
      Icon: Package,
    },
    {
      id: "media",
      label: message(locale, "m0392"),
      href: `/${locale}/media`,
      Icon: Package,
    },
    {
      id: "content",
      label: message(locale, "m0393"),
      href: `/${locale}/content`,
      Icon: LayoutDashboard,
    },
    {
      id: "settings",
      label: message(locale, "m0394"),
      href: `/${locale}/settings`,
      Icon: LayoutDashboard,
    },
    {
      id: "overview",
      label: message(locale, "m0001"),
      href: `/${locale}`,
      Icon: LayoutDashboard,
    },
    {
      id: "products",
      label: message(locale, "m0003"),
      href: `/${locale}/products`,
      Icon: Package,
    },
    {
      id: "new-product",
      label: message(locale, "m0007"),
      href: `/${locale}/products/new`,
      Icon: Package,
    },
    {
      id: "discounts",
      label: message(locale, "m0008"),
      href: `/${locale}/discounts`,
      Icon: ReceiptText,
    },
  ];
  return (
    <div className="m-workspace">
      <a href="#merchant-main" className="skip-link">
        {message(locale, "m0395")}
      </a>
      <aside className="m-sidebar">
        <a href={`/${locale}`} className="m-brand" dir="ltr">
          {settings?.logo ? (
            <img src={settings.logo} alt={storeName} width={135} height={29} />
          ) : (
            <span className="m-brand-fallback">{storeName}</span>
          )}
        </a>
        <nav aria-label={message(locale, "m0396")}>
          {sections.map(({ id, href, label, Icon }) => (
            <a
              key={id}
              href={href}
              aria-current={active === id ? "page" : undefined}
            >
              <Icon aria-hidden="true" />
              {label}
            </a>
          ))}
        </nav>
        <p className="m-sidebar-note">{message(locale, "m0400")}</p>
      </aside>
      <div className="m-body">
        <header className="m-topbar">
          <span>{message(locale, "dynamic3", { v0: storeName })}</span>
          <div className="m-top-actions">
            <a href={`/${locale}/security`}>
              {locale === "ar"
                ? "أمان الحساب"
                : locale === "tr"
                  ? "Hesap güvenliği"
                  : "Account security"}
            </a>
            <form action={merchantLogout}>
              <input type="hidden" name="locale" value={locale} />
              <MerchantSubmit className="m-button m-outline">
                {message(locale, "m0401")}
              </MerchantSubmit>
            </form>
            <div className="m-mobile-menu">
              <MobileDrawer
                label={message(locale, "m0396")}
                title={message(locale, "dynamic4", { v0: storeName })}
                closeLabel={message(locale, "m0402")}
              >
                {sections.map((s) => (
                  <MobileDrawerLink
                    key={s.id}
                    href={s.href}
                    aria-current={active === s.id ? "page" : undefined}
                  >
                    {s.label}
                  </MobileDrawerLink>
                ))}
              </MobileDrawer>
            </div>
          </div>
        </header>
        <main id="merchant-main" className="m-main">
          <div className="m-session-label">
            <bdi>{user.email}</bdi> · {message(locale, "m0403")}
          </div>
          {!settings && (
            <p role="status" className="m-service-notice">
              {ar
                ? "هوية المتجر غير متاحة مؤقتًا. لم تتغير إعداداتك."
                : locale === "tr"
                  ? "Mağaza kimliği geçici olarak kullanılamıyor. Ayarlarınız değiştirilmedi."
                  : "Store identity is temporarily unavailable. Your settings have not been changed."}
            </p>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
