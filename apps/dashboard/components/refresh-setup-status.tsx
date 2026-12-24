"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
export function RefreshSetupStatus({
  label,
  pendingLabel,
}: {
  label: string;
  pendingLabel: string;
}) {
  const router = useRouter(),
    [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className="m-button m-outline"
      disabled={pending}
      aria-busy={pending}
      onClick={() => startTransition(() => router.refresh())}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
