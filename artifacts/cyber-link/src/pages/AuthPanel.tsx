import { useState } from "react";
import { Card, CardTitle, CardDesc, Btn } from "@/components/ui-kit";

interface AuthResult {
  domain: string;
  score: number;
  spf: { found: boolean; record: string; valid: boolean };
  dkim: { found: boolean; record: string; selectors: string[] };
  dmarc: { found: boolean; record: string; policy: string };
  mx: { found: boolean; records: string[] };
}

function ScoreArc({ score }: { score: number }) {
  const color = score >= 75 ? "var(--accent)" : score >= 40 ? "#f59e0b" : "var(--warn)";
  const label = score >= 75 ? "Excellent" : score >= 40 ? "Needs Work" : "At Risk";
  return (
    <div style={{ textAlign: "center", padding: "16px 0" }}>
      <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 52, fontWeight: 800, color, lineHeight: 1 }}>{score}</div>
      <div style={{ fontSize: 10, letterSpacing: 2, color: "var(--muted)", textTransform: "uppercase", marginTop: 4 }}>Auth Score — {label}</div>
      <div style={{ marginTop: 8, height: 4, background: "var(--surface)", borderRadius: 4, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${score}%`, background: `linear-gradient(90deg, var(--warn), ${color})`, borderRadius: 4, transition: "width 1s ease" }} />
      </div>
    </div>
  );
}

function AuthRow({ label, found, detail, recommendation }: { label: string; found: boolean; detail: string; recommendation?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ borderBottom: "1px solid var(--border-color)", padding: "14px 0" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }} onClick={() => setOpen(!open)}>
        <div style={{
          width: 28, height: 28, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, flexShrink: 0,
          background: found ? "rgba(0,229,160,0.12)" : "rgba(255,107,53,0.12)",
          color: found ? "var(--accent)" : "var(--warn)",
          border: `1px solid ${found ? "rgba(0,229,160,0.3)" : "rgba(255,107,53,0.3)"}`,
        }}>
          {found ? "✓" : "✗"}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 13, fontWeight: 700 }}>{label}</div>
          <div style={{ fontSize: 11, color: "var(--muted)" }}>{found ? "Configured" : "Not configured"}</div>
        </div>
        <div style={{ color: "var(--muted)", fontSize: 12 }}>{open ? "▲" : "▼"}</div>
      </div>
      {open && (
        <div style={{ marginTop: 12, paddingLeft: 40 }}>
          {detail && (
            <div style={{ background: "var(--surface)", borderRadius: 6, padding: "10px 12px", fontSize: 11, color: "var(--accent)", wordBreak: "break-all", marginBottom: 8, fontFamily: "'DM Mono', monospace" }}>
              {detail || "No record found"}
            </div>
          )}
          {!found && recommendation && (
            <div style={{ fontSize: 11, color: "var(--accent2)", background: "rgba(0,136,255,0.07)", border: "1px solid rgba(0,136,255,0.15)", borderRadius: 6, padding: "8px 12px", lineHeight: 1.6 }}>
              ℹ <strong>How to fix:</strong> {recommendation}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function AuthPanel() {
  const [domain, setDomain] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AuthResult | null>(null);
  const [error, setError] = useState("");

  const check = async () => {
    if (!domain.trim()) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch(`/api/domain/auth?domain=${encodeURIComponent(domain.trim())}`);
      const data = await res.json() as { ok: boolean; error?: string } & AuthResult;
      if (data.ok) setResult(data);
      else setError(data.error || "Unknown error");
    } catch {
      setError("Network error — could not reach API");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardTitle icon="🔐">Email Authentication & DNS Checker</CardTitle>
      <CardDesc>Check SPF, DKIM, DMARC, and MX records for your sending domain. Proper authentication is required to land in the inbox.</CardDesc>

      <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
        <input
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && check()}
          placeholder="yourdomain.com"
          style={{
            background: "var(--surface)", border: "1px solid var(--border-color)", borderRadius: 7,
            padding: "10px 14px", color: "var(--text)", fontFamily: "'DM Mono', monospace",
            fontSize: 13, outline: "none", flex: 1, minWidth: 200, transition: "border-color 0.2s",
          }}
          onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
          onBlur={(e) => (e.target.style.borderColor = "var(--border-color)")}
        />
        <Btn onClick={check} disabled={loading} variant="primary">
          {loading ? "⟳ Checking..." : "🔍 Check Domain"}
        </Btn>
      </div>

      {error && (
        <div style={{ background: "rgba(255,107,53,0.1)", border: "1px solid rgba(255,107,53,0.2)", borderRadius: 8, padding: "12px 16px", color: "var(--warn)", fontSize: 12, marginBottom: 16 }}>
          ✗ {error}
        </div>
      )}

      {result && (
        <>
          <ScoreArc score={result.score} />

          <div style={{ marginTop: 8 }}>
            <AuthRow
              label="SPF — Sender Policy Framework"
              found={result.spf.valid}
              detail={result.spf.record}
              recommendation={"Add a TXT record to your DNS: v=spf1 include:_spf.google.com ~all (replace with your provider's SPF include)"}
            />
            <AuthRow
              label="DKIM — DomainKeys Identified Mail"
              found={result.dkim.found}
              detail={result.dkim.selectors.length > 0 ? `Selectors found: ${result.dkim.selectors.join(", ")}` : ""}
              recommendation="Enable DKIM in your email provider dashboard. They'll give you a TXT record to add at [selector]._domainkey.yourdomain.com"
            />
            <AuthRow
              label="DMARC — Domain-based Message Authentication"
              found={result.dmarc.found}
              detail={result.dmarc.record ? `${result.dmarc.record} | Policy: p=${result.dmarc.policy}` : ""}
              recommendation='Add a TXT record at _dmarc.yourdomain.com: v=DMARC1; p=quarantine; rua=mailto:dmarc@yourdomain.com'
            />
            <AuthRow
              label="MX — Mail Exchange Records"
              found={result.mx.found}
              detail={result.mx.records.join("\n")}
              recommendation="Add MX records through your domain registrar or DNS host pointing to your mail server"
            />
          </div>

          <div style={{ marginTop: 20, background: "var(--surface)", borderRadius: 8, padding: 16, fontSize: 12 }}>
            <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, marginBottom: 10, fontSize: 13 }}>
              📋 Quick-Copy DNS Records
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {!result.spf.valid && (
                <CopyRow label="SPF (example)" value={`v=spf1 include:${result.domain} ~all`} />
              )}
              {!result.dmarc.found && (
                <CopyRow label="DMARC (starter)" value={`v=DMARC1; p=none; rua=mailto:dmarc@${result.domain}`} />
              )}
              {result.spf.valid && result.dkim.found && result.dmarc.found && (
                <div style={{ color: "var(--accent)", fontSize: 12 }}>🎉 All authentication records are in place!</div>
              )}
            </div>
          </div>
        </>
      )}

      <div style={{ marginTop: 24, borderTop: "1px solid var(--border-color)", paddingTop: 20 }}>
        <div style={{ fontSize: 10, letterSpacing: 2, color: "var(--muted)", textTransform: "uppercase", marginBottom: 12 }}>What Each Record Does</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
          {[
            { name: "SPF", icon: "📋", desc: "Lists which servers are allowed to send email for your domain. Prevents spoofing." },
            { name: "DKIM", icon: "✍️", desc: "Cryptographically signs each email. Proves the message wasn't tampered with." },
            { name: "DMARC", icon: "🛡️", desc: "Tells receiving servers what to do with SPF/DKIM failures. Controls your policy." },
            { name: "MX", icon: "📬", desc: "Directs incoming email to your mail servers. Required to receive replies." },
          ].map(({ name, icon, desc }) => (
            <div key={name} style={{ background: "var(--surface)", border: "1px solid var(--border-color)", borderRadius: 8, padding: 12 }}>
              <div style={{ fontSize: 14, marginBottom: 4 }}>{icon} <strong>{name}</strong></div>
              <div style={{ fontSize: 11, color: "var(--muted)", lineHeight: 1.5 }}>{desc}</div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
      <div style={{ flex: 1, background: "var(--card)", borderRadius: 5, padding: "6px 10px", fontSize: 11, color: "var(--accent)", fontFamily: "'DM Mono', monospace", wordBreak: "break-all" }}>
        <span style={{ color: "var(--muted)", marginRight: 6 }}>{label}:</span>{value}
      </div>
      <button onClick={copy} style={{ padding: "6px 10px", borderRadius: 5, border: "1px solid var(--border-color)", background: "none", color: copied ? "var(--accent)" : "var(--muted)", cursor: "pointer", fontSize: 10, whiteSpace: "nowrap" }}>
        {copied ? "✓ Copied" : "Copy"}
      </button>
    </div>
  );
}
