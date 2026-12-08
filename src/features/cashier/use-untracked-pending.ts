"use client";

import { useEffect, useEffectEvent, useMemo, useRef } from "react";
import type { DepositList } from "@/shared/api/contracts";
import type { Resource } from "./use-resource";

const HISTORY_REFRESH_MS = 5_000;

// PENDING deposits this tab isn't polling: created in another tab or after a lost response.
export function useUntrackedPending(
  deposits: Resource<DepositList>,
  trackedId: string | undefined,
  onSettled: () => void,
): void {
  const { data, version, refresh } = deposits;
  const untracked = useMemo(
    () => new Set(data?.items.filter((d) => d.status === "PENDING" && d.id !== trackedId).map((d) => d.id)),
    [data, trackedId],
  );
  const previous = useRef<Set<string>>(new Set());
  const notifySettled = useEffectEvent(onSettled);

  useEffect(() => {
    if (!data) return;
    const settled = [...previous.current].some((id) => data.items.some((d) => d.id === id && d.status !== "PENDING"));
    previous.current = untracked;
    if (settled) notifySettled();
  }, [data, untracked]);

  useEffect(() => {
    if (untracked.size === 0) return;
    const timer = setTimeout(refresh, HISTORY_REFRESH_MS);
    return () => clearTimeout(timer);
  }, [version, untracked.size, refresh]);
}
