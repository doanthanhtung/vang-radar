import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { GOLD_PRODUCTS, PRODUCT_CODES } from "@vang-radar/domain";
import { SignalBadge } from "../../../features/market/signal-badge";
import { MetricChartsPanel } from "../../../features/products/metric-charts-panel";
import { getMarketSummary, getMetricHistory } from "../../../lib/api-client";
import { enrichProductWithLiveSignal } from "../../../lib/vang-score";
import { createPageMetadata } from "../../../lib/seo";
import { formatDataTime } from "../../../lib/display-time";
import { formatVnd } from "../../../lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params
}: {
  params: Promise<{ productCode: string }>;
}): Promise<Metadata> {
  const { productCode } = await params;
  if (!PRODUCT_CODES.includes(productCode as (typeof PRODUCT_CODES)[number])) {
    return {};
  }

  const product = GOLD_PRODUCTS.find((item) => item.code === productCode);
  const productName = product?.name ?? productCode;

  return createPageMetadata({
    title: `Giá ${productName} hôm nay`,
    description: `Theo dõi giá mua/bán, premium, spread, tín hiệu và biểu đồ lịch sử cho ${productName}.`,
    path: `/gold/${productCode}`,
    imageAlt: `Giá ${productName} trên VangScore`
  });
}

export default async function ProductPage({
  params
}: {
  params: Promise<{ productCode: string }>;
}) {
  const { productCode } = await params;
  if (!PRODUCT_CODES.includes(productCode as (typeof PRODUCT_CODES)[number])) notFound();

  const summary = await getMarketSummary();
  const rawProduct = summary.products.find((item) => item.code === productCode);
  if (!rawProduct) notFound();
  const metricHistory = await getMetricHistory(productCode, "180d").catch(() => []);
  const product = enrichProductWithLiveSignal(rawProduct, summary.world);

  const dataReady =
    [
      product.buyPrice,
      product.sellPrice,
      summary.world.xauUsdPerOz,
      summary.world.usdVnd,
      summary.world.worldVndPerLuong
    ].every((value) => Number.isFinite(value) && value > 0) && Number.isFinite(product.score);
  const priceLabel = (value: number) =>
    Number.isFinite(value) && value > 0 ? formatVnd(value) : "—";

  return (
    <main id="main-content" tabIndex={-1} className="page-container py-6 sm:py-8">
      <Link
        href="/"
        className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-medium text-muted transition hover:bg-white/[0.05] hover:text-foreground sm:-ml-2"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Quay lại bảng giá
      </Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted">{product.brand}</p>
          <h1 className="mt-1 text-[28px] font-semibold leading-tight tracking-tight sm:text-[32px]">
            {product.name}
          </h1>
          <p className="mt-3 text-[13px] text-muted">
            Cập nhật <time dateTime={summary.time}>{formatDataTime(summary.time)}</time> ·
            Đồng/lượng
          </p>
          {Date.now() - new Date(summary.time).getTime() > 20 * 60 * 1000 ? (
            <p className="mt-1 text-[13px] text-amber-200">Dữ liệu có thể chưa mới</p>
          ) : null}
        </div>
        {dataReady ? (
          <SignalBadge signal={product.signal} />
        ) : (
          <span className="text-sm text-muted">Chưa đủ dữ liệu</span>
        )}
      </div>
      <section aria-label="Chỉ số hiện tại" className="research-card p-4 sm:p-6">
        <div className="grid grid-cols-2 gap-4">
          <MetricCard title="Mua vào" value={priceLabel(product.buyPrice)} primary />
          <MetricCard title="Bán ra" value={priceLabel(product.sellPrice)} emphasis primary />
        </div>
        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-border pt-5 sm:grid-cols-3">
          <MetricCard title="Điểm tín hiệu" value={dataReady ? `${product.score}/100` : "—"} />
          <MetricCard
            title="Chênh thế giới"
            value={dataReady ? formatPercentForMeta(product.premiumSellPct) : "—"}
            meta="Premium giá bán"
          />
          <MetricCard
            title="Chênh mua–bán"
            value={dataReady ? formatVnd(product.spreadAbsVnd) : "—"}
            meta={
              dataReady ? `${formatPercentForMeta(product.spreadPct)} giá bán` : "Chưa đủ dữ liệu"
            }
            className="col-span-2 sm:col-span-1"
          />
        </div>
      </section>

      <div className="mt-4 sm:mt-6">
        <MetricChartsPanel
          dataReady={dataReady}
          productCode={productCode}
          initialData={metricHistory}
          currentMetric={{
            buyPrice: product.buyPrice,
            sellPrice: product.sellPrice,
            premiumSellPct: product.premiumSellPct,
            spreadPct: product.spreadPct
          }}
        />
      </div>
    </main>
  );
}

function MetricCard({
  title,
  value,
  meta,
  emphasis = false,
  className,
  primary = false
}: {
  title: string;
  value: string;
  meta?: string;
  emphasis?: boolean;
  primary?: boolean;
  className?: string;
}) {
  return (
    <div className={`min-w-0 ${className ?? ""}`}>
      <div className="text-[13px] font-medium text-muted">{title}</div>
      <div
        className={`mt-1 break-words font-semibold tracking-tight ${primary ? "text-base sm:text-3xl" : "text-base sm:text-xl"} ${emphasis ? "text-gold" : "text-foreground"}`}
      >
        {value}
      </div>
      {meta ? <div className="mt-1 text-[13px] text-muted">{meta}</div> : null}
    </div>
  );
}

function formatPercentForMeta(value: number): string {
  return `${(value * 100).toLocaleString("vi-VN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}%`;
}
