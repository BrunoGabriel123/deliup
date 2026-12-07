import { cn, formatCents } from "@deliup/utils";
import type { ReactNode } from "react";

export function Logo({
  inverted = false,
  withWordmark = true,
}: {
  inverted?: boolean;
  withWordmark?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="8" fill={inverted ? "#0D9488" : "#10233E"} />
        <path
          d="M9.2 13h13.6l-1.15 9.4a2 2 0 0 1-2 1.8H12.3a2 2 0 0 1-2-1.8L9.2 13Z"
          fill="none"
          stroke="white"
          strokeWidth="1.6"
        />
        <path
          d="M12.2 13c.2-2.3 1.8-4 3.8-4s3.6 1.7 3.8 4"
          fill="none"
          stroke="white"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M16 15.2v5.2M16 15.2l2.1 2.1M16 15.2 13.9 17.3"
          fill="none"
          stroke="#5EEAD4"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {withWordmark ? (
        <span className={cn("text-lg font-semibold tracking-tight", inverted ? "text-white" : "text-ink")}>
          deliup
        </span>
      ) : null}
    </span>
  );
}

export function Money({
  cents,
  className,
}: {
  cents: number | null | undefined;
  className?: string;
}) {
  return (
    <span className={cn("tabular-nums", className)}>
      {cents === null || cents === undefined ? "—" : formatCents(cents)}
    </span>
  );
}

const STATUS_TONE: Record<string, string> = {
  CREATED: "bg-info-bg text-info",
  AWAITING_CONFIRMATION: "bg-warning-bg text-warning",
  CONFIRMED: "bg-info-bg text-info",
  PREPARING: "bg-warning-bg text-warning",
  READY: "bg-success-bg text-action",
  OUT_FOR_DELIVERY: "bg-success-bg text-action",
  DELIVERED: "bg-success-bg text-action",
  REJECTED: "bg-danger-bg text-danger",
  CANCELLED: "bg-danger-bg text-danger",
  DELIVERY_FAILED: "bg-danger-bg text-danger",
  pending: "bg-warning-bg text-warning",
  active: "bg-success-bg text-action",
  suspended: "bg-danger-bg text-danger",
  invited: "bg-info-bg text-info",
};

export function StatusBadge({ status, label }: { status: string; label: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
        STATUS_TONE[status] ?? "bg-ink/5 text-ink",
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {label}
    </span>
  );
}

export function Rating({ value, count }: { value?: number | null; count?: number }) {
  if (value === null || value === undefined) {
    return <span className="text-sm text-ink-soft">Sem avaliações</span>;
  }
  return (
    <span className="text-sm text-ink">
      <span className="font-semibold tabular-nums">{value.toFixed(1).replace(".", ",")}</span>
      {count !== undefined ? <span className="text-ink-soft"> ({count})</span> : null}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-[8px] bg-ink/10", className)} aria-hidden />;
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-[16px] border border-dashed border-line bg-surface px-6 py-12 text-center">
      <h2 className="text-lg font-semibold">{title}</h2>
      {description ? <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">{description}</p> : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = "Não foi possível carregar",
  description = "A informação continua no servidor. Você pode tentar de novo.",
  requestId,
  onRetry,
}: {
  title?: string;
  description?: string;
  requestId?: string;
  onRetry?: () => void;
}) {
  return (
    <div role="alert" className="rounded-[16px] bg-danger-bg px-6 py-8 text-danger">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-2 text-sm">{description}</p>
      {requestId ? <p className="mt-2 text-xs opacity-80">Referência {requestId}</p> : null}
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 min-h-11 rounded-[8px] bg-danger px-4 text-sm font-semibold text-white"
        >
          Tentar de novo
        </button>
      ) : null}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow ? <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-soft">{eyebrow}</p> : null}
        <h1 className="mt-1 text-[28px] font-semibold leading-8 tracking-tight">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-sm text-ink-soft">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
