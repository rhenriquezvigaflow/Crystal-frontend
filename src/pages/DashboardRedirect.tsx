import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiActivity, FiClock, FiGrid, FiRefreshCw, FiWifi, FiWifiOff, FiX } from "react-icons/fi";

import Sidebar from "../components/Sidebar";
import TopBar from "../components/TopBar";
import { httpClient } from "../api/httpClient";
import type { LagoonAccess } from "../api/lagoonsApi";
import { API_WS } from "../config/api";
import { useAuth } from "../auth/useAuth";
import { useLagoons } from "../lagoons/useLagoons";
import { productApiPath, productWsPath } from "../modules/shared/api/productEndpoints";
import { useProduct } from "../modules/shared/product/useProduct";
import { productLagoonPath } from "../modules/shared/routing/paths";

type Status = { status: "online" | "offline" | "unknown"; ts: string | null; received: number };

const HIGHLANDS_PARK_ID = "highlandspark";

function formatDate(ts: string | null, timezone: string | null) {
  if (!ts) return "No data";
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) return "No data";
  try {
    return new Intl.DateTimeFormat("es-CL", { dateStyle: "short", timeStyle: "medium", timeZone: timezone || "UTC" }).format(date);
  } catch {
    return new Intl.DateTimeFormat("es-CL", { dateStyle: "short", timeStyle: "medium", timeZone: "UTC" }).format(date) + " UTC";
  }
}

