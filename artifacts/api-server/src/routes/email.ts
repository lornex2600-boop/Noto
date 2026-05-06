import { Router, type IRouter } from "express";
import { z } from "zod";
import dns from "dns/promises";
import { validateBody } from "../lib/validate";
import { safeExecute } from "../lib/safe-execute";

const router: IRouter = Router();

const emailSchema = z.object({
  email: z
    .string()
    .min(3)
    .max(254)
    .trim()
    .toLowerCase()
    .refine((v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), {
      message: "Invalid email address format",
    }),
});

const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com","guerrillamail.com","tempmail.com","throwam.com","yopmail.com",
  "sharklasers.com","guerrillamailblock.com","grr.la","guerrillamail.info",
  "guerrillamail.biz","guerrillamail.de","guerrillamail.net","guerrillamail.org",
  "spam4.me","trashmail.com","trashmail.me","trashmail.net","trashmail.at",
  "dispostable.com","mailnull.com","spamgourmet.com","spamgourmet.net",
  "spamgourmet.org","spamherelots.com","tempr.email","discard.email",
  "fakeinbox.com","maildrop.cc","mailnesia.com",
  "spamspot.com","spamthisplease.com","throwam.net","throwam.org",
  "tempinbox.com","temp-mail.org","tempmail.net",
  "tempmailer.com","getonemail.com","mailcatch.com","inboxclean.com",
  "trashmail.io","wegwerfmail.de","wegwerfmail.net","wegwerfmail.org",
  "10minutemail.com","10minutemail.net","10minutemail.org","20minutemail.com",
  "mohmal.com","33mail.com","spamgrap.com","mailtemp.info","spamfree24.org",
  "duck.com","anonaddy.com","simplelogin.io","tuta.com",
]);

async function getMxRecords(domain: string): Promise<{ valid: boolean; records: string[] }> {
  return safeExecute(
    async () => {
      const records = await dns.resolveMx(domain);
      records.sort((a, b) => a.priority - b.priority);
      return { valid: records.length > 0, records: records.map((r) => r.exchange) };
    },
    2, 300, `mx:${domain}`,
  ).catch(() => ({ valid: false, records: [] as string[] }));
}

async function getDomainAge(domain: string): Promise<string> {
  return safeExecute(
    async () => {
      const txt = await dns.resolveTxt(domain);
      const flat = txt.flat().join(" ").toLowerCase();
      return flat.includes("v=spf") ? "established (has SPF)" : "unknown";
    },
    2, 300, `domainAge:${domain}`,
  ).catch(() => "unknown");
}

router.post("/email/verify", validateBody(emailSchema), async (req, res, next) => {
  try {
    const { email } = req.body as z.infer<typeof emailSchema>;
    const domain = email.split("@")[1]!;

    req.log.info({ email, domain }, "email:verify_start");

    const isDisposable = DISPOSABLE_DOMAINS.has(domain);
    const [mxResult, domainAge] = await Promise.all([
      getMxRecords(domain),
      getDomainAge(domain),
    ]);

    const details: string[] = [];
    let score = 0;

    score += 25;
    details.push("✓ Valid email format");

    if (mxResult.valid) {
      score += 35;
      details.push(`✓ MX records found: ${mxResult.records[0]}`);
    } else {
      details.push("✗ No MX records — domain cannot receive email");
    }

    if (!isDisposable) {
      score += 25;
      details.push("✓ Not a known disposable domain");
    } else {
      details.push("✗ Disposable / temporary email domain detected");
    }

    if (domainAge !== "unknown") {
      score += 15;
      details.push(`✓ Domain age: ${domainAge}`);
    } else {
      details.push("~ Domain age: unknown");
    }

    const verdict =
      score >= 75 ? "deliverable" : score >= 40 ? "risky" : "undeliverable";

    req.log.info({ email, score, verdict, mxValid: mxResult.valid, isDisposable }, "email:verify_done");

    res.json({
      ok: true,
      result: {
        email, formatValid: true, mxValid: mxResult.valid,
        mxRecords: mxResult.records, isDisposable, domainAge, score, verdict, details,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
