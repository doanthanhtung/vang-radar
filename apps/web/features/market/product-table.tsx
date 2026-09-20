"use client";

import { ArrowDown, ArrowUp, ChevronDown, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import type { MarketSummaryProduct } from "../../lib/api-client";
import { formatPercent, formatVnd } from "../../lib/utils";
import { Table, Td, Th } from "../../components/ui/table";
import { HelpTooltip } from "../../components/ui/help-tooltip";
import { SignalBadge } from "./signal-badge";

export function ProductTable({
  products,
  dataReady = true
}: {
  products: MarketSummaryProduct[];
  asOf: string;
  dataReady?: boolean;
}) {
  const router = useRouter();

  const rankedProducts = useMemo(
    () => [...products].sort((left, right) => right.score - left.score),
    [products]
  );
  if (products.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-background/35 px-5 py-10 text-center">
        <p className="font-medium text-foreground">Chưa có bảng giá để so sánh</p>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
          Dữ liệu giá từ các thương hiệu vàng sẽ xuất hiện ở đây ngay khi nguồn cung cấp bản cập
          nhật mới.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-4 md:hidden">
        {rankedProducts.map((product) => (
          <article key={product.code} className="research-card overflow-hidden rounded-lg">
            <Link
              href={`/gold/${product.code}`}
              prefetch={false}
              aria-label={`Phân tích 180 ngày ${product.name}`}
              className="block w-full p-5 text-left transition-colors hover:bg-white/[0.04]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-base font-semibold tracking-tight text-foreground">
                    {product.name}
                  </div>
                </div>
                <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted" aria-hidden />
              </div>
              <div className="mt-3">
                <ScoreValue product={product} ready={dataReady} compact />
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
                <ProductMetric
                  label="Mua vào"
                  value={
                    Number.isFinite(product.buyPrice) && product.buyPrice > 0
                      ? formatVnd(product.buyPrice)
                      : "—"
                  }
                />
                <ProductMetric
                  label="Bán ra"
                  value={
                    Number.isFinite(product.sellPrice) && product.sellPrice > 0
                      ? formatVnd(product.sellPrice)
                      : "—"
                  }
                />
              </dl>
            </Link>
            <details className="group mx-5 border-t border-border">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 py-3 text-[13px] text-muted [&::-webkit-details-marker]:hidden">
                Chi tiết giá
                <ChevronDown className="h-4 w-4 shrink-0 group-open:rotate-180" aria-hidden />
              </summary>
              <dl className="space-y-4 pb-5 text-[13px] text-muted">
                <div className="flex items-baseline justify-between gap-3">
                  <dt>Chênh thế giới</dt>
                  <dd className="font-medium text-foreground">
                    {dataReady && hasPrices(product) ? formatPercent(product.premiumSellPct) : "—"}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt>Chênh mua–bán</dt>
                  <dd className="font-medium text-foreground">
                    {hasPrices(product) ? formatVnd(product.spreadAbsVnd) : "—"}
                  </dd>
                </div>
                {product.previousDayClose ? (
                  <div className="grid grid-cols-2 gap-4 border-t border-border pt-4">
                    <ProductMetric
                      label="Mua vào so với hôm trước"
                      value={
                        <PriceWithChange
                          price={product.buyPrice}
                          previousClose={product.previousDayClose.buyPriceVnd}
                        />
                      }
                    />
                    <ProductMetric
                      label="Bán ra so với hôm trước"
                      value={
                        <PriceWithChange
                          price={product.sellPrice}
                          previousClose={product.previousDayClose.sellPriceVnd}
                        />
                      }
                    />
                  </div>
                ) : null}
              </dl>
            </details>
          </article>
        ))}
      </div>

      <div className="research-card hidden max-h-[48rem] overflow-auto rounded-lg md:block">
        <Table className="table-sticky-header public-table">
          <thead>
            <tr>
              <Th>Sản phẩm</Th>
              <Th className="text-right">Mua vào</Th>
              <Th className="text-right">Bán ra</Th>
              <Th className="text-right">
                <MetricLabel
                  label="Chênh thế giới"
                  description="Mức giá bán trong nước cao hoặc thấp hơn giá thế giới quy đổi."
                />
              </Th>
              <Th className="text-right">
                <MetricLabel
                  label="Chênh mua–bán"
                  description="Chênh lệch giữa giá mua vào và bán ra."
                />
              </Th>
              <Th className="text-right">
                <MetricLabel
                  label="Điểm"
                  description="Điểm tín hiệu mua (0–100) và nhãn tín hiệu của từng sản phẩm."
                />
              </Th>
            </tr>
          </thead>
          <tbody>
            {rankedProducts.map((product) => (
              <ProductRow
                key={product.code}
                product={product}
                ready={dataReady}
                onSelect={() => router.push(`/gold/${product.code}`)}
              />
            ))}
          </tbody>
        </Table>
      </div>
    </>
  );
}

function ProductRow({
  product,
  onSelect,
  ready
}: {
  product: MarketSummaryProduct;
  onSelect: () => void;
  ready: boolean;
}) {
  return (
    <tr onClick={onSelect} className="cursor-pointer transition-colors hover:bg-white/[0.045]">
      <Td>
        <Link
          href={`/gold/${product.code}`}
          prefetch={false}
          onClick={(event) => {
            event.stopPropagation();
          }}
          aria-label={`Phân tích 180 ngày ${product.name}`}
          className="flex min-h-11 w-full items-start gap-2 text-left"
        >
          <NavigationMark />
          <div>
            <div className="font-medium text-foreground hover:text-gold">{product.name}</div>
            <div className="text-xs text-muted">{product.brand}</div>
          </div>
        </Link>
      </Td>
      <Td className="text-right">
        <PriceWithChange
          price={product.buyPrice}
          previousClose={product.previousDayClose?.buyPriceVnd}
        />
      </Td>
      <Td className="text-right">
        <PriceWithChange
          price={product.sellPrice}
          previousClose={product.previousDayClose?.sellPriceVnd}
        />
      </Td>
      <Td className="text-right">
        {ready && hasPrices(product) ? <MetricValue value={product.premiumSellPct} /> : "—"}
      </Td>
      <Td className="text-right">
        {hasPrices(product) ? (
          <SpreadValue amount={product.spreadAbsVnd} percent={product.spreadPct} align="right" />
        ) : (
          "—"
        )}
      </Td>
      <Td className="text-right">
        <ScoreValue product={product} ready={ready} />
      </Td>
    </tr>
  );
}

function NavigationMark() {
  return (
    <span
      className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-white/[0.1] bg-white/[0.025] text-muted transition"
      aria-hidden
    >
      <ChevronRight className="h-4 w-4" />
    </span>
  );
}

function ProductMetric({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] font-medium text-muted">{label}</dt>
      <dd className="mt-1 break-words font-semibold text-foreground">{value}</dd>
    </div>
  );
}

