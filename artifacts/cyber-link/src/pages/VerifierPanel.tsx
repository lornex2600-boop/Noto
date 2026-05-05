import { useState } from "react";
import { Card, CardTitle, CardDesc, Btn, Divider, Tag, StatBox, Label, ProgressBar } from "@/components/ui-kit";

interface VerifyResult {
  email: string; formatValid: boolean; mxValid: boolean; mxRecords?: string[];
  isDisposable: boolean; domainAge: string; score: number;
  verdict: "deliverable" | "risky" | "undeliverable"; details: string[];
}

function VerdictBadge({ verdict }: { verdict: VerifyResult["verdict"] }) {
  const map = {
    deliverable:   { color: "green" as const, label: "DELIVERABLE" },
    risky:         { color: "amber" as const, label: "RISKY" },
    undeliverable: { color: "red"   as const, label: "UNDELIVERABLE" },
  };
  return <Tag color={map[verdict].color}>{map[verdict].label}</Tag>;
}

function ScoreMeter({ score }: { score: number }) {
  const color = score >= 75 ? "green" : score >= 40 ? "amber" : "red";
  const colors = { green: "var(--green)", amber: "var(--amber)", red: "var(--red)" };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 10 }}>
      <div style={{ flex: 1 }}>
        <ProgressBar value={score} color={color} />
      </div>
      <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 800, color: colors[color], fontSize: 22, minWidth: 42, lineHeight: 1 }}>{score}</div>
    </div>
  );
}

