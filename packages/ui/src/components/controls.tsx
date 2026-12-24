"use client";
import type { ComponentProps, ReactNode } from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { Accordion as AccordionPrimitive } from "@base-ui/react/accordion";
import { cva, type VariantProps } from "class-variance-authority";
import { Check, ChevronDown, X } from "lucide-react";
import { cn } from "../utils";

export const buttonVariants = cva(
  "ui-button inline-flex min-h-11 items-center justify-center gap-2 rounded-sm border px-5 py-2.5 text-sm font-medium disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "border-brand-strong bg-brand-strong text-primary-foreground",
        outline: "border-input bg-transparent text-foreground hover:bg-muted",
        accent: "border-brand-strong bg-brand-strong text-primary-foreground",
        destructive:
          "border-destructive bg-destructive text-destructive-foreground",
      },
      size: { default: "", icon: "size-11 shrink-0 px-0", small: "px-3" },
    },
    defaultVariants: { variant: "primary", size: "default" },
  },
);
export function Button({
  className,
  variant,
  size,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
export function ButtonLink({
  className,
  variant,
  size,
  ...props
}: ComponentProps<"a"> & VariantProps<typeof buttonVariants>) {
  return (
    <a
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
export function Checkbox({
  label,
  ...props
}: Omit<CheckboxPrimitive.Root.Props, "children"> & { label: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
      <CheckboxPrimitive.Root
        className="flex size-5 shrink-0 items-center justify-center rounded-sm border border-input bg-background data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground"
        {...props}
      >
        <CheckboxPrimitive.Indicator>
          <Check aria-hidden="true" className="size-4" />
        </CheckboxPrimitive.Indicator>
      </CheckboxPrimitive.Root>
      {label}
    </label>
  );
}
export function Dialog({
  trigger,
  title,
  description,
  children,
  closeLabel,
}: {
  trigger: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
  closeLabel: string;
}) {
  return (
    <DialogPrimitive.Root>
      <DialogPrimitive.Trigger render={<Button variant="outline" />}>
        {trigger}
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-overlay" />
        <DialogPrimitive.Popup className="fixed inset-0 z-50 m-auto flex h-fit max-h-[85dvh] w-[calc(100%-2.5rem)] max-w-lg flex-col gap-5 overflow-y-auto rounded-lg bg-background p-7 shadow-soft outline-none">
          <div className="flex items-start justify-between gap-4">
            <DialogPrimitive.Title className="editorial text-3xl">
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              render={
                <Button variant="outline" size="icon" aria-label={closeLabel} />
              }
            >
              <X aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>
          <DialogPrimitive.Description className="text-sm text-muted-foreground">
            {description}
          </DialogPrimitive.Description>
          {children}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
export function MobileDrawer({
  label,
  title,
  children,
  closeLabel,
}: {
  label: ReactNode;
  title: string;
  children: ReactNode;
  closeLabel: string;
}) {
  return (
    <DialogPrimitive.Root>
      <DialogPrimitive.Trigger render={<Button variant="outline" />}>
        {label}
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-overlay" />
        <DialogPrimitive.Popup className="fixed inset-y-0 end-0 z-50 flex w-[min(22rem,90vw)] flex-col gap-6 overflow-y-auto bg-background p-6 outline-none">
          <div className="flex items-center justify-between gap-4">
            <DialogPrimitive.Title className="text-xl font-medium">
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              render={
                <Button variant="outline" size="icon" aria-label={closeLabel} />
              }
            >
              <X aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>
          <DialogPrimitive.Description className="sr-only">
            {title}
          </DialogPrimitive.Description>
          {children}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
export function MobileDrawerLink({
  className,
  children,
  ...props
}: ComponentProps<"a">) {
  return (
    <DialogPrimitive.Close
      nativeButton={false}
      role="link"
      render={
        <a
          className={cn("ui-link flex min-h-12 items-center", className)}
          {...props}
        />
      }
    >
      {children}
    </DialogPrimitive.Close>
  );
}
export function Accordion({
  items,
}: {
  items: { title: string; content: string }[];
}) {
  return (
    <AccordionPrimitive.Root className="border-t">
      {items.map((item) => (
        <AccordionPrimitive.Item key={item.title} className="border-b">
          <AccordionPrimitive.Header>
            <AccordionPrimitive.Trigger className="group flex min-h-16 w-full items-center justify-between gap-6 py-4 text-start font-medium">
              {item.title}
              <ChevronDown
                aria-hidden="true"
                className="size-4 shrink-0 transition-transform group-data-panel-open:rotate-180"
              />
            </AccordionPrimitive.Trigger>
          </AccordionPrimitive.Header>
          <AccordionPrimitive.Panel className="pb-5 text-sm text-muted-foreground">
            {item.content}
          </AccordionPrimitive.Panel>
        </AccordionPrimitive.Item>
      ))}
    </AccordionPrimitive.Root>
  );
}
export function Pagination({
  locale = "en",
  page,
  pages,
  label,
  previous,
  next,
  onChange,
}: {
  locale?: "ar" | "en" | "tr";
  page: number;
  pages: number;
  label: string;
  previous: string;
  next: string;
  onChange: (page: number) => void;
}) {
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-3">
      <Button
        variant="outline"
        size="small"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        {previous}
      </Button>
      <span className="text-sm" aria-live="polite">
        {new Intl.NumberFormat(locale).format(page)} /{" "}
        {new Intl.NumberFormat(locale).format(pages)}
      </span>
      <Button
        variant="outline"
        size="small"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
      >
        {next}
      </Button>
    </nav>
  );
}
