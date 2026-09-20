"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Clock3, ChevronDown, ArrowUpRight, ShieldAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { HelpTooltip } from "../../components/ui/help-tooltip";
import { MobileDisclosure } from "../../components/ui/mobile-disclosure";
import type { MarketSummary } from "../../lib/api-client";
import {
  getApiUrl,
  getDxyHistory,
  getMarketSummary,
  getUsdVndHistory,
  getWorldGoldHistory
} from "../../lib/api-client";
import {
  applyLiveTodayValue,
  buildDxyDailyHistory,
  buildFxDailyHistory,
  buildWorldGoldDailyHistory,
  toVietnamDateKey,
  type FactorHistoryPoint
} from "../../lib/factor-history";
import { loadMarketFactorHistories } from "../../lib/market-factor-history";
import { cn, formatPercent, formatVnd } from "../../lib/utils";
import {
  average,
  calculateVangScore,
  enrichSummaryProducts,
  getVangDecision
} from "../../lib/vang-score";
import { formatDataTime } from "../../lib/display-time";
import { ProductTable } from "./product-table";
import { subscribeToSummaryStream } from "../../lib/summary-stream";

const SUMMARY_POLL_FALLBACK_MS = 60_000;
const STALE_AFTER_MS = 20 * 60 * 1000;
type ExpandedFactor = "xau" | "dxy" | "usd";
type FactorHistoryFormat = "usd" | "vnd" | "money" | "percent" | "index";