async function verifySingle(email: string): Promise<VerifyResult | null> {
  try {
    const res = await fetch("/api/email/verify", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json() as { ok: boolean; result?: VerifyResult };
    return data.ok && data.result ? data.result : null;
  } catch { return null; }
}

export default function VerifierPanel() {
  const [email, setEmail] = useState("");
  const [bulk, setBulk] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [bulkResults, setBulkResults] = useState<VerifyResult[]>([]);
  const [mode, setMode] = useState<"single" | "bulk">("single");
  const [progress, setProgress] = useState(0);

  const handleSingle = async () => {
    if (!email.trim()) return;
    setLoading(true); setResult(null);
    const r = await verifySingle(email.trim());
    setResult(r); setLoading(false);
  };

  const handleBulk = async () => {
    const lines = bulk.split("\n").map(l => l.trim()).filter(Boolean);
    if (!lines.length) return;
    setLoading(true); setBulkResults([]); setProgress(0);
    const results: VerifyResult[] = [];
    for (let i = 0; i < lines.length; i++) {
      const r = await verifySingle(lines[i]);
      if (r) results.push(r);
      setProgress(Math.round(((i + 1) / lines.length) * 100));
      setBulkResults([...results]);
    }
    setLoading(false);
  };

  const downloadBulk = () => {
    const csv = "Email,Format,MX,Disposable,Score,Verdict\n" + bulkResults.map(r =>
      `"${r.email}","${r.formatValid}","${r.mxValid}","${r.isDisposable}","${r.score}","${r.verdict}"`).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `email-verify-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
  };

  return (
    <>
      <Card>
        <CardTitle icon="◈">Email Address Verifier</CardTitle>
        <CardDesc>Real-time verification: format validation, MX record lookup, disposable/temporary email detection, and domain age analysis.</CardDesc>

        {/* Mode toggle */}
        <div style={{ display: "flex", gap: 0, marginBottom: 20, border: "1px solid var(--border)", borderRadius: 3, overflow: "hidden", width: "fit-content" }}>
          {(["single", "bulk"] as const).map(m => (
            <button key={m} onClick={() => setMode(m)} style={{ padding: "9px 20px", border: "none", cursor: "pointer", fontFamily: "'DM Mono', monospace", fontSize: 10, fontWeight: 500, letterSpacing: 1.5, transition: "all 0.15s", background: mode === m ? "var(--red)" : "transparent", color: mode === m ? "#000" : "var(--text3)" }}>
              {m === "single" ? "SINGLE EMAIL" : "BULK LIST"}
            </button>
          ))}
        </div>

        {mode === "single" ? (
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <input value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === "Enter" && handleSingle()} placeholder="user@example.com" className="input-pro" style={{ flex: 1, minWidth: 200 }} />
            <Btn onClick={handleSingle} disabled={loading} variant="primary">
              {loading ? "⟳ VERIFYING..." : "▶ VERIFY"}
            </Btn>
          </div>
        ) : (
          <>
            <textarea value={bulk} onChange={e => setBulk(e.target.value)} placeholder={"Paste one email per line:\nuser@example.com\nclient@company.com"} className="input-pro" style={{ resize: "vertical", minHeight: 120, marginBottom: 12 }} />
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Btn onClick={handleBulk} disabled={loading} variant="primary">
                {loading ? `⟳ VERIFYING... ${progress}%` : "▶ VERIFY ALL"}
              </Btn>
              {bulkResults.length > 0 && <Btn onClick={downloadBulk} variant="ghost">⬇ Export CSV</Btn>}
            </div>
            {loading && <div style={{ marginTop: 12 }}><ProgressBar value={progress} color="red" /></div>}
          </>
        )}
      </Card>

      {/* Single result */}
      {result && mode === "single" && (
        <Card>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14, flexWrap: "wrap", gap: 8 }}>
            <div>
              <Label>Verification Result</Label>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 16, fontWeight: 500, marginTop: 5 }}>{result.email}</div>
            </div>
            <VerdictBadge verdict={result.verdict} />
          </div>

          <ScoreMeter score={result.score} />
          <div style={{ fontSize: 10, color: "var(--text3)", marginTop: 4, marginBottom: 16, fontFamily: "'DM Mono', monospace" }}>Deliverability score — higher is better</div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8, marginBottom: 16 }}>
            <StatBox label="Format"    value={result.formatValid ? "VALID"    : "INVALID"} accent={result.formatValid ? "green" : "red"} />
            <StatBox label="MX Record" value={result.mxValid     ? "FOUND"    : "MISSING"} accent={result.mxValid     ? "green" : "red"} sub={result.mxRecords?.[0]} />
            <StatBox label="Temp Mail" value={result.isDisposable? "DETECTED" : "CLEAN"  } accent={result.isDisposable? "red"   : "green"} />
            <StatBox label="Domain Age" value={result.domainAge} accent={result.domainAge !== "unknown" ? "green" : "amber"} />
          </div>

          <Divider label="Check Details" />
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {result.details.map((d, i) => {
              const isOk = d.startsWith("✓");
              const isWarn = d.startsWith("~");
              return (
                <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "9px 12px", background: "var(--surface)", borderRadius: 3, border: `1px solid ${isOk ? "rgba(34,197,94,0.1)" : isWarn ? "rgba(245,158,11,0.1)" : "rgba(229,53,53,0.1)"}` }}>
                  <span style={{ color: isOk ? "var(--green)" : isWarn ? "var(--amber)" : "var(--red)", fontSize: 10, marginTop: 1, flexShrink: 0 }}>●</span>
                  <span style={{ fontSize: 12, color: isOk ? "var(--text)" : isWarn ? "var(--amber)" : "var(--red)", fontFamily: "'DM Mono', monospace" }}>{d}</span>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Bulk results */}
      {bulkResults.length > 0 && mode === "bulk" && (
        <Card>
          <CardTitle icon="◉">Bulk Verification Results</CardTitle>
          <CardDesc>{bulkResults.length} addresses scanned. Export the CSV to filter your list.</CardDesc>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10, marginBottom: 20 }}>
            <StatBox label="Deliverable" value={bulkResults.filter(r => r.verdict === "deliverable").length} accent="green" />
            <StatBox label="Risky"       value={bulkResults.filter(r => r.verdict === "risky").length}       accent="amber" />
            <StatBox label="Invalid"     value={bulkResults.filter(r => r.verdict === "undeliverable").length} accent="red" />
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  {["#", "EMAIL", "MX", "TEMP MAIL", "SCORE", "VERDICT"].map(h => (
                    <th key={h} style={{ textAlign: "left", padding: "8px 12px", fontSize: 9, letterSpacing: 1.5, color: "var(--text3)", fontFamily: "'DM Mono', monospace", fontWeight: 500 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bulkResults.map((r, i) => (
                  <tr key={i} style={{ borderBottom: "1px solid var(--border)" }}>
                    <td style={{ padding: "9px 12px", color: "var(--text3)", fontFamily: "'DM Mono', monospace" }}>{String(i + 1).padStart(2, "0")}</td>
                    <td style={{ padding: "9px 12px", fontFamily: "'DM Mono', monospace", maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.email}</td>
                    <td style={{ padding: "9px 12px" }}><Tag color={r.mxValid ? "green" : "red"}>{r.mxValid ? "PASS" : "FAIL"}</Tag></td>
                    <td style={{ padding: "9px 12px" }}>{r.isDisposable ? <Tag color="red">TEMP</Tag> : <span style={{ color: "var(--text3)", fontSize: 10 }}>—</span>}</td>
                    <td style={{ padding: "9px 12px", fontFamily: "'Syne', sans-serif", fontWeight: 800, color: r.score >= 75 ? "var(--green)" : r.score >= 40 ? "var(--amber)" : "var(--red)" }}>{r.score}</td>
                    <td style={{ padding: "9px 12px" }}><VerdictBadge verdict={r.verdict} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Reference */}
      <Card>
        <CardTitle icon="▲">Verification Signals Explained</CardTitle>
        <CardDesc>How each check contributes to the deliverability score.</CardDesc>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10 }}>
          {[
            { label: "Format Check",    pts: "+25 pts", desc: "RFC 5322 regex validation. Basic sanity check on the email string." },
            { label: "MX Record Lookup", pts: "+35 pts", desc: "Live DNS query for mail exchange records. Confirms the domain can receive email." },
            { label: "Temp Mail Detect", pts: "+25 pts", desc: "Checks against 100+ known disposable and throwaway email domains." },
            { label: "Domain Age",       pts: "+15 pts", desc: "Checks for published DNS records that indicate an established, legitimate domain." },
          ].map(({ label, pts, desc }) => (
            <div key={label} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 3, padding: "14px 16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, alignItems: "center" }}>
                <span style={{ fontFamily: "'Syne', sans-serif", fontSize: 12, fontWeight: 700 }}>{label}</span>
                <Tag color="dim">{pts}</Tag>
              </div>
              <div style={{ fontSize: 11, color: "var(--text2)", lineHeight: 1.7 }}>{desc}</div>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
