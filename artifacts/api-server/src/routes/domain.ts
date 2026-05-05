import { Router, type IRouter } from "express";
import { z } from "zod";
import dns from "dns/promises";
import { validateQuery } from "../lib/validate";

const router: IRouter = Router();

const domainQuerySchema = z.object({
  domain: z
    .string()
    .min(3)
    .max(253)
    .trim()
    .toLowerCase()
    .transform((v) => v.replace(/^https?:\/\//, "").split("/")[0]!)
    .refine((v) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z]{2,})+$/.test(v), {
      message: "Must be a valid domain name (e.g. example.com)",
    }),
});

async function checkSpf(domain: string): Promise<{ found: boolean; record: string; valid: boolean }> {
  try {
    const records = await dns.resolveTxt(domain);
    const spf = records.flat().find((r) => r.startsWith("v=spf1"));
    if (spf) return { found: true, record: spf, valid: true };
    return { found: false, record: "", valid: false };
  } catch {
    return { found: false, record: "", valid: false };
  }
}

async function checkDmarc(domain: string): Promise<{ found: boolean; record: string; policy: string }> {
  try {
    const records = await dns.resolveTxt(`_dmarc.${domain}`);
    const dmarc = records.flat().find((r) => r.startsWith("v=DMARC1"));
    if (dmarc) {
      const policy = dmarc.match(/p=(\w+)/)?.[1] ?? "none";
      return { found: true, record: dmarc, policy };
    }
    return { found: false, record: "", policy: "none" };
  } catch {
    return { found: false, record: "", policy: "none" };
  }
}

async function checkDkim(domain: string): Promise<{ found: boolean; record: string; selectors: string[] }> {
  const selectors = [
    "default","google","mail","smtp","s1","s2","dkim",
    "key1","k1","selector1","selector2","mailjet","sendgrid","mg","pm",
  ];
  const found: string[] = [];
  let foundRecord = "";

  await Promise.all(
    selectors.map(async (sel) => {
      try {
        const records = await dns.resolveTxt(`${sel}._domainkey.${domain}`);
        const flat = records.flat().join("");
        if (flat.includes("v=DKIM1")) {
          found.push(sel);
          if (!foundRecord) foundRecord = flat.substring(0, 80) + "...";
        }
      } catch { /* not found */ }
    })
  );

  return { found: found.length > 0, record: foundRecord, selectors: found };
}

async function checkMx(domain: string): Promise<{ found: boolean; records: string[] }> {
  try {
    const records = await dns.resolveMx(domain);
    records.sort((a, b) => a.priority - b.priority);
    return { found: records.length > 0, records: records.map((r) => `${r.priority} ${r.exchange}`) };
  } catch {
    return { found: false, records: [] };
  }
}

router.get("/domain/auth", validateQuery(domainQuerySchema), async (req, res, next) => {
  const { domain } = req.query as z.infer<typeof domainQuerySchema>;

  const [spf, dmarc, dkim, mx] = await Promise.all([
    checkSpf(domain),
    checkDmarc(domain),
    checkDkim(domain),
    checkMx(domain),
  ]);

  const score =
    (spf.valid   ? 25 : 0) +
    (dkim.found  ? 35 : 0) +
    (dmarc.found ? 30 : 0) +
    (mx.found    ? 10 : 0);

  res.json({ ok: true, domain, score, spf, dkim, dmarc, mx });
});

export default router;
