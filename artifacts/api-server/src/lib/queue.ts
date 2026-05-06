import { EventEmitter } from "events";
import { db, jobsTable } from "@workspace/db";
import { eq, and, lt, inArray, sql } from "drizzle-orm";
import { withRetry } from "./retry";
import { logger } from "./logger";

export type JobStatus = "pending" | "processing" | "done" | "failed";

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

class Queue extends EventEmitter {
  private processor: ((data: string) => Promise<unknown>) | null = null;
  private concurrency = 5;
  private activeCount  = 0;
  private pendingIds: string[] = [];

  constructor(concurrency = 5) {
    super();
    this.setMaxListeners(200);
    this.concurrency = concurrency;
    this.startPolling();
  }

  process(fn: (data: string) => Promise<unknown>) {
    this.processor = fn;
  }

  async add(data: string) {
    const id = makeId();
    const [job] = await db
      .insert(jobsTable)
      .values({ id, data, status: "pending", attempts: 0 })
      .returning();
    this.pendingIds.push(id);
    this.tick();
    void this.emitStats();
    logger.info({ jobId: id }, "job:queued");
    return job;
  }

  async addBulk(entries: string[]) {
    if (!entries.length) return [];
    const rows = entries.map((data) => ({
      id: makeId(), data, status: "pending" as const, attempts: 0,
    }));
    const jobs = await db.insert(jobsTable).values(rows).returning();
    this.pendingIds.push(...jobs.map((j) => j.id));
    this.tick();
    void this.emitStats();
    logger.info({ count: jobs.length }, "job:bulk_queued");
    return jobs;
  }

  async getJob(id: string) {
    const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, id));
    return job ?? null;
  }

  async getStats() {
    const rows = await db
      .select({
        status: jobsTable.status,
        count:  sql<number>`cast(count(*) as int)`,
      })
      .from(jobsTable)
      .groupBy(jobsTable.status);

    const m: Record<string, number> = {};
    for (const r of rows) m[r.status] = r.count;

    const pending    = m["pending"]    ?? 0;
    const processing = m["processing"] ?? 0;
    const done       = m["done"]       ?? 0;
    const failed     = m["failed"]     ?? 0;

    return { total: pending + processing + done + failed, pending, processing, done, failed };
  }

  async cleanup(olderThanHours: number) {
    const cutoff  = new Date(Date.now() - olderThanHours * 3_600_000);
    const deleted = await db
      .delete(jobsTable)
      .where(
        and(
          inArray(jobsTable.status, ["done", "failed"]),
          lt(jobsTable.createdAt, cutoff),
        ),
      )
      .returning({ id: jobsTable.id });
    if (deleted.length) void this.emitStats();
    logger.info({ deleted: deleted.length, olderThanHours }, "job:cleanup");
    return deleted.length;
  }

  private async emitStats() {
    try { this.emit("stats", await this.getStats()); } catch {}
  }

  private async startPolling() {
    while (true) {
      if (this.activeCount < this.concurrency) {
        const rows = await db
          .select({ id: jobsTable.id })
          .from(jobsTable)
          .where(eq(jobsTable.status, "pending"))
          .orderBy(jobsTable.createdAt)
          .limit(this.concurrency - this.activeCount)
          .catch(() => []);
        for (const r of rows) {
          if (!this.pendingIds.includes(r.id)) this.pendingIds.push(r.id);
        }
        this.tick();
      }
      await new Promise((r) => setTimeout(r, 2000));
    }
  }

  private tick() {
    while (this.activeCount < this.concurrency && this.pendingIds.length > 0) {
      this.runJob(this.pendingIds.shift()!);
    }
  }

  private async runJob(id: string) {
    if (!this.processor) return;
    this.activeCount++;
    try {
      await db
        .update(jobsTable)
        .set({ status: "processing" })
        .where(and(eq(jobsTable.id, id), eq(jobsTable.status, "pending")));

      const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, id));
      if (!job || job.status !== "processing") {
        this.activeCount--;
        this.tick();
        return;
      }

      this.emit("job", { id, status: "processing" });
      void this.emitStats();
      logger.info({ jobId: id }, "job:processing");

      const result = await withRetry(() => this.processor!(job.data), {
        attempts: 3, baseDelayMs: 200,
      });

      await db
        .update(jobsTable)
        .set({ status: "done", result: JSON.stringify(result), attempts: job.attempts + 1 })
        .where(eq(jobsTable.id, id));

      this.emit("job", { id, status: "done" });
      void this.emitStats();
      logger.info({ jobId: id, attempts: job.attempts + 1 }, "job:done");
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      const [job] = await db
        .select({ attempts: jobsTable.attempts })
        .from(jobsTable)
        .where(eq(jobsTable.id, id))
        .catch(() => [{ attempts: 0 }]);

      await db
        .update(jobsTable)
        .set({ status: "failed", error, attempts: (job?.attempts ?? 0) + 1 })
        .where(eq(jobsTable.id, id))
        .catch(() => {});

      this.emit("job", { id, status: "failed", error });
      void this.emitStats();
      logger.error({ jobId: id, error }, "job:failed");
    } finally {
      this.activeCount--;
      this.tick();
    }
  }
}

export const jobQueue = new Queue(5);
