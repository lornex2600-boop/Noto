import { logger } from "./logger";

export async function safeExecute<T>(
  fn: () => Promise<T>,
  retries = 2,
  delayMs = 300,
  label = "operation",
): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (retries <= 0) {
      logger.warn({ err, label }, `safeExecute: all retries exhausted`);
      throw err;
    }
    logger.warn({ err, retries, label }, `safeExecute: retrying after ${delayMs}ms`);
    await new Promise((r) => setTimeout(r, delayMs));
    return safeExecute(fn, retries - 1, delayMs * 2, label);
  }
}
