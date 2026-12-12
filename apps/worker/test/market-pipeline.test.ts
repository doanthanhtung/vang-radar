import { describe, expect, it } from "vitest";
import { refreshAndSendBuyAlerts } from "../src/jobs/market-pipeline.js";
import { scheduleJobs } from "../src/queues/register.js";

describe("refreshAndSendBuyAlerts", () => {
  it("sends alerts only after a snapshot has been published", async () => {
    const calls: string[] = [];
    const refresh = async () => {
      calls.push("refresh");
      return "snapshot-1";
    };
    const send = async (_prisma: unknown, _redis: unknown, snapshotId?: string) => {
      calls.push(`send:${snapshotId ?? "missing"}`);
      return { sent: 1 };
    };

    await refreshAndSendBuyAlerts({} as never, {} as never, refresh, send);

    expect(calls).toEqual(["refresh", "send:snapshot-1"]);
  });

  it("does not check alerts when snapshot publishing fails", async () => {
    const sendCalls: unknown[] = [];
    const refresh = async () => null;
    const send = async (...args: unknown[]) => {
      sendCalls.push(args);
      return { sent: 1 };
    };

    await refreshAndSendBuyAlerts({} as never, {} as never, refresh, send);

    expect(sendCalls).toHaveLength(0);
  });

  it("removes the legacy standalone alert schedule", async () => {
    const removed: unknown[] = [];
    const added: unknown[] = [];
    const names = [
      "fetch-domestic-gold",
      "fetch-world-gold",
      "fetch-fx",
      "fetch-macro-indicators",
      "calculate-metrics",
      "generate-signals",
      "send-buy-alerts",
      "refresh-market-summary-cache"
    ];
    const queues = names.map((name) => ({
      name,
      getRepeatableJobs: async () => [{ key: `${name}-legacy` }],
      removeRepeatableByKey: async (key: string) => {
        removed.push([name, key]);
        return true;
      },
      add: async (...args: unknown[]) => {
        added.push([name, ...args]);
        return {};
      }
    }));

    await scheduleJobs(queues as never);

    expect(removed).toHaveLength(7);
    expect(added).toEqual([
      [
        "fetch-macro-indicators",
        "scheduled",
        {},
        { repeat: { pattern: "0 * * * *" }, jobId: "fetch-macro-indicators" }
      ],
      [
        "refresh-market-summary-cache",
        "scheduled",
        {},
        { repeat: { pattern: "*/5 * * * *" }, jobId: "refresh-market-summary-cache" }
      ]
    ]);
  });
});
