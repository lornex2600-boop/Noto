import { Router, type IRouter } from "express";
import dns from "dns/promises";

const router: IRouter = Router();

const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com","guerrillamail.com","tempmail.com","throwam.com","yopmail.com",
  "sharklasers.com","guerrillamailblock.com","grr.la","guerrillamail.info",
  "guerrillamail.biz","guerrillamail.de","guerrillamail.net","guerrillamail.org",
  "spam4.me","trashmail.com","trashmail.me","trashmail.net","trashmail.at",
  "dispostable.com","mailnull.com","spamgourmet.com","spamgourmet.net",
  "spamgourmet.org","spamherelots.com","tempr.email","discard.email",
  "fakeinbox.com","maildrop.cc","mailnesia.com","mailnull.com",
  "spamspot.com","spamthisplease.com","throwam.com","throwam.net",
  "throwam.org","tempinbox.com","temp-mail.org","tempmail.net",
  "tempmailer.com","getonemail.com","mailcatch.com","inboxclean.com",
  "trashmail.io","wegwerfmail.de","wegwerfmail.net","wegwerfmail.org",
  "10minutemail.com","10minutemail.net","10minutemail.org","20minutemail.com",
  "mohmal.com","33mail.com","spamgrap.com","mailtemp.info","spamfree24.org",
  "discard.email","duck.com","anonaddy.com","simplelogin.io","tuta.com",
]);

function isValidFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

async function getMxRecords(domain: string): Promise<{ valid: boolean; records: string[] }> {
  try {
    const records = await dns.resolveMx(domain);
    records.sort((a, b) => a.priority - b.priority);
    return { valid: records.length > 0, records: records.map((r) => r.exchange) };
  } catch {
    return { valid: false, records: [] };
  }
}

async function getDomainAge(domain: string): Promise<string> {
  try {
    const txt = await dns.resolveTxt(domain);
    const flat = txt.flat().join(" ").toLowerCase();
    if (flat.includes("v=spf")) return "established (has SPF)";
    return "unknown";
  } catch {
    return "unknown";
  }
}

router.post("/email/verify", async (req, res) => {
  const { email } = req.body as { email: string };

  if (!email || typeof email !== "string") {
    res.status(400).json({ ok: false, error: "email is required" });
    return;
  }

  const trimmed = email.trim().toLowerCase();
  const formatValid = isValidFormat(trimmed);

  if (!formatValid) {
    res.json({
      ok: true,
      result: {
        email: trimmed,
        formatValid: false,
        mxValid: false,
        isDisposable: false,
        domainAge: "unknown",
        score: 0,
        verdict: "invalid",
        details: ["Invalid email format"],
      },
    });
    return;
  }

  const domain = trimmed.split("@")[1];
  const isDisposable = DISPOSABLE_DOMAINS.has(domain);
  const [mxResult, domainAge] = await Promise.all([
    getMxRecords(domain),
    getDomainAge(domain),
  ]);

  const details: string[] = [];
  let score = 0;

  if (formatValid) { score += 25; details.push("✓ Valid email format"); }
  if (mxResult.valid) { score += 35; details.push(`✓ MX records found: ${mxResult.records[0]}`); }
  else { details.push("✗ No MX records — domain cannot receive email"); }
  if (!isDisposable) { score += 25; details.push("✓ Not a known disposable domain"); }
  else { details.push("⚠ Disposable / temporary email domain detected"); }
  if (domainAge !== "unknown") { score += 15; details.push(`✓ Domain age: ${domainAge}`); }
  else { details.push("~ Domain age: unknown"); }

  const verdict = score >= 75 ? "deliverable" : score >= 40 ? "risky" : "undeliverable";

  res.json({
    ok: true,
    result: {
      email: trimmed,
      formatValid,
      mxValid: mxResult.valid,
      mxRecords: mxResult.records,
      isDisposable,
      domainAge,
      score,
      verdict,
      details,
    },
  });
});

export default router;
