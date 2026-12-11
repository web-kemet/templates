import type { ComponentProps, ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../utils";

export function Heading({
  as: Tag = "h2",
  size = "section",
  className,
  ...props
}: ComponentProps<"h2"> & {
  as?: "h1" | "h2" | "h3" | "h4";
  size?: "display" | "section" | "title";
}) {
  return (
    <Tag
      className={cn(
        size === "display"
          ? "editorial text-[clamp(3rem,6.4vw,6.5rem)] leading-[1.03]"
          : size === "section"
            ? "editorial text-4xl leading-tight md:text-5xl"
            : "text-lg font-medium leading-snug",
        className,
      )}
      {...props}
    />
  );
}
export function Text({
  as: Tag = "p",
  tone = "default",
  className,
  ...props
}: ComponentProps<"p"> & {
  as?: "p" | "span" | "div";
  tone?: "default" | "muted" | "small";
}) {
  return (
    <Tag
      className={cn(
        tone === "muted" && "text-muted-foreground",
        tone === "small" && "text-sm text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}
export function Container({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("wrap", className)} {...props} />;
}
export function Section({
  tone = "page",
  className,
  ...props
}: ComponentProps<"section"> & { tone?: "page" | "base" | "accent" }) {
  return (
    <section
      className={cn(
        "py-16 md:py-24",
        tone === "base" && "bg-muted",
        tone === "accent" && "bg-accent text-accent-foreground",
        className,
      )}
      {...props}
    />
  );
}
export function Stack({ className, ...props }: ComponentProps<"div">) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-4", className)} {...props} />
  );
}
export function Grid({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("grid min-w-0 gap-6 md:grid-cols-2", className)}
      {...props}
    />
  );
}
export function Card({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn(
        "rounded-lg border bg-card text-card-foreground",
        className,
      )}
      {...props}
    />
  );
}
const badgeStyles = cva(
  "inline-flex items-center gap-1 rounded-sm px-2.5 py-1 text-xs font-medium",
  {
    variants: {
      variant: {
        neutral: "bg-secondary text-secondary-foreground",
        success: "bg-success-soft text-success",
        warning: "bg-warning-soft text-warning",
      },
    },
    defaultVariants: { variant: "neutral" },
  },
);
export function Badge({
  className,
  variant,
  ...props
}: ComponentProps<"span"> & VariantProps<typeof badgeStyles>) {
  return (
    <span className={cn(badgeStyles({ variant }), className)} {...props} />
  );
}
export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      data-slot="input"
      className={cn(
        "min-h-12 w-full min-w-0 rounded-sm border border-input bg-background px-3.5 py-2.5 text-base outline-offset-4 placeholder:text-muted-foreground aria-invalid:border-destructive disabled:cursor-not-allowed disabled:bg-muted",
        className,
      )}
      {...props}
    />
  );
}
export function Label({ className, ...props }: ComponentProps<"label">) {
  return <label className={cn("text-sm font-medium", className)} {...props} />;
}
export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(
        "min-h-28 w-full rounded-sm border border-input bg-background px-3.5 py-2.5 placeholder:text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}
export function Select({
  className,
  children,
  ...props
}: ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "min-h-12 w-full rounded-sm border border-input bg-background px-3 text-base",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}
export function FormField({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && (
        <Text id={`${id}-hint`} tone="small">
          {hint}
        </Text>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
export function Breadcrumbs({
  label,
  items,
}: {
  label: string;
  items: { label: string; href?: string }[];
}) {
  return (
    <nav aria-label={label}>
      <ol className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden="true">/</span>}
            {item.href ? (
              <a
                className="ui-link inline-flex min-h-11 items-center"
                href={item.href}
              >
                {item.label}
              </a>
            ) : (
              <span aria-current="page" className="text-foreground">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
export function Table({
  caption,
  children,
}: {
  caption: string;
  children: ReactNode;
}) {
  return (
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className="overflow-x-auto rounded-md border"
    >
      <table className="w-full min-w-[28rem] border-collapse text-start text-sm">
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}
