import { Router, type IRouter } from "express";
import { z } from "zod";
import dns from "dns/promises";
import { validateQuery } from "../lib/validate";
import { safeExecute } from "../lib/safe-execute";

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
  return safeExecute(
    async () => {
      const records = await dns.resolveTxt(domain);
      const spf = records.flat().find((r) => r.startsWith("v=spf1"));
      if (spf) return { found: true, record: spf, valid: true };
      return { found: false, record: "", valid: false };
    },
    2, 300, `spf:${domain}`,
  ).catch(() => ({ found: false, record: "", valid: false }));
}

async function checkDmarc(domain: string): Promise<{ found: boolean; record: string; policy: string }> {
  return safeExecute(
    async () => {
      const records = await dns.resolveTxt(`_dmarc.${domain}`);
      const dmarc = records.flat().find((r) => r.startsWith("v=DMARC1"));
      if (dmarc) {
        const policy = dmarc.match(/p=(\w+)/)?.[1] ?? "none";
        return { found: true, record: dmarc, policy };
      }
      return { found: false, record: "", policy: "none" };
    },
    2, 300, `dmarc:${domain}`,
  ).catch(() => ({ found: false, record: "", policy: "none" }));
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
      await safeExecute(
        async () => {
          const records = await dns.resolveTxt(`${sel}._domainkey.${domain}`);
          const flat = records.flat().join("");
          if (flat.includes("v=DKIM1")) {
            found.push(sel);
            if (!foundRecord) foundRecord = flat.substring(0, 80) + "...";
          }
        },
        1, 200, `dkim:${sel}._domainkey.${domain}`,
      ).catch(() => { /* selector not found — expected */ });
    }),
  );

  return { found: found.length > 0, record: foundRecord, selectors: found };
}

async function checkMx(domain: string): Promise<{ found: boolean; records: string[] }> {
  return safeExecute(
    async () => {
      const records = await dns.resolveMx(domain);
      records.sort((a, b) => a.priority - b.priority);
      return { found: records.length > 0, records: records.map((r) => `${r.priority} ${r.exchange}`) };
    },
    2, 300, `mx:${domain}`,
  ).catch(() => ({ found: false, records: [] as string[] }));
}

router.get("/domain/auth", validateQuery(domainQuerySchema), async (req, res, next) => {
  try {
    const { domain } = res.locals["validatedQuery"] as z.infer<typeof domainQuerySchema>;

    req.log.info({ domain }, "domain:auth_start");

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

    req.log.info({ domain, score, spf: spf.valid, dkim: dkim.found, dmarc: dmarc.found, mx: mx.found }, "domain:auth_done");

    res.json({ ok: true, domain, score, spf, dkim, dmarc, mx });
  } catch (err) {
    next(err);
  }
});

export default router;
