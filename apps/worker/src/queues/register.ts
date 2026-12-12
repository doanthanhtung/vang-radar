import { Queue, Worker } from "bullmq";
import { Redis } from "ioredis";
import type { PrismaClient } from "@prisma/client";
import { loadConfig } from "@vang-radar/config";
import { refreshAndSendBuyAlerts } from "../jobs/market-pipeline.js";
import { fetchMacroIndicators } from "../jobs/ingestion.js";

export function registerQueues(prisma: PrismaClient) {
  const config = loadConfig();
  const redisUrl = new URL(config.REDIS_URL);
  const connection = {
    host: redisUrl.hostname,
    port: Number(redisUrl.port || 6379),
    maxRetriesPerRequest: null
  };
  const cacheClient = new Redis(config.REDIS_URL, { maxRetriesPerRequest: null });
  const queueNames = [
    "fetch-domestic-gold",
    "fetch-world-gold",
    "fetch-fx",
    "fetch-macro-indicators",
    "calculate-metrics",
    "generate-signals",
    "send-buy-alerts",
    "refresh-market-summary-cache"
  ];
  const queues = queueNames.map((name) => new Queue(name, { connection }));

  const handlers: Record<string, () => Promise<unknown>> = {
    "fetch-macro-indicators": () => fetchMacroIndicators(prisma),
    "refresh-market-summary-cache": () => refreshAndSendBuyAlerts(prisma, cacheClient)
  };

  const workers = ["fetch-macro-indicators", "refresh-market-summary-cache"].map(
    (name) =>
      new Worker(name, handlers[name]!, {
        connection,
        concurrency: config.WORKER_CONCURRENCY
      })
  );

  return { connection: cacheClient, queues, workers };
}

export async function scheduleJobs(queues: Queue[]) {
  const byName = Object.fromEntries(queues.map((queue) => [queue.name, queue]));
  const legacyQueues = [
    "fetch-domestic-gold",
    "fetch-world-gold",
    "fetch-fx",
    "calculate-metrics",
    "generate-signals",
    "send-buy-alerts"
  ];
  for (const name of legacyQueues) {
    const queue = byName[name];
    if (!queue) continue;
    const repeatableJobs = await queue.getRepeatableJobs();
    await Promise.all(repeatableJobs.map((job) => queue.removeRepeatableByKey(job.key)));
  }

  const macroQueue = byName["fetch-macro-indicators"];
  if (macroQueue) {
    const repeatableJobs = await macroQueue.getRepeatableJobs();
    await Promise.all(repeatableJobs.map((job) => macroQueue.removeRepeatableByKey(job.key)));
    await macroQueue.add(
      "scheduled",
      {},
      { repeat: { pattern: "0 * * * *" }, jobId: "fetch-macro-indicators" }
    );
  }

  await byName["refresh-market-summary-cache"]?.add(
    "scheduled",
    {},
    { repeat: { pattern: "*/5 * * * *" }, jobId: "refresh-market-summary-cache" }
  );
}