export default function DashboardRedirect() {
  const { accessToken, logout } = useAuth();
  const { lagoons, loading, error, refresh } = useLagoons();
  const product = useProduct();
  const navigate = useNavigate();
  const [statuses, setStatuses] = useState<Record<string, Status>>({});
  const [higlandsStatus, setHiglandsStatus] = useState<Status["status"]>("unknown");
  const [now, setNow] = useState(() => Date.now());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const sortedLagoons = useMemo(() => {
    const order = new Intl.Collator("en", { sensitivity: "base" });
    return [...lagoons].sort((a, b) =>
      order.compare(a.country_name?.trim() || "No country", b.country_name?.trim() || "No country") ||
      order.compare(a.lagoon_name, b.lagoon_name) ||
      a.lagoon_id.localeCompare(b.lagoon_id),
    );
  }, [lagoons]);
  const ids = useMemo(() => lagoons
    .filter((lagoon) => !lagoon.localSceneOnly)
    .map((lagoon) => lagoon.lagoon_id)
    .sort()
    .join("|"), [lagoons]);
  const hasHighlandsHealth = Boolean(accessToken) && product.id === "crystal" &&
    lagoons.some((lagoon) => lagoon.lagoon_id === HIGHLANDS_PARK_ID);

  useEffect(() => {
    if (!hasHighlandsHealth) return;
    const controller = new AbortController();
    let timer: number;

    const refreshHealth = async () => {
      const started = Date.now();
      try {
        const { data } = await httpClient.get<{ status: unknown }>(
          productApiPath("crystal", "/dashboard/higlands-park/status"),
          { signal: controller.signal, timeout: 3000 },
        );
        const { status } = data;
        if (!controller.signal.aborted) {
          setHiglandsStatus(status === "online" || status === "offline" ? status : "unknown");
        }
      } catch {
        if (!controller.signal.aborted) setHiglandsStatus("unknown");
      } finally {
        if (!controller.signal.aborted) {
          timer = window.setTimeout(refreshHealth, Math.max(0, 1000 - (Date.now() - started)));
        }
      }
    };

    void refreshHealth();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [hasHighlandsHealth]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", onKeyDown); };
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!accessToken || !ids) return;
    let stopped = false;
    const sockets = new Set<WebSocket>();
    const timers = new Set<number>();
    const connect = (id: string) => {
      if (stopped) return;
      const socket = new WebSocket(`${API_WS}${productWsPath(product.id, id)}`, ["scada.v1", `bearer.${accessToken}`]);
      sockets.add(socket);
      socket.onmessage = (event) => {
        try {
          const msg: unknown = JSON.parse(String(event.data));
          if (!msg || typeof msg !== "object") return;
          const data = msg as Record<string, unknown>;
          if (data.type === "ping") return;
          const status = data.plc_status === "online" || data.plc_status === "offline" ? data.plc_status : "unknown";
          setStatuses((prev) => ({ ...prev, [id]: { status, ts: typeof data.ts === "string" ? data.ts : null, received: Date.now() } }));
        } catch { /* Ignore malformed messages until the next snapshot. */ }
      };
      socket.onclose = () => {
        sockets.delete(socket);
        if (stopped) return;
        setStatuses((prev) => ({ ...prev, [id]: { status: "unknown", ts: prev[id]?.ts ?? null, received: 0 } }));
        const timer = window.setTimeout(() => { timers.delete(timer); connect(id); }, 5000 + Math.random() * 3000);
        timers.add(timer);
      };
    };
    ids.split("|").forEach(connect);
    return () => { stopped = true; timers.forEach(window.clearTimeout); sockets.forEach((socket) => socket.close()); };
  }, [accessToken, ids, product.id]);

  const isConnected = (lagoon: LagoonAccess) => {
    const item = statuses[lagoon.lagoon_id];
    if (lagoon.lagoon_id === HIGHLANDS_PARK_ID && !item?.ts) {
      return hasHighlandsHealth && higlandsStatus === "online";
    }
    if (item && item.status !== "unknown" && now - item.received < 30000) {
      return item.status === "online";
    }
    return false;
  };
  const connected = sortedLagoons.filter(isConnected).length;
  const disconnected = sortedLagoons.length - connected;

  return (
    <div className="min-h-screen text-slate-900">
      <div className="xl:grid xl:min-h-screen xl:grid-cols-[260px_minmax(0,1fr)] xl:grid-rows-[auto_minmax(0,1fr)]">
        <div className="hidden xl:row-span-2 xl:block"><Sidebar lagoons={lagoons} selectedLagoonId={null} /></div>
        <TopBar lagoons={lagoons} selectedLagoonId={null} onLagoonChange={(id) => navigate(productLagoonPath(product.id, id))} onLogout={() => { logout(); navigate("/login", { replace: true }); }} onMenuToggle={() => setMobileMenuOpen((open) => !open)} isMenuOpen={mobileMenuOpen} />
      <main className="mx-2 mb-4 mt-2 min-w-0 rounded-[18px] border border-white/80 bg-[#F0F7FA] px-4 py-6 text-[#142D40] sm:mx-4 sm:px-6 lg:mx-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-blue-600">Operational overview</p>
            <h1 className="mt-1 text-2xl font-semibold">Dashboard</h1>
            <p className="mt-1 text-sm text-slate-500">Status of the lagoons available to your account.</p>
          </div>
          <button type="button" onClick={() => void refresh()} className="inline-flex items-center gap-2 rounded-lg border border-[#DCE5EB] bg-white px-4 py-2 text-sm font-medium text-[#142D40] transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2">
            <FiRefreshCw aria-hidden="true" /> Refresh
          </button>
        </div>
        {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</p>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { label: "Total lagoons", count: sortedLagoons.length, Icon: FiGrid, iconColor: "bg-blue-50 text-blue-600", valueColor: "text-blue-600" },
            { label: "Connected", count: connected, Icon: FiWifi, iconColor: "bg-emerald-50 text-emerald-700", valueColor: "text-emerald-700" },
            { label: "Disconnected", count: disconnected, Icon: FiWifiOff, iconColor: "bg-red-50 text-red-600", valueColor: "text-red-600" },
          ].map(({ label, count, Icon, iconColor, valueColor }) => (
            <div key={label} className="rounded-xl border border-[#DCE5EB] bg-white p-5">
              <span className={`inline-flex rounded-lg p-2.5 ${iconColor}`}><Icon size={20} aria-hidden="true" /></span>
              <p className={`mt-4 text-3xl font-semibold ${valueColor}`}>{count}</p>
              <p className="mt-1 text-sm text-slate-500">{label}</p>
            </div>
          ))}
        </div>
        <section className="mt-6 overflow-hidden rounded-xl border border-[#DCE5EB] bg-white">
          <div className="flex items-center gap-2 border-b border-[#DCE5EB] px-5 py-4 font-semibold"><FiActivity className="text-blue-600" aria-hidden="true" /> Lagoon status</div>
          <ul className="divide-y divide-slate-100 md:hidden">
            {sortedLagoons.map((lagoon) => {
              const online = isConnected(lagoon);
              const item = statuses[lagoon.lagoon_id];
              return (
                <li key={lagoon.lagoon_id} className="px-4 py-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link className="block break-words text-sm font-semibold text-blue-700 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600" to={productLagoonPath(product.id, lagoon.lagoon_id)}>{lagoon.lagoon_name}</Link>
                      <p className="mt-0.5 break-words text-xs text-slate-500">{lagoon.country_name || "—"}</p>
                    </div>
                    <span className={`inline-flex shrink-0 items-center gap-2 rounded-full px-2 py-1 text-xs font-medium ${online ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                      <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${online ? "bg-emerald-600" : "bg-red-600"}`} />
                      {online ? "Connected" : "Disconnected"}
                    </span>
                  </div>
                  <div className="mt-4 flex items-start gap-2 text-sm text-[#142D40]">
                    <FiClock aria-hidden="true" className="mt-0.5 shrink-0 text-slate-500" />
                    <div className="min-w-0"><span className="block break-words">{formatDate(item?.ts ?? null, lagoon.timezone)}</span>{(item?.ts || lagoon.lagoon_id === HIGHLANDS_PARK_ID) && <span className="mt-0.5 block break-all text-xs text-slate-500">{lagoon.timezone || "UTC"}</span>}</div>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="hidden min-w-0 md:block">
            <table className="w-full table-fixed text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th scope="col" className="w-[30%] px-5 py-3 font-medium">Lagoon</th><th scope="col" className="w-[20%] px-5 py-3 font-medium">Country</th><th scope="col" className="w-[20%] px-5 py-3 font-medium">Status</th><th scope="col" className="w-[30%] px-5 py-3 font-medium">Last data</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {sortedLagoons.map((lagoon) => {
                  const online = isConnected(lagoon);
                  const item = statuses[lagoon.lagoon_id];
                  return (
                    <tr key={lagoon.lagoon_id} className="align-middle transition-colors hover:bg-slate-50">
                      <td className="break-words px-5 py-3">
                        <Link className="font-medium text-blue-700 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600" to={productLagoonPath(product.id, lagoon.lagoon_id)}>{lagoon.lagoon_name}</Link>
                      </td>
                      <td className="break-words px-5 py-3 text-slate-600">{lagoon.country_name || "—"}</td>
                      <td className="px-5 py-3">
                        <span className={`flex items-center gap-2 ${online ? "text-emerald-700" : "text-red-600"}`}>
                          <span aria-hidden="true" className="relative flex h-4 w-4 shrink-0 items-center justify-center">
                            <span className={`absolute inline-flex h-3 w-3 rounded-full opacity-75 motion-safe:animate-ping motion-reduce:hidden ${online ? "bg-emerald-500" : "bg-red-500"}`} />
                            <span className={`relative h-2.5 w-2.5 rounded-full motion-safe:animate-pulse ${online ? "bg-emerald-600" : "bg-red-600"}`} />
                          </span>
                          {online ? "Connected" : "Disconnected"}
                        </span>
                      </td>
                      <td className="break-words px-5 py-3"><span className="block text-[#142D40]">{formatDate(item?.ts ?? null, lagoon.timezone)}</span>{(item?.ts || lagoon.lagoon_id === HIGHLANDS_PARK_ID) && <span className="mt-0.5 block text-xs text-slate-500">{lagoon.timezone || "UTC"}</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {loading && <p className="p-6 text-sm text-slate-500">Loading lagoons…</p>}
          {!loading && !error && sortedLagoons.length === 0 && <p className="p-6 text-sm text-slate-500">No lagoons are available for your account.</p>}
        </section>
      </main>
      </div>
      {mobileMenuOpen && <div className="fixed inset-0 z-[120] xl:hidden"><button type="button" aria-label="Close menu" className="absolute inset-0 bg-slate-950/45 backdrop-blur-[2px]" onClick={() => setMobileMenuOpen(false)} /><div className="relative h-full w-[280px] max-w-[86vw] overflow-y-auto"><button type="button" aria-label="Close menu" onClick={() => setMobileMenuOpen(false)} className="absolute right-3 top-3 z-10 inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/70 bg-white/90 text-slate-700 shadow-sm"><FiX size={20} /></button><Sidebar lagoons={lagoons} selectedLagoonId={null} onNavigate={() => setMobileMenuOpen(false)} className="shadow-[0_22px_48px_-24px_rgba(15,23,42,0.55)]" /></div></div>}
    </div>
  );
}