function PriceWithChange({
  price,
  previousClose
}: {
  price: number;
  previousClose: number | undefined;
}) {
  if (!Number.isFinite(price) || price <= 0) return <span>—</span>;
  const hasPreviousClose = typeof previousClose === "number" && Number.isFinite(previousClose);
  const change = hasPreviousClose ? price - previousClose : 0;
  const isUp = change > 0;
  const isDown = change < 0;
  const Icon = isUp ? ArrowUp : ArrowDown;
  const color = isUp ? "text-positive" : isDown ? "text-red-400" : "text-muted";
  return (
    <div className="flex flex-col items-start md:items-end">
      <div className="font-semibold text-foreground">{formatVnd(price)}</div>
      {hasPreviousClose && change !== 0 ? (
        <div
          className={`mt-1 inline-flex items-center justify-end gap-0.5 text-[13px] font-medium ${color}`}
        >
          <Icon className="h-3 w-3" aria-hidden />
          {`${isUp ? "+" : "−"}${formatVnd(Math.abs(change))}`}
        </div>
      ) : null}
    </div>
  );
}

function MetricValue({ value }: { value: number }) {
  return <div className="font-medium text-foreground">{formatPercent(value)}</div>;
}

function SpreadValue({
  amount,
  percent,
  align = "left"
}: {
  amount: number;
  percent: number;
  align?: "left" | "right";
}) {
  return (
    <div className={align === "right" ? "text-right" : ""}>
      <div className="font-semibold text-foreground">{formatVnd(amount)}</div>
      <div className="mt-0.5 text-[13px] font-medium text-muted">{formatPercent(percent)}</div>
    </div>
  );
}

function hasPrices(product: MarketSummaryProduct) {
  return (
    Number.isFinite(product.buyPrice) &&
    product.buyPrice > 0 &&
    Number.isFinite(product.sellPrice) &&
    product.sellPrice > 0
  );
}

function ScoreValue({
  product,
  ready,
  compact = false
}: {
  product: MarketSummaryProduct;
  ready: boolean;
  compact?: boolean;
}) {
  if (!ready || !hasPrices(product) || !Number.isFinite(product.score))
    return <span className="text-[13px] text-muted">Chưa đủ dữ liệu</span>;
  return (
    <div
      className={
        compact
          ? "flex flex-wrap items-center gap-x-3 gap-y-2 text-sm"
          : "flex flex-col items-start gap-1.5 md:items-end"
      }
    >
      <div className="font-semibold text-gold">{product.score}/100</div>
      <SignalBadge signal={product.signal} compact />
    </div>
  );
}

function MetricLabel({ label, description }: { label: string; description: string }) {
  return (
    <span className="inline-flex items-center justify-end gap-1">
      {label}
      <HelpTooltip text={description} className="text-muted" />
    </span>
  );
}
