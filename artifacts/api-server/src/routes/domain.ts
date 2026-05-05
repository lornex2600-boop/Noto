import { Router, type IRouter } from "express";
import dns from "dns/promises";

const router: IRouter = Router();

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
      const policyMatch = dmarc.match(/p=(\w+)/);
      const policy = policyMatch ? policyMatch[1] : "none";
      return { found: true, record: dmarc, policy };
    }
    return { found: false, record: "", policy: "none" };
  } catch {
    return { found: false, record: "", policy: "none" };
  }
}

async function checkDkim(domain: string, selector = "default"): Promise<{ found: boolean; record: string; selectors: string[] }> {
  const selectors = ["default", "google", "mail", "smtp", "s1", "s2", "dkim", "key1", "k1", "selector1", "selector2", "mailjet", "sendgrid", "mg", "pm"];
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
      } catch {
        // not found
      }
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

router.get("/domain/auth", async (req, res) => {
  const domain = req.query["domain"] as string;

  if (!domain) {
    res.status(400).json({ ok: false, error: "domain query param required" });
    return;
  }

  const clean = domain.replace(/^https?:\/\//, "").split("/")[0].toLowerCase();

  const [spf, dmarc, dkim, mx] = await Promise.all([
    checkSpf(clean),
    checkDmarc(clean),
    checkDkim(clean),
    checkMx(clean),
  ]);

  let score = 0;
  if (spf.valid) score += 25;
  if (dkim.found) score += 35;
  if (dmarc.found) score += 30;
  if (mx.found) score += 10;

  res.json({
    ok: true,
    domain: clean,
    score,
    spf,
    dkim,
    dmarc,
    mx,
  });
});

export default router;
