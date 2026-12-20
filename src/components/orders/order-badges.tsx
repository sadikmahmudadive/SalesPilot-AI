import { Badge } from "@/components/ui/badge";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_VARIANTS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_VARIANTS,
} from "@/config/order-labels";
import { formatCodRiskBadge, type CodRiskSummary } from "@/schemas/cod-risk";
import type { OrderStatus, PaymentStatus } from "@/schemas/order";

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge variant={ORDER_STATUS_VARIANTS[status]}>{ORDER_STATUS_LABELS[status]}</Badge>;
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return <Badge variant={PAYMENT_STATUS_VARIANTS[status]}>{PAYMENT_STATUS_LABELS[status]}</Badge>;
}

/** Shown when a hold ran out and the sweep has not cancelled the order yet. */
export function ExpiredBadge() {
  return <Badge variant="destructive">Expired</Badge>;
}

const RISK_STYLE: Record<CodRiskSummary["level"], string> = {
  high: "border-destructive/40 bg-destructive/10 text-destructive",
  medium: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  low: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  unknown: "border-border bg-muted/40 text-muted-foreground",
};

/** Delivery-history risk badge, e.g. `"Delivered 12/14 · Returned 2"`. */
export function CodRiskBadge({ risk }: { risk?: CodRiskSummary | null }) {
  if (!risk) return null;
  return (
    <Badge variant="outline" className={RISK_STYLE[risk.level]}>
      {formatCodRiskBadge(risk)}
    </Badge>
  );
}
