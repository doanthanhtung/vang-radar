// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AlertSubscribeForm } from "./alerts/alert-subscribe-form";
import { HelpTooltip } from "../components/ui/help-tooltip";
import { ProductTable } from "./market/product-table";
import { LiveMarketDashboard } from "./market/live-market-dashboard";
import { SiteFrame } from "../components/site-frame";
import { subscribeToGoldAlerts, getWorldGoldHistory } from "../lib/api-client";
import type { MarketSummary, MarketSummaryProduct } from "../lib/api-client";
import type * as ApiClient from "../lib/api-client";

const harness = vi.hoisted(() => ({
  pathname: "/",
  onSummary: undefined as undefined | ((event: { data: string }) => void),
  disposeStream: vi.fn(),
  push: vi.fn()
}));
vi.mock("next/navigation", () => ({
  usePathname: () => harness.pathname,
  useRouter: () => ({ push: harness.push })
}));
vi.mock("../lib/summary-stream", () => ({
  subscribeToSummaryStream: (options: { onSummary: typeof harness.onSummary }) => {
    harness.onSummary = options.onSummary;
    return harness.disposeStream;
  }
}));
vi.mock("../lib/api-client", async (original) => ({
  ...(await original<typeof ApiClient>()),
  subscribeToGoldAlerts: vi.fn(),
  getWorldGoldHistory: vi.fn().mockResolvedValue([]),
  getUsdVndHistory: vi.fn().mockResolvedValue([]),
  getDxyHistory: vi.fn().mockResolvedValue([])
}));

const product: MarketSummaryProduct = {
  code: "BTMC_RING_9999",
  name: "Nhẫn 9999 Bảo Tín Minh Châu",
  brand: "BTMC",
  buyPrice: 144_900_000,
  sellPrice: 148_900_000,
  premiumSellPct: 0.08,
  premiumBuyPct: 0.05,
  spreadAbsVnd: 4_000_000,
  spreadPct: 0.027,
  score: 58,
  signal: "HOLD",
  confidence: 80,
  reasons: [],
  premiumPercentile180d: 50,
  spreadPercentile180d: 50,
  historySampleSize180d: 100,
  xauMomentum7d: null,
  xauMomentum30d: null,
  xauMomentum7dDays: null,
  xauMomentum30dDays: null,
  domesticMomentum7d: null,
  domesticMomentum7dDays: null,
  previousDayClose: null
};
const summary: MarketSummary = {
  time: "2026-09-01T00:00:00Z",
  products: [product],
  world: { xauUsdPerOz: 4400, usdVnd: 26000, worldVndPerLuong: 138_000_000, change7d: null },
  macro: { dxy: null }
};

beforeEach(() => {
  vi.clearAllMocks();
  harness.pathname = "/";
  vi.stubGlobal("EventSource", class {});
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("email subscription with a mocked API", () => {
  it("validates locally and associates the error with the focused input", async () => {
    render(<AlertSubscribeForm />);
    const input = screen.getByLabelText("Email nhận thông báo");
    fireEvent.change(input, { target: { value: "invalid" } });
    fireEvent.click(screen.getByRole("button", { name: "Đăng ký" }));
    expect(subscribeToGoldAlerts).not.toHaveBeenCalled();
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(input);
    expect(screen.getByRole("alert").textContent).toContain("hợp lệ");
  });

  it("disables submission while pending, retains email after failure, and retries successfully", async () => {
    let rejectRequest: (reason: Error) => void = () => {};
    vi.mocked(subscribeToGoldAlerts).mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectRequest = reject;
        })
    );
    render(<AlertSubscribeForm />);
    const input = screen.getByLabelText("Email nhận thông báo") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "Saver@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Đăng ký" }));
    expect(
      (screen.getByRole("button", { name: "Đang đăng ký…" }) as HTMLButtonElement).disabled
    ).toBe(true);
    await act(async () => rejectRequest(new Error("offline")));
    expect(input.value).toBe("Saver@example.com");
    expect(screen.getByRole("alert").textContent).toContain("Vui lòng thử lại");
    vi.mocked(subscribeToGoldAlerts).mockResolvedValueOnce({
      email: "saver@example.com",
      status: "ACTIVE",
      buyAlertEnabled: true,
      subscribedAt: summary.time,
      alreadySubscribed: false,
      confirmationEmailSent: true
    });
    fireEvent.click(screen.getByRole("button", { name: "Đăng ký" }));
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("đăng ký thành công")
    );
    expect(subscribeToGoldAlerts).toHaveBeenLastCalledWith("saver@example.com");
  });
});

