import { admin } from "../lib/medusa-admin";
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
  locale: "ar" | "en";
  active:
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
    | "customers";
  children: React.ReactNode;
}) {
  const user = await requireMerchant(locale);
  const ar = locale === "ar";
  const { settings } = await admin<{ settings: Record<string, string> }>(
    "/brand-settings",
  );
  const storeName = settings[ar ? "name_ar" : "name_en"];
  const sections = [
    {
      id: "customers",
      label: ar ? "العملاء" : "Customers",
      href: `/${locale}/customers`,
      Icon: Users,
    },
    {
      id: "reports",
      label: ar ? "تقارير الطلبات" : "Order reports",
      href: `/${locale}/reports`,
      Icon: ReceiptText,
    },
    {
      id: "orders",
      label: ar ? "مراجعة الطلبات" : "Order review",
      href: `/${locale}/orders`,
      Icon: ShoppingBag,
    },
    {
      id: "payments",
      label: ar ? "المدفوعات والفوترة" : "Payments & invoicing",
      href: `/${locale}/payments`,
      Icon: ReceiptText,
    },
    {
      id: "blog",
      label: ar ? "المجلّة والمقالات" : "Journal & articles",
      href: `/${locale}/blog`,
      Icon: ReceiptText,
    },
    {
      id: "commerce",
      label: ar ? "الأسواق والضرائب" : "Markets & tax",
      href: `/${locale}/commerce`,
      Icon: ReceiptText,
    },
    {
      id: "shipping",
      label: ar ? "الشحن والتوصيل" : "Shipping & delivery",
      href: `/${locale}/shipping`,
      Icon: Package,
    },
    {
      id: "media",
      label: ar ? "مكتبة الصور" : "Media library",
      href: `/${locale}/media`,
      Icon: Package,
    },
    {
      id: "content",
      label: ar ? "محتوى المتجر" : "Storefront content",
      href: `/${locale}/content`,
      Icon: LayoutDashboard,
    },
    {
      id: "settings",
      label: ar ? "هوية المتجر" : "Store branding",
      href: `/${locale}/settings`,
      Icon: LayoutDashboard,
    },
    {
      id: "overview",
      label: ar ? "نظرة عامة" : "Overview",
      href: `/${locale}`,
      Icon: LayoutDashboard,
    },
    {
      id: "products",
      label: ar ? "المنتجات" : "Products",
      href: `/${locale}/products`,
      Icon: Package,
    },
    {
      id: "new-product",
      label: ar ? "إضافة منتج" : "Add product",
      href: `/${locale}/products/new`,
      Icon: Package,
    },
    {
      id: "discounts",
      label: ar ? "الخصومات والعروض" : "Discounts & offers",
      href: `/${locale}/discounts`,
      Icon: ReceiptText,
    },
  ];
  return (
    <div className="m-workspace">
      <a href="#merchant-main" className="skip-link">
        {ar ? "انتقل إلى المحتوى" : "Skip to content"}
      </a>
      <aside className="m-sidebar">
        <a href={`/${locale}`} className="m-brand" dir="ltr">
          <img src={settings.logo} alt={storeName} width={135} height={29} />
        </a>
        <nav aria-label={ar ? "قائمة الإدارة" : "Workspace menu"}>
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
          <hr />
          {[
            { label: ar ? "الطلبات" : "Orders", Icon: ShoppingBag },
            { label: ar ? "العملاء" : "Customers", Icon: Users },
          ].map(({ label, Icon }) => (
            <span
              key={label}
              aria-disabled="true"
              title={ar ? "لم تُنفّذ بعد" : "Not implemented yet"}
            >
              <Icon aria-hidden="true" />
              {label}
              <small>{ar ? "لاحقًا" : "Planned"}</small>
            </span>
          ))}
        </nav>
        <p className="m-sidebar-note">
          {ar
            ? "المنتجات والصور والمخزون والعروض متصلة. إدارة الموظفين والطلبات غير متاحة بعد."
            : "Products, media, stock and offers are connected. Staff and order management are not yet available."}
        </p>
      </aside>
      <div className="m-body">
        <header className="m-topbar">
          <span>{ar ? `إدارة ${storeName}` : `${storeName} merchant`}</span>
          <div className="m-top-actions">
            <a href={`?lang=${ar ? "en" : "ar"}`} lang={ar ? "en" : "ar"}>
              {ar ? "English" : "العربية"}
            </a>
            <form action={merchantLogout}>
              <input type="hidden" name="locale" value={locale} />
              <MerchantSubmit className="m-button m-outline">
                {ar ? "خروج" : "Sign out"}
              </MerchantSubmit>
            </form>
            <div className="m-mobile-menu">
              <MobileDrawer
                label={ar ? "قائمة الإدارة" : "Workspace menu"}
                title={ar ? `إدارة ${storeName}` : `${storeName} merchant`}
                closeLabel={ar ? "إغلاق" : "Close"}
              >
                {sections.map((s) => (
                  <MobileDrawerLink key={s.id} href={s.href}>
                    {s.label}
                  </MobileDrawerLink>
                ))}
              </MobileDrawer>
            </div>
          </div>
        </header>
        <main id="merchant-main" className="m-main">
          <div className="m-session-label">
            <bdi>{user.email}</bdi> ·{" "}
            {ar ? "جلسة تاجر موثّقة" : "Authenticated merchant session"}
          </div>
          {children}
          <footer className="m-footer">
            <p>
              {ar
                ? "صلاحيات الخادم سارية. الدفع والفوترة غير مكتملين."
                : "Backend permissions apply. Payments and invoicing remain incomplete."}
            </p>
            <a href={`/${locale}/dev/components`}>
              {ar ? "مكوّنات المطوّرين" : "Developer components"}
            </a>
          </footer>
        </main>
      </div>
    </div>
  );
}