export function LiveMarketDashboard({ initialSummary }: { initialSummary: MarketSummary }) {
  const [summary, setSummary] = useState(initialSummary);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const [expandedFactor, setExpandedFactor] = useState<ExpandedFactor | null>(null);
  const [factorHistory, setFactorHistory] = useState<
    Partial<Record<ExpandedFactor, FactorHistoryPoint[]>>
  >({});
  const [factorHistoryError, setFactorHistoryError] = useState<ExpandedFactor | null>(null);
  const [factorHistoryLoading, setFactorHistoryLoading] = useState<ExpandedFactor | null>(null);
  const prefetchedFactorKeyRef = useRef<string | null>(null);

  const refreshSummary = useCallback(async () => setSummary(await getMarketSummary()), []);

  useEffect(() => setSummary(initialSummary), [initialSummary]);

  useEffect(() => {
    const streamUrl = getApiUrl("/market/summary/stream");
    const sameOrigin = new URL(streamUrl, window.location.origin).origin === window.location.origin;
    const cleanupStream = subscribeToSummaryStream({
      streamUrl,
      EventSourceCtor: sameOrigin ? EventSource : null,
      refreshSummary,
      onSummary: (event) => {
        try {
          setSummary(JSON.parse(event.data) as MarketSummary);
        } catch {}
      },
      fallbackIntervalMs: SUMMARY_POLL_FALLBACK_MS
    });
    const refreshOnVisible = () => {
      if (document.visibilityState === "visible") void refreshSummary().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", refreshOnVisible);
    return () => {
      cleanupStream();
      document.removeEventListener("visibilitychange", refreshOnVisible);
    };
  }, [refreshSummary]);

  const liveProducts = useMemo(() => enrichSummaryProducts(summary), [summary]);
  const averagePremium = useMemo(
    () => average(liveProducts.map((item) => item.premiumSellPct)),
    [liveProducts]
  );
  const averageSpread = useMemo(
    () => average(liveProducts.map((item) => item.spreadPct)),
    [liveProducts]
  );
  const averageSpreadAbs = useMemo(
    () => average(liveProducts.map((item) => item.spreadAbsVnd)),
    [liveProducts]
  );
  const vangScore = useMemo(
    () => calculateVangScore(liveProducts.map((item) => item.score)),
    [liveProducts]
  );
  const averageSell = useMemo(
    () => average(liveProducts.map((item) => item.sellPrice)),
    [liveProducts]
  );
  const priceGap = averageSell - summary.world.worldVndPerLuong;
  const isDataReady =
    summary.products.length > 0 &&
    [summary.world.xauUsdPerOz, summary.world.usdVnd, summary.world.worldVndPerLuong].every(
      (value) => Number.isFinite(value) && value > 0
    ) &&
    liveProducts.every(
      (product) =>
        [product.buyPrice, product.sellPrice].every(
          (value) => Number.isFinite(value) && value > 0
        ) && Number.isFinite(product.score)
    );
  const isStale = now.getTime() - new Date(summary.time).getTime() > STALE_AFTER_MS;
  const decision = getVangDecision(isDataReady, vangScore, priceGap, averagePremium);
  const todayKey = useMemo(() => toVietnamDateKey(summary.time), [summary.time]);

  const liveFactorValues = useMemo(
    (): Record<ExpandedFactor, number | null> => ({
      xau: summary.world.xauUsdPerOz > 0 ? summary.world.xauUsdPerOz : null,
      // DXY is an end-of-session macro series; do not copy an older close into today's row.
      dxy: null,
      usd: summary.world.usdVnd > 0 ? summary.world.usdVnd : null
    }),
    [summary.world.xauUsdPerOz, summary.world.usdVnd]
  );

  const displayedFactorHistory = useMemo(() => {
    if (!expandedFactor) return null;
    const cached = factorHistory[expandedFactor];
    if (!cached) return null;
    return applyLiveTodayValue(cached, todayKey, liveFactorValues[expandedFactor]);
  }, [expandedFactor, factorHistory, todayKey, liveFactorValues]);
  const factorIndicatorHistory = useMemo(
    () =>
      (["xau", "usd", "dxy"] as const).reduce(
        (accumulator, factor) => {
          const cached = factorHistory[factor];
          accumulator[factor] = cached
            ? applyLiveTodayValue(cached, todayKey, liveFactorValues[factor])
            : null;
          return accumulator;
        },
        {} as Record<ExpandedFactor, FactorHistoryPoint[] | null>
      ),
    [factorHistory, todayKey, liveFactorValues]
  );

  useEffect(() => {
    setFactorHistory({});
  }, [todayKey]);

  const fetchFactorHistory = useCallback(
    async (factor: ExpandedFactor): Promise<FactorHistoryPoint[]> => {
      if (factor === "xau") {
        return buildWorldGoldDailyHistory(await getWorldGoldHistory(7));
      }

      if (factor === "dxy") {
        return buildDxyDailyHistory(await getDxyHistory(7));
      }

      if (factor === "usd") {
        return buildFxDailyHistory(await getUsdVndHistory(7));
      }

      return buildFxDailyHistory(await getUsdVndHistory(7));
    },
    []
  );

  const loadFactorHistory = useCallback(
    async (factor: ExpandedFactor) => {
      setFactorHistoryError(null);
      setFactorHistoryLoading(factor);
      try {
        const points = await fetchFactorHistory(factor);
        setFactorHistory((current) => ({ ...current, [factor]: points }));
      } catch {
        setFactorHistoryError(factor);
      } finally {
        setFactorHistoryLoading(null);
      }
    },
    [fetchFactorHistory]
  );

  useEffect(() => {
    if (!isDataReady || prefetchedFactorKeyRef.current === todayKey) return;

    prefetchedFactorKeyRef.current = todayKey;
    const timeout = window.setTimeout(() => {
      void loadMarketFactorHistories({
        xau: () => fetchFactorHistory("xau"),
        usd: () => fetchFactorHistory("usd"),
        dxy: () => fetchFactorHistory("dxy")
      }).then((histories) => {
        setFactorHistory((current) => ({ ...histories, ...current }));
      });
    }, 900);

    return () => window.clearTimeout(timeout);
  }, [fetchFactorHistory, isDataReady, todayKey]);

  const toggleFactor = (factor: ExpandedFactor) => {
    const next = expandedFactor === factor ? null : factor;
    setExpandedFactor(next);
    if (next && !factorHistory[next]) void loadFactorHistory(next);
  };

  return (
    <main id="main-content" tabIndex={-1} className="pb-12">
      <section className="page-container pt-6 sm:pt-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 sm:mb-4">
          <h1 className="text-2xl font-semibold leading-tight tracking-tight sm:text-[32px]">
            Thị trường vàng hôm nay
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="h-3.5 w-3.5" aria-hidden />
              {isDataReady ? (
                <>
                  Cập nhật{" "}
                  <time dateTime={summary.time} suppressHydrationWarning>
                    {formatDataTime(summary.time, now)}
                  </time>
                </>
              ) : (
                "Đang chờ dữ liệu"
              )}
            </span>
            {isStale && isDataReady ? (
              <span className="inline-flex items-center gap-1 text-amber-200">
                <ShieldAlert className="h-4 w-4" aria-hidden />
                Dữ liệu có thể chưa mới
              </span>
            ) : null}
          </div>
        </div>
        <div className="research-card p-5 sm:p-6">
          <div className="grid gap-6 sm:grid-cols-[200px_1fr] sm:items-center sm:gap-8">
            <div className="flex items-center justify-between gap-4 sm:block sm:border-r sm:border-border sm:pr-6">
              <div className="flex items-center gap-1 text-sm font-medium text-muted">
                VangScore
                <HelpTooltip text="VangScore là trung bình điểm tín hiệu của các sản phẩm (0–100). Điểm càng cao nghĩa là điều kiện mua hiện tại càng thuận lợi." />
              </div>
              <div
                className="flex items-baseline gap-1.5 text-gold"
                aria-label={`VangScore ${decision.score ?? "chưa có dữ liệu"}`}
              >
                <strong className="text-5xl font-semibold leading-none tracking-tight sm:text-6xl">
                  {decision.score ?? "—"}
                </strong>
                <span className="text-base text-muted">/100</span>
              </div>
            </div>
            <div>
              <h2 className="text-xl font-semibold text-gold sm:text-2xl">{decision.title}</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-foreground sm:text-base">
                {isDataReady ? decision.action : decision.reason}
              </p>
            </div>
          </div>
          <MobileDisclosure title="Xem chỉ số thị trường">
            <div className="summary-metrics pt-4 sm:mt-5 sm:border-t sm:border-border">
              <SummaryMetric
                label="Chênh với thế giới"
                value={isDataReady ? formatVndSafe(priceGap) : "—"}
                meta="Bình quân / lượng"
              />
              <SummaryMetric
                label="Chênh lệch (%)"
                value={isDataReady ? formatPercent(averagePremium) : "—"}
                meta="Premium bình quân"
              />
              <SummaryMetric
                label="Chênh mua–bán"
                value={isDataReady ? formatVndSafe(averageSpreadAbs) : "—"}
                meta={
                  isDataReady ? `${formatPercent(averageSpread)} · bình quân` : "Chưa đủ dữ liệu"
                }
              />
            </div>
          </MobileDisclosure>
        </div>
      </section>

      <section className="page-container pb-8 pt-8 sm:pb-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-foreground">
              So sánh sản phẩm
            </h2>
            <p className="mt-1 text-[13px] text-muted">Đơn vị: đồng/lượng</p>
          </div>
          <span className="hidden text-[13px] text-muted sm:inline">Điểm cao đến thấp</span>
        </div>
        <ProductTable products={liveProducts} asOf={summary.time} dataReady={isDataReady} />
      </section>

      <section className="page-container pb-6 pt-2">
        <Card>
          <CardHeader className="flex flex-col gap-1 px-4 py-4 sm:flex-row sm:items-end sm:justify-between">
            <CardTitle>Bối cảnh thị trường</CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            <div className="grid gap-3 text-sm sm:grid-cols-3">
              <IndicatorFactor
                label="XAU/USD"
                value={
                  summary.world.xauUsdPerOz
                    ? `$${summary.world.xauUsdPerOz.toLocaleString("en-US")}`
                    : "—"
                }
                delta={getLatestFactorChange(factorIndicatorHistory.xau)}
                format="usd"
                expanded={expandedFactor === "xau"}
                onToggle={() => toggleFactor("xau")}
              />
              <IndicatorFactor
                label="USD/VND"
                value={summary.world.usdVnd ? summary.world.usdVnd.toLocaleString("vi-VN") : "—"}
                delta={getLatestFactorChange(factorIndicatorHistory.usd)}
                format="vnd"
                expanded={expandedFactor === "usd"}
                onToggle={() => toggleFactor("usd")}
              />
              <IndicatorFactor
                label="DXY"
                value={
                  summary.macro.dxy?.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2
                  }) ?? "—"
                }
                delta={getLatestFactorChange(factorIndicatorHistory.dxy)}
                format="index"
                expanded={expandedFactor === "dxy"}
                onToggle={() => toggleFactor("dxy")}
              />
            </div>
            {expandedFactor ? (
              <div className="mt-3 border-t border-border pt-3">
                <FactorHistoryTable
                  points={displayedFactorHistory}
                  format={
                    expandedFactor === "xau" ? "usd" : expandedFactor === "dxy" ? "index" : "vnd"
                  }
                  loading={factorHistoryLoading === expandedFactor}
                  error={factorHistoryError === expandedFactor}
                />
              </div>
            ) : null}
          </CardContent>
        </Card>
      </section>
      <section className="page-container pb-4">
        <details className="score-explainer border-y border-border py-1">
          <summary className="text-sm font-semibold">VangScore được hiểu như thế nào?</summary>
          <div className="grid gap-5 pb-5 pt-2 text-sm leading-6 text-muted sm:grid-cols-3">
            <div>
              <h3 className="mb-1 font-medium text-foreground">Điểm số 0–100</h3>
              <p>
                VangScore là trung bình điểm tín hiệu của các sản phẩm được theo dõi, làm tròn đến
                số nguyên. Điểm càng cao, điều kiện mua hiện tại càng thuận lợi theo mô hình; đây
                không phải xác suất sinh lời.
              </p>
            </div>
            <div>
              <h3 className="mb-1 font-medium text-foreground">Chênh với thế giới (premium)</h3>
              <p>
                Mức giá vàng trong nước cao hoặc thấp hơn giá thế giới quy đổi. Chỉ số phần trăm
                trên tổng quan là bình quân premium bán ra của các sản phẩm.
              </p>
            </div>
            <div>
              <h3 className="mb-1 font-medium text-foreground">Chênh mua–bán (spread)</h3>
              <p>
                Khoảng cách giữa giá bán ra và mua vào của thương hiệu, tính bằng đồng hoặc phần
                trăm giá bán. Xem cả chênh lệch và tín hiệu từng sản phẩm khi so sánh.
              </p>
            </div>
          </div>
        </details>
      </section>
    </main>
  );
}

