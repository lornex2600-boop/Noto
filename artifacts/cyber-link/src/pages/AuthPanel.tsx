import { useState } from "react";
import { Card, CardTitle, CardDesc, Btn, Divider, Tag, StatBox, Label } from "@/components/ui-kit";

interface AuthResult {
  domain: string; score: number;
  spf:   { found: boolean; record: string; valid: boolean };
  dkim:  { found: boolean; record: string; selectors: string[] };
  dmarc: { found: boolean; record: string; policy: string };
  mx:    { found: boolean; records: string[] };
}

function ScoreDisplay({ score }: { score: number }) {
  const color  = score >= 75 ? "var(--green)"  : score >= 40 ? "var(--amber)" : "var(--red)";
  const label  = score >= 75 ? "EXCELLENT"     : score >= 40 ? "NEEDS WORK"  : "AT RISK";
  const width  = `${score}%`;
  return (
    <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 3, padding: "20px 24px", marginBottom: 16 }}>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 16, marginBottom: 14 }}>
        <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 64, fontWeight: 800, color, lineHeight: 1 }}>{score}</div>
        <div style={{ paddingBottom: 8 }}>
          <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 12, fontWeight: 700, color, letterSpacing: 1 }}>{label}</div>
          <div style={{ fontSize: 10, color: "var(--text3)", marginTop: 2 }}>Authentication Score / 100</div>
        </div>
      </div>
      <div style={{ height: 3, background: "var(--border)", borderRadius: 0 }}>
        <div style={{ height: "100%", width, background: color, transition: "width 1s ease" }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontSize: 9, color: "var(--text3)", fontFamily: "'DM Mono', monospace", letterSpacing: 1 }}>
        <span>0 — AT RISK</span><span>50 — NEEDS WORK</span><span>100 — EXCELLENT</span>
      </div>
    </div>
  );
}

