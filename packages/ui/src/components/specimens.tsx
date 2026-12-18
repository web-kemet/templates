"use client";
import { useState, useId } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowUpRight, Check, Minus, Plus, Search } from "lucide-react";
import type { Messages } from "../messages";
import {
  Badge,
  Card,
  FormField,
  Heading,
  Input,
  Label,
  Select,
  Stack,
  Table,
  Text,
} from "./atoms";
import { Accordion, Button, Checkbox, Dialog, Pagination } from "./controls";

type Props = { m: Messages; locale: "ar" | "en" | "tr" };
export function ProductControls({ m, locale }: Props) {
  const [size, setSize] = useState(100);
  const [quantity, setQuantity] = useState(1);
  const [done, setDone] = useState(false);
  const number = new Intl.NumberFormat(locale);
  return (
    <div className="app-frame flex min-h-[32rem] flex-col justify-between rounded-xl bg-brand-soft p-6 sm:p-10">
      <div className="flex items-center justify-between gap-4 border-b border-brand/40 pb-5">
        <Text as="span" tone="small" className="text-accent-foreground">
          {m.specimen}
        </Text>
        <span
          aria-hidden="true"
          className="editorial text-3xl text-brand-strong"
        >
          b.
        </span>
      </div>
      <div className="py-8">
        <Heading
          as="h2"
          size="section"
          className="whitespace-pre-line text-accent-foreground"
        >
          {m.choice}
        </Heading>
        <div className="mt-4 max-w-sm">
          <Text className="text-sm text-accent-foreground">{m.choiceBody}</Text>
        </div>
      </div>
      <Card className="p-5 sm:p-6">
        <Stack className="gap-5">
          <fieldset>
            <legend className="mb-3 text-sm font-medium">{m.size}</legend>
            <div className="flex gap-2">
              {[100, 150].map((value) => (
                <Button
                  key={value}
                  className="flex-1"
                  variant={size === value ? "primary" : "outline"}
                  aria-pressed={size === value}
                  onClick={() => {
                    setSize(value);
                    setDone(false);
                  }}
                >
                  {value === 100 ? m.small : m.large}
                </Button>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Text tone="small">{m.quantity}</Text>
              <div className="mt-1 flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={m.decrease}
                  disabled={quantity === 1}
                  onClick={() => {
                    setQuantity(quantity - 1);
                    setDone(false);
                  }}
                >
                  <Minus />
                </Button>
                <output
                  className="min-w-8 text-center tabular-nums"
                  aria-live="polite"
                  aria-label={m.quantity}
                >
                  {number.format(quantity)}
                </output>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={m.increase}
                  disabled={quantity === 5}
                  onClick={() => {
                    setQuantity(quantity + 1);
                    setDone(false);
                  }}
                >
                  <Plus />
                </Button>
              </div>
            </div>
            <div className="text-end">
              <Text tone="small">{m.price}</Text>
              <Text className="text-2xl font-medium tabular-nums">
                <bdi>
                  {new Intl.NumberFormat(locale, {
                    style: "currency",
                    currency: "SAR",
                  }).format((size === 100 ? 25 : 35) * quantity)}
                </bdi>
              </Text>
            </div>
          </div>
          <Button
            variant="accent"
            className="w-full justify-between"
            onClick={() => setDone(true)}
          >
            {m.action}
            <ArrowUpRight aria-hidden="true" className="rtl:-scale-x-100" />
          </Button>
          <div role="status" className="min-h-10 text-sm text-success">
            {done && (
              <span className="flex gap-2">
                <Check aria-hidden="true" className="mt-1 size-4 shrink-0" />
                {m.actionDone}
              </span>
            )}
          </div>
        </Stack>
      </Card>
    </div>
  );
}
export function FormSpecimen({ m }: Props) {
  const id = useId();
  const [saved, setSaved] = useState(false);
  const schema = z.object({
    name: z.string().trim().min(2, m.nameError),
    email: z.email(m.emailError),
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "" },
    shouldFocusError: true,
  });
  return (
    <form
      noValidate
      className="grid gap-5"
      onChange={() => setSaved(false)}
      onSubmit={handleSubmit(() => setSaved(true))}
    >
      <FormField id={`${id}-name`} label={m.name} error={errors.name?.message}>
        <Input
          id={`${id}-name`}
          autoComplete="off"
          placeholder={m.namePlaceholder}
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? `${id}-name-error` : undefined}
          {...register("name")}
        />
      </FormField>
      <FormField
        id={`${id}-email`}
        label={m.email}
        error={errors.email?.message}
      >
        <Input
          id={`${id}-email`}
          dir="ltr"
          type="email"
          autoComplete="off"
          placeholder={m.emailPlaceholder}
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? `${id}-email-error` : undefined}
          {...register("email")}
        />
      </FormField>
      <Checkbox label={m.consent} />
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit">{m.submit}</Button>
        <Text tone="small">{m.formHint}</Text>
      </div>
      <div role="status" className="min-h-7 text-sm text-success">
        {saved && m.formDone}
      </div>
    </form>
  );
}
export function ActionsSpecimen({ m }: Props) {
  const [message, setMessage] = useState("");
  return (
    <Stack>
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => setMessage(m.primaryDone)}>{m.primary}</Button>
        <Dialog
          trigger={m.openDialog}
          title={m.dialogTitle}
          description={m.dialogDescription}
          closeLabel={m.close}
        >
          <Text>{m.dialogBody}</Text>
        </Dialog>
        <Button disabled variant="outline">
          {m.disabled}
        </Button>
      </div>
      <div role="status" className="min-h-6 text-sm text-success">
        {message}
      </div>
    </Stack>
  );
}
export function TableSpecimen({ m, locale }: Props) {
  const [search, setSearch] = useState("");
  const [state, setState] = useState("all");
  const [page, setPage] = useState(1);
  const id = useId();
  const rows = [
    { name: m.olive, state: "active", sku: "BUB-OLIVE" },
    { name: m.rose, state: "draft", sku: "BUB-ROSE" },
    { name: m.oat, state: "active", sku: "BUB-OAT" },
    { name: m.lavender, state: "draft", sku: "BUB-LAVENDER" },
  ].filter(
    (row) =>
      row.name
        .toLocaleLowerCase(locale)
        .includes(search.trim().toLocaleLowerCase(locale)) &&
      (state === "all" || row.state === state),
  );
  const pages = Math.max(1, Math.ceil(rows.length / 2));
  return (
    <Stack className="gap-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
        <div className="grid gap-2">
          <Label htmlFor={`${id}-search`}>{m.search}</Label>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="absolute start-3.5 top-4 size-4 text-muted-foreground"
            />
            <Input
              id={`${id}-search`}
              aria-label={m.search}
              placeholder={m.searchPlaceholder}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              className="ps-10"
            />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`${id}-state`}>{m.status}</Label>
          <Select
            id={`${id}-state`}
            aria-label={m.status}
            value={state}
            onChange={(event) => {
              setState(event.target.value);
              setPage(1);
            }}
          >
            <option value="all">{m.all}</option>
            <option value="active">{m.active}</option>
            <option value="draft">{m.draft}</option>
          </Select>
        </div>
      </div>
      <Table caption={m.tableTitle}>
        <thead className="bg-muted">
          <tr>
            <th scope="col" className="px-4 py-3 text-start font-medium">
              {m.product}
            </th>
            <th scope="col" className="px-4 py-3 text-start font-medium">
              {m.status}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.slice((page - 1) * 2, page * 2).map((row) => (
            <tr key={row.sku} className="border-t">
              <td className="px-4 py-5">
                <Text className="font-medium">{row.name}</Text>
                <Text tone="small">
                  <bdi>{row.sku}</bdi>
                </Text>
              </td>
              <td className="px-4 py-5">
                <Badge variant={row.state === "active" ? "success" : "neutral"}>
                  {row.state === "active" ? m.active : m.draft}
                </Badge>
              </td>
            </tr>
          ))}
          {!rows.length && (
            <tr>
              <td className="p-5 text-muted-foreground" colSpan={2}>
                {m.empty}
              </td>
            </tr>
          )}
        </tbody>
      </Table>
      <div
        id={id}
        className="flex flex-wrap items-center justify-between gap-4"
      >
        <Pagination
          locale={locale}
          page={page}
          pages={pages}
          label={m.pagination}
          previous={m.previous}
          next={m.next}
          onChange={setPage}
        />
        <Text tone="small">{m.tableNote}</Text>
      </div>
    </Stack>
  );
}
export function DisclosureSpecimen({ m }: Props) {
  return (
    <Accordion
      items={[
        { title: m.faqOne, content: m.faqOneBody },
        { title: m.faqTwo, content: m.faqTwoBody },
      ]}
    />
  );
}