function SummaryMetric({
  label,
  value,
  meta,
  className,
  tone = "default"
}: {
  label: string;
  value: string;
  meta?: string;
  className?: string;
  tone?: "default" | "warn";
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="text-[13px] font-medium text-muted">{label}</div>
      <div
        className={cn(
          "mt-1 break-words text-sm font-semibold text-foreground sm:text-lg",
          tone === "warn" && "text-gold"
        )}
        title={value}
      >
        {value}
      </div>
      {meta ? <div className="mt-0.5 text-[13px] text-muted">{meta}</div> : null}
    </div>
  );
}

function FactorHistoryTable({
  points,
  format,
  loading,
  error
}: {
  points: FactorHistoryPoint[] | null;
  format: FactorHistoryFormat;
  loading: boolean;
  error: boolean;
}) {
  if (error) {
    return (
      <p className="text-sm text-muted">Chưa thể tải dữ liệu lịch sử. Vui lòng thử lại sau.</p>
    );
  }

  if (loading || !points) {
    return <div className="h-40 animate-pulse rounded-md bg-background" />;
  }

  if (points.length === 0) {
    return <p className="text-sm text-muted">Chưa có dữ liệu lịch sử.</p>;
  }

  const newestFirstPoints = [...points].reverse();

  return (
    <div className="space-y-3">
      <FactorSparkline points={points} />
      <div className="overflow-hidden rounded-md border border-border/60">
        <table className="w-full table-fixed text-sm">
          <thead className="bg-background">
            <tr className="border-b border-border/60 text-xs text-muted">
              <th className="w-[42%] px-3 py-2 text-left font-medium">Ngày</th>
              <th className="w-[33%] px-3 py-2 text-right font-medium">Giá trị</th>
              <th className="w-[25%] px-3 py-2 text-right font-medium">Biến đổi</th>
            </tr>
          </thead>
          <tbody>
            {newestFirstPoints.map((point) => (
              <tr key={point.date} className="border-b border-border/50 last:border-b-0">
                <td className="px-3 py-2 text-muted">{formatHistoryDate(point.date)}</td>
                <td className="px-3 py-2 text-right font-medium text-foreground">
                  {formatHistoryValue(point.value, format)}
                </td>
                <td
                  className={`px-3 py-2 text-right text-xs font-medium ${historyChangeClass(point.change)}`}
                >
                  {formatHistoryChange(point.change, format)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function IndicatorFactor({
  label,
  value,
  meta,
  delta,
  format,
  expanded,
  onToggle
}: {
  label: string;
  value: string;
  meta?: string;
  delta: number | null | undefined;
  format: FactorHistoryFormat;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      className={cn(
        "metric-panel min-w-0 rounded-md p-3 text-left transition duration-200 hover:border-gold/50 hover:bg-white/[0.03]",
        expanded && "border-gold/45 bg-gold/[0.06]"
      )}
    >
      <div className="truncate text-[13px] font-medium text-muted">{label}</div>
      <div
        className="mt-1 break-words text-xl font-semibold tracking-tight text-foreground"
        title={value}
      >
        {value}
      </div>
      {meta ? <div className="mt-0.5 text-[13px] text-muted">{meta}</div> : null}
      <div className="mt-2 flex items-center justify-between gap-2">
        <FactorDeltaBadge delta={delta} format={format} />
        <span className="inline-flex items-center gap-1 text-[13px] text-muted">
          {expanded ? "Thu gọn" : "Xem lịch sử"}
          {expanded ? (
            <ChevronDown className="h-4 w-4" aria-hidden />
          ) : (
            <ArrowUpRight className="h-4 w-4" aria-hidden />
          )}
        </span>
      </div>
    </button>
  );
}

function FactorDeltaBadge({
  delta,
  format
}: {
  delta: number | null | undefined;
  format: FactorHistoryFormat;
}) {
  if (delta === undefined) {
    return <span className="text-xs text-muted">Đang cập nhật</span>;
  }

  if (delta === null || delta === 0) {
    return <span className="text-xs font-medium text-muted">—</span>;
  }

  const positive = delta > 0;
  return (
    <span className={cn("text-xs font-semibold", positive ? "text-positive" : "text-red-400")}>
      {positive ? "▲" : "▼"} {formatDeltaValue(delta, format)}
    </span>
  );
}

function getLatestFactorChange(points: FactorHistoryPoint[] | null): number | null | undefined {
  if (!points) return undefined;
  return points[points.length - 1]?.change ?? null;
}

function formatHistoryDate(date: string): string {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

function formatHistoryValue(value: number, format: FactorHistoryFormat): string {
  if (format === "usd") {
    return `$${value.toLocaleString("en-US", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1
    })}`;
  }

  if (format === "vnd") {
    return value.toLocaleString("vi-VN", { maximumFractionDigits: 0 });
  }

  if (format === "money") {
    return formatVnd(value);
  }

  if (format === "index") {
    return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  return formatPercent(value);
}

function formatHistoryChange(change: number | null, format: FactorHistoryFormat): string {
  if (change === null || change === 0) return "—";

  if (format === "usd") {
    return `${change > 0 ? "+" : "−"}${Math.abs(change).toLocaleString("en-US", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1
    })}`;
  }

  if (format === "vnd") {
    return `${change > 0 ? "+" : "−"}${Math.abs(change).toLocaleString("vi-VN", {
      maximumFractionDigits: 0
    })}`;
  }

  if (format === "money") {
    return `${change > 0 ? "+" : "−"}${formatVnd(Math.abs(change))}`;
  }

  if (format === "index") {
    return `${change > 0 ? "+" : "−"}${Math.abs(change).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
  }

  const sign = change > 0 ? "+" : "−";
  return `${sign}${formatPercent(Math.abs(change))}`;
}

function formatDeltaValue(delta: number, format: FactorHistoryFormat): string {
  const value = Math.abs(delta);

  if (format === "usd") {
    return `$${value.toLocaleString("en-US", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1
    })}`;
  }

  if (format === "vnd") {
    return value.toLocaleString("vi-VN", { maximumFractionDigits: 0 });
  }

  if (format === "money") {
    return formatVnd(value);
  }

  if (format === "index") {
    return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  return formatPercent(value);
}

function historyChangeClass(change: number | null): string {
  if (change === null || change === 0) return "text-muted";
  return change > 0 ? "text-positive" : "text-red-400";
}
function FactorSparkline({ points }: { points: FactorHistoryPoint[] }) {
  const firstPoint = points[0]!;
  const lastPoint = points[points.length - 1]!;
  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const coordinates = values
    .map((value, index) => {
      const x = values.length === 1 ? 50 : (index / (values.length - 1)) * 100;
      const y = 100 - ((value - min) / range) * 78 - 11;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="overflow-hidden rounded-md border border-border/60 bg-background/50 px-3 py-2">
      <div className="mb-1 flex items-center justify-between text-[11px] text-muted">
        <span>Xu hướng 7 ngày</span>
        <span className="tabular-nums">
          {formatHistoryDate(firstPoint.date)} — {formatHistoryDate(lastPoint.date)}
        </span>
      </div>
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="h-16 w-full"
        role="img"
        aria-label="Biểu đồ xu hướng 7 ngày"
      >
        <defs>
          <linearGradient id="factor-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#facc15" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#facc15" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points={`0,100 ${coordinates} 100,100`} fill="url(#factor-fill)" />
        <polyline
          points={coordinates}
          fill="none"
          stroke="#facc15"
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}
function formatVndSafe(value: number): string {
  return Number.isFinite(value) ? formatVnd(value) : "—";
}
