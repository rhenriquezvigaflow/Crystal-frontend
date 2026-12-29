import React, { useCallback, useEffect, useMemo, useState } from "react";

import { fetchLagoons, type LagoonAccess } from "../api/lagoonsApi";
import type { ProductType } from "../modules/shared/product/types";
import { useAuth } from "../auth/useAuth";
import { ApiError } from "../auth/authApi";
import { normalizeLagoonId } from "./lagoonAliases";
import {
  LagoonsContext,
  type LagoonsContextValue,
  type LagoonsState,
} from "./lagoonsContextValue";

function getLocalHighlandsPark(lagoons: LagoonAccess[]): LagoonAccess {
  const paraguay = lagoons.find((lagoon) =>
    lagoon.country_id !== null && lagoon.country_name?.trim().toLowerCase() === "paraguay"
  );
  return {
    lagoon_id: "highlandspark",
    lagoon_name: "Highlands Park",
    country_id: paraguay?.country_id ?? null,
    country_name: paraguay?.country_name ?? "Paraguay",
    scada_layout: "layout2",
    timezone: "America/Asuncion",
    ip: null,
    enable: true,
    can_view: true,
    can_edit: false,
    can_control: false,
    product_type: "crystal",
    localSceneOnly: true,
  };
}

function getLagoonsError(err: unknown): { message: string; status: number | null } {
  if (err instanceof ApiError) {
    if (err.status === 403) {
      return { message: "Access not allowed", status: 403 };
    }
    return { message: err.message || "Error loading lagoons", status: err.status };
  }

  if (err instanceof Error) {
    return { message: err.message || "Error loading lagoons", status: null };
  }

  return { message: "Error loading lagoons", status: null };
}

export function LagoonsProvider({
  children,
  productType,
}: {
  children: React.ReactNode;
  productType: ProductType;
}) {
  const { isAuthenticated } = useAuth();
  const [state, setState] = useState<LagoonsState>({
    lagoons: [],
    loading: false,
    error: null,
    errorStatus: null,
  });

  const refresh = useCallback(async () => {
    if (!isAuthenticated) {
      setState({ lagoons: [], loading: false, error: null, errorStatus: null });
      return;
    }

    setState((prev) => ({
      ...prev,
      loading: true,
      error: null,
      errorStatus: null,
    }));

    try {
      const data = await fetchLagoons(productType);
      const visible = data.filter((lagoon) => lagoon.can_view && lagoon.enable);
      const hasHighlandsPark = data.some((lagoon) => lagoon.lagoon_id === "highlandspark");
      if (import.meta.env.DEV && productType === "crystal" && !hasHighlandsPark) {
        visible.push(getLocalHighlandsPark(visible));
      }
      setState({
        lagoons: visible,
        loading: false,
        error: null,
        errorStatus: null,
      });
    } catch (err: unknown) {
      const { message, status } = getLagoonsError(err);
      setState({
        lagoons: [],
        loading: false,
        error: message,
        errorStatus: status,
      });
    }
  }, [isAuthenticated, productType]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refresh();
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [refresh]);

  const value = useMemo<LagoonsContextValue>(
    () => ({
      ...state,
      refresh,
      getLagoonById: (lagoonId: string) =>
        state.lagoons.find((lagoon) => lagoon.lagoon_id === normalizeLagoonId(lagoonId)) ?? null,
    }),
    [refresh, state],
  );

  return <LagoonsContext.Provider value={value}>{children}</LagoonsContext.Provider>;
}