function AuthRow({ label, points, found, detail, recommendation }: {
  label: string; points: number; found: boolean; detail: string; recommendation?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ borderBottom: "1px solid var(--border)" }}>
      <div onClick={() => setOpen(!open)} style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", cursor: "pointer", transition: "background 0.1s" }}
        onMouseEnter={e => (e.currentTarget as HTMLDivElement).style.background = "rgba(255,255,255,0.015)"}
        onMouseLeave={e => (e.currentTarget as HTMLDivElement).style.background = "transparent"}
      >
        <div style={{ width: 8, height: 8, borderRadius: "50%", background: found ? "var(--green)" : "var(--red)", flexShrink: 0, boxShadow: found ? "0 0 8px rgba(34,197,94,0.4)" : "0 0 8px rgba(229,53,53,0.4)" }} />
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 13, fontWeight: 700 }}>{label}</div>
          <div style={{ fontSize: 10, color: "var(--text3)", marginTop: 2, fontFamily: "'DM Mono', monospace" }}>
            {found ? "✓ CONFIGURED" : "✗ NOT FOUND"} — {points} pts
          </div>
        </div>
        <Tag color={found ? "green" : "red"}>{found ? "PASS" : "FAIL"}</Tag>
        <span style={{ color: "var(--text3)", fontSize: 10, marginLeft: 8 }}>{open ? "▲" : "▼"}</span>
      </div>
      {open && (
        <div style={{ padding: "0 16px 16px 36px" }}>
          {detail ? (
            <div style={{ background: "#000", border: "1px solid var(--border)", borderRadius: 3, padding: "10px 14px", fontSize: 11, color: found ? "var(--green)" : "var(--text2)", fontFamily: "'DM Mono', monospace", wordBreak: "break-all", marginBottom: 10, lineHeight: 1.7 }}>
              {detail}
            </div>
          ) : (
            <div style={{ background: "rgba(229,53,53,0.05)", border: "1px solid rgba(229,53,53,0.15)", borderRadius: 3, padding: "10px 14px", fontSize: 11, color: "var(--text2)", fontFamily: "'DM Mono', monospace", marginBottom: 10 }}>
              No record found
            </div>
          )}
          {!found && recommendation && (
            <div style={{ background: "rgba(59,130,246,0.05)", border: "1px solid rgba(59,130,246,0.15)", borderLeft: "2px solid var(--blue)", borderRadius: 3, padding: "10px 14px", fontSize: 11, color: "var(--text2)", lineHeight: 1.7 }}>
              <strong style={{ color: "var(--blue)" }}>HOW TO FIX</strong><br />{recommendation}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => { navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
      <div style={{ flex: 1, background: "#000", border: "1px solid var(--border)", borderRadius: 3, padding: "8px 12px", fontSize: 11, color: "var(--text2)", fontFamily: "'DM Mono', monospace", wordBreak: "break-all" }}>
        <span style={{ color: "var(--text3)" }}>{label}: </span>{value}
      </div>
      <button onClick={copy} style={{ padding: "8px 12px", borderRadius: 3, border: `1px solid ${copied ? "rgba(34,197,94,0.3)" : "var(--border)"}`, background: "none", color: copied ? "var(--green)" : "var(--text2)", cursor: "pointer", fontSize: 10, fontFamily: "'DM Mono', monospace", whiteSpace: "nowrap", transition: "all 0.15s" }}>
        {copied ? "✓ COPIED" : "COPY"}
      </button>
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
    setLoading(true); setError(""); setResult(null);
    try {
      const res = await fetch(`/api/domain/auth?domain=${encodeURIComponent(domain.trim())}`);
      const data = await res.json() as { ok: boolean; error?: string } & AuthResult;
      if (data.ok) setResult(data); else setError(data.error || "Unknown error");
    } catch { setError("Network error"); }
    finally { setLoading(false); }
  };

  return (
    <>
      <Card>
        <CardTitle icon="◈">Email Authentication & DNS Checker</CardTitle>
        <CardDesc>Enter your sending domain to check SPF, DKIM, DMARC, and MX records in real time via live DNS lookup.</CardDesc>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <input value={domain} onChange={e => setDomain(e.target.value)} onKeyDown={e => e.key === "Enter" && check()} placeholder="yourdomain.com" className="input-pro" style={{ flex: 1, minWidth: 200 }} />
          <Btn onClick={check} disabled={loading} variant="primary">{loading ? "⟳ CHECKING DNS..." : "▶ CHECK DOMAIN"}</Btn>
        </div>

        {error && (
          <div style={{ marginTop: 14, background: "rgba(229,53,53,0.06)", border: "1px solid rgba(229,53,53,0.2)", borderLeft: "2px solid var(--red)", borderRadius: 3, padding: "10px 14px", fontSize: 11, color: "var(--red)", fontFamily: "'DM Mono', monospace" }}>
            ✗ {error}
          </div>
        )}
      </Card>

      {result && (
        <>
          <Card>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16, flexWrap: "wrap", gap: 8 }}>
              <div>
                <Label>Domain Scanned</Label>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 18, fontWeight: 800, marginTop: 4 }}>{result.domain}</div>
              </div>
            </div>
            <ScoreDisplay score={result.score} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10 }}>
              <StatBox label="SPF"   value={result.spf.valid   ? "PASS" : "FAIL"} accent={result.spf.valid   ? "green" : "red"} />
              <StatBox label="DKIM"  value={result.dkim.found  ? "PASS" : "FAIL"} accent={result.dkim.found  ? "green" : "red"} />
              <StatBox label="DMARC" value={result.dmarc.found ? "PASS" : "FAIL"} accent={result.dmarc.found ? "green" : "red"} />
              <StatBox label="MX"    value={result.mx.found    ? "PASS" : "FAIL"} accent={result.mx.found    ? "green" : "red"} />
            </div>
          </Card>

          <Card>
            <CardTitle icon="◉">Record Details</CardTitle>
            <CardDesc>Click any row to view the raw DNS record and remediation instructions.</CardDesc>
            <div style={{ border: "1px solid var(--border)", borderRadius: 3, overflow: "hidden" }}>
              <AuthRow label="SPF — Sender Policy Framework" points={25} found={result.spf.valid} detail={result.spf.record}
                recommendation={"Add a TXT record on your root domain: v=spf1 include:_spf.google.com ~all (adjust include for your provider)"} />
              <AuthRow label="DKIM — DomainKeys Identified Mail" points={35} found={result.dkim.found}
                detail={result.dkim.selectors.length ? `Selectors found: ${result.dkim.selectors.join(", ")}` : ""}
                recommendation="Enable DKIM signing in your email provider's settings. They will give you a TXT record to add at [selector]._domainkey.yourdomain.com" />
              <AuthRow label="DMARC — Domain-based Message Authentication" points={30} found={result.dmarc.found}
                detail={result.dmarc.record ? `${result.dmarc.record}  |  Policy: p=${result.dmarc.policy}` : ""}
                recommendation="Add a TXT record at _dmarc.yourdomain.com: v=DMARC1; p=quarantine; rua=mailto:dmarc@yourdomain.com" />
              <AuthRow label="MX — Mail Exchange Records" points={10} found={result.mx.found}
                detail={result.mx.records.join("\n")}
                recommendation="Add MX records through your domain registrar pointing to your mail server" />
            </div>
          </Card>

          {(!result.spf.valid || !result.dmarc.found) && (
            <Card>
              <CardTitle icon="▲" danger>Quick-Copy DNS Records</CardTitle>
              <CardDesc>Copy these starter records and add them to your domain's DNS settings.</CardDesc>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {!result.spf.valid   && <CopyRow label="SPF TXT @ " value="v=spf1 include:_spf.google.com ~all" />}
                {!result.dmarc.found && <CopyRow label="DMARC TXT _dmarc" value={`v=DMARC1; p=none; rua=mailto:dmarc@${result.domain}`} />}
                {!result.dkim.found  && (
                  <div style={{ background: "rgba(229,53,53,0.05)", border: "1px solid rgba(229,53,53,0.15)", borderRadius: 3, padding: "10px 14px", fontSize: 11, color: "var(--text2)", fontFamily: "'DM Mono', monospace" }}>
                    ⚠ DKIM keys must be generated by your email provider. Enable DKIM in your provider's dashboard.
                  </div>
                )}
              </div>
            </Card>
          )}
        </>
      )}

      <Card>
        <CardTitle icon="◈">Protocol Reference</CardTitle>
        <CardDesc>Understanding what each authentication record does and why it matters.</CardDesc>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10 }}>
          {[
            { name: "SPF", pts: "25 pts", color: "red", desc: "Lists servers authorized to send for your domain. Without it, anyone can spoof your address." },
            { name: "DKIM", pts: "35 pts", color: "red", desc: "Cryptographic signature on each email. Proves the message was not tampered with in transit." },
            { name: "DMARC", pts: "30 pts", color: "red", desc: "Policy for what to do on SPF/DKIM failures. Enables reporting and protects your brand." },
            { name: "MX", pts: "10 pts", color: "amber", desc: "Routes inbound email to your mail servers. Required to receive replies to your invoices." },
          ].map(({ name, pts, color, desc }) => (
            <div key={name} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderLeft: `2px solid var(--${color})`, borderRadius: 3, padding: "14px 16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontFamily: "'Syne', sans-serif", fontSize: 13, fontWeight: 800 }}>{name}</span>
                <Tag color={color as "red" | "amber"}>{pts}</Tag>
              </div>
              <div style={{ fontSize: 11, color: "var(--text2)", lineHeight: 1.7 }}>{desc}</div>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
