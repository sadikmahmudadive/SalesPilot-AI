"use client";

/**
 * Integrations > Platform: connect this workspace's Facebook Page for Messenger. Paste a Page access
 * token; the server finds the Page from it and subscribes the platform's Meta app to the Page's
 * messages. The token is write-only (the API never returns it).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Copy, Loader2, MessagesSquare, XCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormSkeleton } from "@/components/shared/skeletons";
import { ApiError, apiFetch } from "@/lib/api/client";
import type { MessengerConnectionSummary } from "@/schemas/messenger-connection";

const API = "/api/integrations/messenger";

const messageOf = (err: unknown, fallback: string) =>
  err instanceof ApiError ? err.message : fallback;

function StatusLine({ summary }: { summary: MessengerConnectionSummary }) {
  if (!summary.connected) {
    return <p className="text-xs text-muted-foreground">Not connected</p>;
  }
  if (!summary.enabled) {
    return (
      <p className="text-xs text-amber-600">
        Connected but disabled: messages are not sent or received
      </p>
    );
  }
  if (summary.lastTestResult === "failed") {
    return (
      <p className="inline-flex items-center gap-1.5 text-xs text-destructive">
        <XCircle className="h-3.5 w-3.5" />
        Test failed — paste a fresh Page token
      </p>
    );
  }
  return (
    <p className="inline-flex items-center gap-1.5 text-xs text-emerald-600">
      <CheckCircle2 className="h-3.5 w-3.5" />
      Connected: {summary.pageName ?? summary.pageId}
    </p>
  );
}

type Busy = "save" | "test" | "delete" | "toggle";

export function MessengerCard() {
  const [summary, setSummary] = useState<MessengerConnectionSummary | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState<Busy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);

  const apply = useCallback((next: MessengerConnectionSummary) => {
    setSummary(next);
    setToken("");
    setError(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    apiFetch<MessengerConnectionSummary>(API)
      .then((s) => {
        if (!cancelled) apply(s);
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(messageOf(err, "Couldn't load the Messenger connection"));
      });
    return () => {
      cancelled = true;
    };
  }, [apply]);

  /** Runs one action at a time (double-submit guard). */
  async function run(kind: Busy, action: () => Promise<void>, fallback: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(kind);
    setError(null);
    try {
      await action();
    } catch (err) {
      const msg = messageOf(err, fallback);
      setError(msg);
      toast.error(msg);
    } finally {
      lock.current = false;
      setBusy(null);
    }
  }

  const saveToken = () =>
    run(
      "save",
      async () => {
        const next = await apiFetch<MessengerConnectionSummary>(API, {
          method: "PUT",
          body: { accessToken: token, enabled: true },
        });
        apply(next);
        toast.success(`Connected ${next.pageName ?? "your Page"}`);
      },
      "Couldn't connect the Page",
    );

  const toggle = () =>
    run(
      "toggle",
      async () => {
        const next = await apiFetch<MessengerConnectionSummary>(API, {
          method: "PUT",
          body: { enabled: !summary?.enabled },
        });
        apply(next);
        toast.success(next.enabled ? "Messenger enabled" : "Messenger disabled");
      },
      "Couldn't change the Messenger connection",
    );

  const test = () =>
    run(
      "test",
      async () => {
        const next = await apiFetch<MessengerConnectionSummary>(`${API}/test`, { method: "POST" });
        apply(next);
        if (next.lastTestResult === "ok") toast.success("Page token works");
        else toast.error("Meta did not accept the saved Page token");
      },
      "Couldn't test the Page",
    );

  const disconnect = () => {
    if (!confirm("Disconnect this Facebook Page? Its messages will stop reaching this workspace."))
      return;
    void run(
      "delete",
      async () => {
        await apiFetch<void>(API, { method: "DELETE" });
        apply(await apiFetch<MessengerConnectionSummary>(API));
        toast.success("Facebook Page disconnected");
      },
      "Couldn't disconnect the Page",
    );
  };

  const webhookUrl =
    typeof window !== "undefined" && summary
      ? `${window.location.origin}${summary.webhookUrl}`
      : "";

  return (
    <div className="rounded-2xl border border-border/60 bg-card p-5 space-y-4 md:col-span-2">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
            <MessagesSquare className="h-4 w-4" /> Facebook Page (Messenger)
          </h3>
          <p className="text-xs text-muted-foreground">
            Customers message your Page; the AI and your team reply from the inbox. Replies are
            possible for 24 hours after the customer&apos;s last message.
          </p>
        </div>
        {summary ? <StatusLine summary={summary} /> : null}
      </div>

      {loadError ? (
        <p className="text-xs text-destructive">{loadError}</p>
      ) : !summary ? (
        <FormSkeleton fields={1} columns={1} label="Loading connection" />
      ) : (
        <div className="space-y-4">
          <form
            className="space-y-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              void saveToken();
            }}
          >
            <Label htmlFor="fb-page-token">
              {summary.connected ? "Replace the Page access token" : "Page access token"}
            </Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="fb-page-token"
                type="password"
                autoComplete="new-password"
                value={token}
                disabled={busy !== null}
                onChange={(e) => setToken(e.target.value)}
                placeholder={
                  summary.connected
                    ? "Saved — paste a new one to replace it"
                    : "Paste the Page access token"
                }
                className="sm:flex-1"
              />
              <Button type="submit" size="sm" disabled={busy !== null || token.trim().length < 20}>
                {busy === "save" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {summary.connected ? "Replace" : "Connect Page"}
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              We find the Page from the token. The token needs the pages_messaging and
              pages_manage_metadata permissions.
            </p>
            {error ? <p className="text-xs text-destructive">{error}</p> : null}
          </form>

          {summary.connected ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy !== null}
                onClick={() => void toggle()}
              >
                {busy === "toggle" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {summary.enabled ? "Disable" : "Enable"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy !== null}
                onClick={() => void test()}
              >
                {busy === "test" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Test
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy !== null}
                onClick={disconnect}
              >
                {busy === "delete" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Disconnect
              </Button>
            </div>
          ) : null}
        </div>
      )}

      {summary ? (
        <div className="space-y-2 rounded-xl border bg-muted/20 px-3 py-2 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-medium text-foreground">
                Webhook URL (the platform&apos;s Meta app, Page subscription)
              </p>
              <p className="truncate font-mono text-muted-foreground">
                {webhookUrl || summary.webhookUrl}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(webhookUrl || summary.webhookUrl);
                toast.success("Webhook URL copied");
              }}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 font-medium hover:bg-muted"
            >
              <Copy className="h-3 w-3" /> Copy
            </button>
          </div>
          <p
            className={
              summary.platformWebhookReady
                ? "text-muted-foreground"
                : "inline-flex items-center gap-1.5 text-amber-600"
            }
          >
            {summary.platformWebhookReady ? null : <AlertTriangle className="h-3.5 w-3.5" />}
            Messenger uses the same Meta app, verify token and app secret as WhatsApp, set by the
            platform admin.
            {summary.platformWebhookReady
              ? ""
              : " They are not configured yet, so no messages can arrive."}
          </p>
        </div>
      ) : null}
    </div>
  );
}
