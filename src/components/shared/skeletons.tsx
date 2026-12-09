import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "cn";

/**
 * Content-shaped loading placeholders. Each one keeps roughly the footprint of what it stands in for,
 * so the layout does not jump when the data arrives. Spinners stay only inside buttons (pending actions).
 */

/** Visually hidden label so screen readers still hear that something is loading. */
function LoadingLabel({ label }: { label: string }) {
  return <span className="sr-only">{label}</span>;
}

/** A grid of integration-style cards: icon, title, two lines of text, a button row. */
export function CardGridSkeleton({
  count = 3,
  label = "Loading",
  className,
}: {
  count?: number;
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn("grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3", className)}
    >
      <LoadingLabel label={label} />
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          aria-hidden="true"
          className="space-y-4 rounded-2xl border border-border/60 bg-card p-5"
        >
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-20" />
            </div>
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-8 flex-1 rounded-xl" />
            <Skeleton className="h-8 w-10 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** A small settings form: a few label + input pairs and a row of buttons. */
export function FormSkeleton({
  fields = 2,
  columns = 1,
  label = "Loading",
}: {
  fields?: number;
  columns?: 1 | 2 | 3;
  label?: string;
}) {
  const grid = columns === 3 ? "md:grid-cols-3" : columns === 2 ? "md:grid-cols-2" : "";
  return (
    <div role="status" className="space-y-4">
      <LoadingLabel label={label} />
      <div aria-hidden="true" className={cn("grid grid-cols-1 gap-4", grid)}>
        {Array.from({ length: fields }, (_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-9 w-full" />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="flex gap-2">
        <Skeleton className="h-8 w-16" />
        <Skeleton className="h-8 w-14" />
        <Skeleton className="h-8 w-24" />
      </div>
    </div>
  );
}

/** Table rows (md+) / stacked cards (below md), for list views with their own loading flag. */
export function TableSkeleton({ rows = 6, label = "Loading" }: { rows?: number; label?: string }) {
  return (
    <div role="status">
      <LoadingLabel label={label} />
      <div
        aria-hidden="true"
        className="hidden overflow-hidden rounded-xl border border-border/60 md:block"
      >
        <div className="flex items-center gap-4 border-b bg-muted/30 px-4 py-3">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-3 w-16" />
          <Skeleton className="ml-auto h-3 w-16" />
        </div>
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-4 border-b px-4 py-4 last:border-b-0">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-5 w-20 rounded-full" />
            <Skeleton className="ml-auto h-4 w-24" />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="space-y-3 md:hidden">
        {Array.from({ length: Math.min(rows, 4) }, (_, i) => (
          <div key={i} className="space-y-3 rounded-xl border border-border/60 p-4">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Analytics: a row of KPI tiles and two chart panels. */
export function AnalyticsSkeleton() {
  return (
    <div role="status" className="space-y-6">
      <LoadingLabel label="Loading analytics" />
      <div aria-hidden="true" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Card key={i} size="sm">
            <CardContent className="flex flex-col gap-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-20" />
              <Skeleton className="h-3 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div aria-hidden="true" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {Array.from({ length: 2 }, (_, i) => (
          <Card key={i}>
            <CardContent className="space-y-4">
              <Skeleton className="h-5 w-40" />
              <div className="flex h-48 items-end gap-2">
                {[40, 65, 50, 80, 55, 70, 45, 90, 60, 75].map((h, j) => (
                  <Skeleton key={j} className="flex-1 rounded-sm" style={{ height: `${h}%` }} />
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

/** A short vertical list of text rows (pickers, sidebars). */
export function LinesSkeleton({ rows = 3, label = "Loading" }: { rows?: number; label?: string }) {
  return (
    <div role="status" className="space-y-2">
      <LoadingLabel label={label} />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} aria-hidden="true" className="flex items-center justify-between gap-3">
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-4 w-14" />
        </div>
      ))}
    </div>
  );
}
