import { pgTable, text, timestamp, integer } from "drizzle-orm/pg-core";

export const jobsTable = pgTable("jobs", {
  id:        text("id").primaryKey(),
  data:      text("data").notNull(),
  status:    text("status", { enum: ["pending", "processing", "done", "failed"] })
               .notNull()
               .default("pending"),
  error:     text("error"),
  result:    text("result"),
  attempts:  integer("attempts").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type Job        = typeof jobsTable.$inferSelect;
export type JobStatus  = "pending" | "processing" | "done" | "failed";