describe("accessible product comparison", () => {
  it("keeps full names, buy/sell prices and descending score navigation", () => {
    render(
      <ProductTable
        products={[product, { ...product, code: "SJC_BAR", name: "Vàng miếng SJC", score: 80 }]}
        asOf={summary.time}
      />
    );
    const links = screen.getAllByRole("link");
    expect(links[0]?.getAttribute("href")).toBe("/gold/SJC_BAR");
    expect(screen.getAllByText(product.name).length).toBe(2);
    expect(screen.getAllByText(/144\.900\.000/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/148\.900\.000/).length).toBeGreaterThan(0);
  });
  it("does not show a buy signal when current data is incomplete", () => {
    render(
      <ProductTable
        products={[{ ...product, signal: "BUY_DCA", score: 80, sellPrice: 0 }]}
        dataReady={false}
        asOf={summary.time}
      />
    );
    expect(screen.queryByText("Nên mua dần")).toBeNull();
    expect(screen.getAllByText("Chưa đủ dữ liệu").length).toBe(2);
    expect(screen.queryByText(/^0\s*₫$/)).toBeNull();
  });
});

describe("market overview states", () => {
  it("waits for missing data without displaying fabricated prices or percentages", () => {
    render(
      <LiveMarketDashboard
        initialSummary={{
          ...summary,
          products: [],
          world: { ...summary.world, xauUsdPerOz: 0, worldVndPerLuong: 0 }
        }}
      />
    );
    expect(screen.getByRole("heading", { name: "ĐANG CHỜ THÊM DỮ LIỆU" })).toBeTruthy();
    expect(screen.queryByText("0,00%")).toBeNull();
    expect(screen.queryByText(/^0\s*₫$/)).toBeNull();
  });
  it("shows stale dates and updates visible prices from the stream", () => {
    const view = render(<LiveMarketDashboard initialSummary={summary} />);
    expect(screen.getByText("Dữ liệu có thể chưa mới")).toBeTruthy();
    expect(view.container.querySelector("time")?.textContent).toContain("01/09/2026");
    act(() =>
      harness.onSummary?.({
        data: JSON.stringify({ ...summary, products: [{ ...product, sellPrice: 149_500_000 }] })
      })
    );
    expect(screen.getAllByText(/149\.500\.000/).length).toBeGreaterThan(0);
    view.unmount();
    expect(harness.disposeStream).toHaveBeenCalled();
  });
  it("shows a history error without disturbing the overview", async () => {
    vi.mocked(getWorldGoldHistory).mockRejectedValueOnce(new Error("offline"));
    render(<LiveMarketDashboard initialSummary={summary} />);
    fireEvent.click(screen.getByRole("button", { name: /XAU\/USD/ }));
    await screen.findByText("Chưa thể tải dữ liệu lịch sử. Vui lòng thử lại sau.");
    expect(screen.getByRole("heading", { name: "Thị trường vàng hôm nay" })).toBeTruthy();
  });
});

describe("tooltip and style scope", () => {
  it("associates the open tooltip and dismisses it with Escape", () => {
    render(<HelpTooltip text="Giải thích chỉ số" />);
    const button = screen.getByRole("button");
    fireEvent.click(button);
    const tooltip = screen.getByRole("tooltip");
    expect(button.getAttribute("aria-describedby")).toBe(tooltip.id);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
  it("does not apply public tokens to admin routes", () => {
    harness.pathname = "/admin/engine";
    const view = render(
      <SiteFrame>
        <main>Admin</main>
      </SiteFrame>
    );
    expect(view.container.querySelector(".public-shell")).toBeNull();
    harness.pathname = "/";
    view.rerender(
      <SiteFrame>
        <main>Public</main>
      </SiteFrame>
    );
    expect(view.container.querySelector(".public-shell")).not.toBeNull();
  });
});
