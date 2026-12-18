import {
  ArrowDown,
  ArrowUpRight,
  LayoutGrid,
  Package,
  Settings,
  ShoppingBag,
  Users,
} from "lucide-react";
import { messages, type Messages } from "../messages";
import { Badge, Container, Heading, Section, Stack, Text } from "./atoms";
import { ButtonLink, MobileDrawer, MobileDrawerLink } from "./controls";
import { Reveal, WordHighlight } from "./providers";
import {
  ActionsSpecimen,
  DisclosureSpecimen,
  FormSpecimen,
  ProductControls,
  TableSpecimen,
} from "./specimens";

type Locale = "ar" | "en" | "tr";
export function Navbar({
  locale,
  surface,
}: {
  locale: Locale;
  surface: "storefront" | "dashboard";
}) {
  const m = messages[locale];
  return (
    <header className="sticky top-0 z-30 border-b bg-background">
      <Container className="flex min-h-22 items-center justify-between gap-4">
        <a
          href={`/${locale}/`}
          aria-label={`bubbles — ${m.room}`}
          className="flex min-h-11 shrink-0 items-center gap-4 whitespace-nowrap"
        >
          <span
            dir="ltr"
            lang="en"
            className="editorial text-[2.3rem] leading-none"
          >
            bubbles
          </span>
          <span
            aria-hidden="true"
            className="hidden h-6 w-px bg-border sm:block"
          />
          <span className="hidden text-xs text-muted-foreground sm:block">
            {surface === "dashboard" ? m.dashboard : m.room}
          </span>
        </a>
        <nav
          aria-label={m.menu}
          className="hidden items-center gap-8 text-sm md:flex"
        >
          <a href="#components" className="ui-link flex min-h-11 items-center">
            {m.components}
          </a>
          <a href="#foundations" className="ui-link flex min-h-11 items-center">
            {m.foundations}
          </a>
        </nav>
        <div className="flex items-center gap-3">
          <a
            href={`?lang=${locale === "en" ? "ar" : "en"}`}
            hrefLang={locale === "en" ? "ar" : "en"}
            lang={locale === "en" ? "ar" : "en"}
            className="ui-link inline-flex min-h-11 min-w-11 items-center justify-center text-sm"
          >
            {locale === "en" ? "العربية" : "English"}
          </a>
          <div className="md:hidden">
            <MobileDrawer label={m.menu} title={m.room} closeLabel={m.close}>
              <MobileDrawerLink href="#components">
                {m.components}
              </MobileDrawerLink>
              <MobileDrawerLink href="#foundations">
                {m.foundations}
              </MobileDrawerLink>
              <Text tone="small">{m.note}</Text>
            </MobileDrawer>
          </div>
        </div>
      </Container>
    </header>
  );
}
export function Footer({ locale }: { locale: Locale }) {
  const m = messages[locale];
  return (
    <footer className="border-t py-8">
      <Container className="flex flex-col justify-between gap-3 md:flex-row">
        <Text tone="small">{m.footer}</Text>
        <Text tone="small">{m.footerNote}</Text>
      </Container>
    </footer>
  );
}
function DashboardRail({ m, locale }: { m: Messages; locale: Locale }) {
  return (
    <aside className="fixed inset-y-0 start-0 z-20 hidden w-56 border-e bg-muted pt-30 lg:block">
      <nav aria-label={m.dashboardMenu} className="flex flex-col gap-1 p-5">
        <a
          href={`/${locale}/`}
          aria-current="page"
          className="flex min-h-12 items-center gap-3 rounded-sm bg-background px-3 text-sm font-medium"
        >
          <LayoutGrid aria-hidden="true" className="size-4" />
          {m.overview}
        </a>
        {[
          { label: m.orders, Icon: ShoppingBag },
          { label: m.products, Icon: Package },
          { label: m.customers, Icon: Users },
          { label: m.settings, Icon: Settings },
        ].map(({ label, Icon }) => (
          <span
            key={label}
            aria-disabled="true"
            title={m.planned}
            className="flex min-h-14 items-center gap-3 px-3 text-sm text-muted-foreground"
          >
            <Icon aria-hidden="true" className="size-4 shrink-0" />
            {label}
          </span>
        ))}
      </nav>
    </aside>
  );
}
export function Workspace({
  locale,
  surface = "storefront",
}: {
  locale: Locale;
  surface?: "storefront" | "dashboard";
}) {
  const m = messages[locale];
  const dashboard = surface === "dashboard";
  return (
    <>
      <a className="skip-link" href="#main">
        {m.skip}
      </a>
      <Navbar locale={locale} surface={surface} />
      {dashboard && <DashboardRail m={m} locale={locale} />}
      <div className={dashboard ? "lg:ps-56" : undefined}>
        <main id="main">
          <Section
            data-enter
            className="hero flex min-h-[calc(100svh-5.5rem)] items-center py-12 md:py-16"
          >
            <Container>
              <div className="grid items-start gap-12 lg:grid-cols-2 lg:gap-14">
                <Reveal>
                  <Stack className="items-start gap-7">
                    <div className="flex items-center gap-3">
                      <span
                        className="h-px w-8 bg-brand-strong"
                        aria-hidden="true"
                      />
                      <Text tone="small" className="text-brand-strong">
                        {m.preview}
                      </Text>
                    </div>
                    <Heading
                      as="h1"
                      size="display"
                      className="whitespace-pre-line"
                    >
                      {dashboard ? m.dashHeadline : m.headline}
                    </Heading>
                    <Text
                      tone="muted"
                      className="max-w-md text-base md:text-lg"
                    >
                      {dashboard ? m.dashIntro : m.intro}
                    </Text>
                    <ButtonLink href="#components" variant="accent">
                      {m.explore}
                      <ArrowDown aria-hidden="true" />
                    </ButtonLink>
                    <dl className="mt-3 grid w-full max-w-md gap-4 border-t pt-6 text-sm">
                      {[
                        [m.surfaceLabel, m.surfaceValue],
                        [m.languageLabel, m.languageValue],
                        [m.systemLabel, m.systemValue],
                      ].map(([label, value]) => (
                        <div
                          key={label}
                          className="flex flex-wrap justify-between gap-x-4 gap-y-1"
                        >
                          <dt className="text-muted-foreground">{label}</dt>
                          <dd>{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <Text tone="small" className="max-w-md">
                      {m.note}
                    </Text>
                  </Stack>
                </Reveal>
                <Reveal>
                  <ProductControls m={m} locale={locale} />
                </Reveal>
              </div>
            </Container>
          </Section>
          <Section id="components" tone="base" className="border-t">
            <Container>
              <div className="mb-14 grid gap-5 md:grid-cols-2 md:items-start md:gap-14">
                <Heading size="section" className="whitespace-pre-line">
                  {m.componentsTitle}
                </Heading>
                <Text tone="muted" className="max-w-lg">
                  {m.componentsBody}
                </Text>
              </div>
              <div className="app-frame grid gap-x-14 gap-y-12 xl:grid-cols-2">
                <Stack className="gap-7">
                  <div className="flex items-center gap-3 border-b pb-4">
                    <span
                      className="text-xs text-brand-strong"
                      aria-hidden="true"
                    >
                      01
                    </span>
                    <Heading size="title" as="h3">
                      {m.actions}
                    </Heading>
                  </div>
                  <ActionsSpecimen m={m} locale={locale} />
                  <div className="border-t pt-6">
                    <Stack className="gap-6">
                      <Heading size="title" as="h3">
                        {m.formTitle}
                      </Heading>
                      <FormSpecimen m={m} locale={locale} />
                    </Stack>
                  </div>
                </Stack>
                <Stack className="gap-7">
                  <div className="flex items-center gap-3 border-b pb-4">
                    <span
                      className="text-xs text-brand-strong"
                      aria-hidden="true"
                    >
                      02
                    </span>
                    <Heading size="title" as="h3">
                      {m.tableTitle}
                    </Heading>
                  </div>
                  <TableSpecimen m={m} locale={locale} />
                  <div className="mt-3">
                    <Stack className="gap-5">
                      <Heading size="title" as="h3">
                        {m.faqTitle}
                      </Heading>
                      <DisclosureSpecimen m={m} locale={locale} />
                    </Stack>
                  </div>
                </Stack>
              </div>
            </Container>
          </Section>
          <Section
            id="foundations"
            data-moment="word-highlight"
            className="flex min-h-screen items-center"
          >
            <Container>
              <Stack className="gap-12">
                <div className="grid gap-6 md:grid-cols-2 md:items-start md:gap-14">
                  <Heading className="whitespace-pre-line">
                    {m.foundationTitle}
                  </Heading>
                  <WordHighlight text={m.foundationBody} />
                </div>
                <div>
                  <Heading as="h3" size="title">
                    {m.palette}
                  </Heading>
                  <div
                    data-ui="palette"
                    className="mt-5 grid grid-cols-2 overflow-hidden rounded-lg border md:grid-cols-6"
                  >
                    {[
                      {
                        label: m.paper,
                        className: "bg-background text-foreground",
                      },
                      { label: m.linen, className: "bg-muted text-foreground" },
                      {
                        label: m.clay,
                        className: "bg-brand-strong text-primary-foreground",
                      },
                      {
                        label: m.periwinkle,
                        className: "bg-periwinkle-calm text-foam-white",
                      },
                      {
                        label: m.apricot,
                        className: "bg-sunbeam-apricot text-deep-teal-ink",
                      },
                      {
                        label: m.ink,
                        className: "bg-deep-teal-ink text-foam-white",
                      },
                    ].map((color, i) => (
                      <div
                        key={color.label}
                        className={`flex min-h-36 flex-col justify-between p-5 ${color.className}`}
                      >
                        <span className="text-xs" aria-hidden="true">
                          0{i + 1}
                        </span>
                        <Text>{color.label}</Text>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="grid gap-10 md:grid-cols-2 md:gap-14">
                  <div className="border-t pt-6">
                    <Stack className="gap-5">
                      <Text tone="small">{m.typography}</Text>
                      <Text
                        lang="en"
                        dir="ltr"
                        className="editorial text-4xl md:text-5xl"
                      >
                        {m.latinSample}
                      </Text>
                      <Text
                        lang="ar"
                        dir="rtl"
                        className="text-3xl md:text-4xl"
                      >
                        {m.arabicSample}
                      </Text>
                      <Text tone="small">{m.typeNote}</Text>
                    </Stack>
                  </div>
                  <div className="border-t pt-6">
                    <Stack className="gap-5">
                      <Heading as="h3" size="title">
                        {m.formatting}
                      </Heading>
                      <dl className="grid gap-5">
                        <div>
                          <dt className="text-sm text-muted-foreground">
                            {m.currency}
                          </dt>
                          <dd className="mt-1 text-2xl">
                            <bdi>
                              {new Intl.NumberFormat(locale, {
                                style: "currency",
                                currency: "SAR",
                              }).format(25)}
                            </bdi>
                          </dd>
                        </div>
                        <div>
                          <dt className="text-sm text-muted-foreground">
                            {m.date}
                          </dt>
                          <dd className="mt-1">
                            <bdi>
                              {new Intl.DateTimeFormat(locale, {
                                year: "numeric",
                                month: "long",
                                day: "numeric",
                                timeZone: "UTC",
                              }).format(new Date("2026-12-09T12:00:00Z"))}
                            </bdi>
                          </dd>
                        </div>
                      </dl>
                      <a
                        className="ui-link inline-flex min-h-11 items-center gap-2 self-start text-sm"
                        href="#main"
                      >
                        {m.room}
                        <ArrowUpRight
                          className="size-4 rtl:-scale-x-100"
                          aria-hidden="true"
                        />
                      </a>
                    </Stack>
                  </div>
                </div>
              </Stack>
            </Container>
          </Section>
        </main>
        <Footer locale={locale} />
      </div>
    </>
  );
}
