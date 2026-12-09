"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiFailure, ApiResult } from "../api/api-client";

export interface Resource<T> {
  data?: T;
  failure?: ApiFailure;
  isLoading: boolean;
  isRefreshing: boolean;
  version: number;
  refresh: () => void;
}

interface State<T> {
  data?: T;
  failure?: ApiFailure;
  inFlight: boolean;
  version: number;
}

function settle<T>(prev: State<T>, result: ApiResult<T>): State<T> {
  return {
    data: result.ok ? result.data : prev.data,
    failure: result.ok ? undefined : result.failure,
    inFlight: false,
    version: prev.version + 1,
  };
}

export function useResource<T>(load: (signal: AbortSignal) => Promise<ApiResult<T>>): Resource<T> {
  const [state, setState] = useState<State<T>>({ inFlight: true, version: 0 });
  const controllerRef = useRef<AbortController | null>(null);

  const start = useCallback(
    (onResult: (result: ApiResult<T>) => void) => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      void load(controller.signal).then((result) => {
        if (!controller.signal.aborted) onResult(result);
      });
      return controller;
    },
    [load],
  );

  const refresh = useCallback(() => {
    setState((prev) => (prev.inFlight ? prev : { ...prev, inFlight: true }));
    start((result) => setState((prev) => settle(prev, result)));
  }, [start]);

  useEffect(() => {
    const controller = start((result) => setState((prev) => settle(prev, result)));
    return () => controller.abort();
  }, [start]);

  return {
    data: state.data,
    failure: state.failure,
    isLoading: state.inFlight && state.data === undefined,
    isRefreshing: state.inFlight && state.data !== undefined,
    version: state.version,
    refresh,
  };
}
