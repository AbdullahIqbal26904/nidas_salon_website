"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/layout/PageHeader";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import Spinner from "@/components/ui/Spinner";
import { LockIcon, RefreshIcon } from "@/components/ui/icons";
import { selectIsOwner } from "@/features/auth/authSlice";
import { useNow } from "@/lib/hooks/useNow";
import { relativeTime, toDayString } from "@/lib/utils/dates";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import { fetchIncome, incomeActivity, incomeReportCleared, ownerPasswordCleared, selectIncome } from "../incomeSlice";
import { describeIncomeRange, LARGE_RANGE_DAYS, rangeDayCount } from "../incomeUtils";
import AuditSection from "./AuditSection";
import IncomeChart from "./IncomeChart";
import IncomeFilterBar from "./IncomeFilterBar";
import IncomeSummaryCards from "./IncomeSummaryCards";
import OwnerPasswordPrompt from "./OwnerPasswordPrompt";
import PaymentMethodsCard from "./PaymentMethodsCard";

/** Refetch on returning to the tab when the report is older than this. */
const STALE_MS = 60_000;
/** Activity pings (which push back the idle lock) are sent at most this often. */
const ACTIVITY_THROTTLE_MS = 30_000;

export default function IncomePage() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const isOwner = useAppSelector(selectIsOwner);
  const { ownerPassword, range, report, reportQuery, status, error, blocked, fetchedAt } = useAppSelector(selectIncome);
  const unlocked = !!ownerPassword;
  const loading = status === "loading";
  const now = useNow();

  // Every fetch goes through one effect, so it is aborted when the range changes or the page closes.
  const [reloadToken, setReloadToken] = useState(0);
  const rangeKey = JSON.stringify(range);
  useEffect(() => {
    if (!unlocked || !isOwner) return;
    const request = dispatch(fetchIncome());
    return () => request.abort();
  }, [unlocked, isOwner, rangeKey, reloadToken, dispatch]);

  // Don't keep the report in memory after leaving the page.
  useEffect(() => () => void dispatch(incomeReportCleared()), [dispatch]);

  // Not the owner (or the server just said so): leave. The route also checks on the server.
  useEffect(() => {
    if (isOwner) return;
    if (blocked === "forbidden") dispatch(showToast("Income is available to the owner only.", "error"));
    router.replace("/dashboard");
  }, [isOwner, blocked, router, dispatch]);

  // Fresh numbers when coming back to the tab.
  const fetchedAtRef = useRef(fetchedAt);
  useEffect(() => {
    fetchedAtRef.current = fetchedAt;
  }, [fetchedAt]);
  useEffect(() => {
    if (!unlocked) return;
    const onReturn = () => {
      const last = fetchedAtRef.current;
      if (document.visibilityState === "visible" && last && Date.now() - last > STALE_MS) setReloadToken((n) => n + 1);
    };
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("focus", onReturn);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("focus", onReturn);
    };
  }, [unlocked]);

  // Using the page keeps the password alive (see useOwnerPasswordIdleLock).
  useEffect(() => {
    if (!unlocked) return;
    let last = 0;
    const onActivity = () => {
      if (Date.now() - last < ACTIVITY_THROTTLE_MS) return;
      last = Date.now();
      dispatch(incomeActivity());
    };
    window.addEventListener("pointerdown", onActivity);
    window.addEventListener("keydown", onActivity);
    return () => {
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("keydown", onActivity);
    };
  }, [unlocked, dispatch]);

  const bounds = useMemo(
    () => (reportQuery ? { start: new Date(reportQuery.start_date), end: new Date(reportQuery.end_date) } : null),
    [reportQuery],
  );

  if (!isOwner) {
    return (
      <div className="flex justify-center py-24 text-stone-400">
        <Spinner />
      </div>
    );
  }

  if (blocked === "not_configured") {
    return (
      <>
        <PageHeader title="Income" />
        <Card>
          <EmptyState
            title="Income tracking is not configured on the server."
            description="The owner password hasn't been set up on the backend yet. Ask your developer to configure it, then try again."
            action={
              <Button variant="secondary" onClick={() => setReloadToken((n) => n + 1)} loading={loading}>
                Try again
              </Button>
            }
          />
        </Card>
      </>
    );
  }

  if (!unlocked) {
    return (
      <>
        <PageHeader title="Income" description="Owner-only view of income, expenses and net." />
        <OwnerPasswordPrompt />
      </>
    );
  }

  const rangeLabel = describeIncomeRange(range, new Date(now));
  const longRange = rangeDayCount(range, new Date(now)) > LARGE_RANGE_DAYS;
  const fileLabel = bounds ? `${toDayString(bounds.start)}_to_${toDayString(bounds.end)}` : "report";

  return (
    <>
      <PageHeader
        title="Income"
        description={`${rangeLabel}${fetchedAt && !loading ? ` · Updated ${now - fetchedAt < 60_000 ? "just now" : relativeTime(new Date(fetchedAt), new Date(now))}` : ""}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => setReloadToken((n) => n + 1)} disabled={loading}>
              <RefreshIcon className={loading ? "size-4 animate-spin" : "size-4"} /> Refresh
            </Button>
            <Button variant="secondary" onClick={() => dispatch(ownerPasswordCleared())} title="Forget the owner password now">
              <LockIcon /> Lock
            </Button>
          </>
        }
      />

      <Card className="mb-6 p-4">
        <IncomeFilterBar />
        {longRange && loading && (
          <p className="mt-3 flex items-center gap-2 text-xs text-stone-500">
            <Spinner /> Loading a long range: every record is included, so this can take a moment.
          </p>
        )}
      </Card>

      {error && (
        <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error.message}</span>
          <Button size="sm" variant="secondary" onClick={() => setReloadToken((n) => n + 1)}>
            Try again
          </Button>
        </div>
      )}

      {!report || !bounds ? (
        loading || status === "idle" ? (
          <Card className="flex flex-col items-center justify-center gap-3 py-24 text-sm text-stone-500">
            <Spinner />
            Loading income…
          </Card>
        ) : null
      ) : (
        <div className="space-y-6">
          <IncomeSummaryCards report={report} loading={loading} />
          <div className="grid gap-6 xl:grid-cols-3">
            <div className="min-w-0 xl:col-span-2">
              <IncomeChart report={report} start={bounds.start} end={bounds.end} />
            </div>
            <PaymentMethodsCard orders={report.audit.orders} />
          </div>
          <AuditSection report={report} fileLabel={fileLabel} />
        </div>
      )}
    </>
  );
}
