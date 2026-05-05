import { useState } from "react";
import { Card, CardTitle, CardDesc, Btn } from "@/components/ui-kit";

interface VerifyResult {
  email: string;
  formatValid: boolean;
  mxValid: boolean;
  mxRecords?: string[];
  isDisposable: boolean;
  domainAge: string;
  score: number;
  verdict: "deliverable" | "risky" | "undeliverable";
  details: string[];
}

function VerdictBadge({ verdict }: { verdict: VerifyResult["verdict"] }) {
  const map = {
    deliverable: { color: "var(--accent)", bg: "rgba(0,229,160,0.1)", border: "rgba(0,229,160,0.2)", label: "✓ Deliverable" },
    risky: { color: "#f59e0b", bg: "rgba(245,158,11,0.1)", border: "rgba(245,158,11,0.2)", label: "⚠ Risky" },
    undeliverable: { color: "var(--warn)", bg: "rgba(255,107,53,0.1)", border: "rgba(255,107,53,0.2)", label: "✗ Undeliverable" },
  };
  const s = map[verdict];
  return (
    <span style={{ background: s.bg, color: s.color, border: `1px solid ${s.border}`, padding: "4px 12px", borderRadius: 20, fontSize: 12, fontFamily: "'Syne', sans-serif", fontWeight: 700 }}>
      {s.label}
    </span>
  );
}

function ScoreMeter({ score }: { score: number }) {
  const color = score >= 75 ? "var(--accent)" : score >= 40 ? "#f59e0b" : "var(--warn)";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 8 }}>
      <div style={{ flex: 1, height: 6, background: "var(--surface)", borderRadius: 3, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${score}%`, background: color, borderRadius: 3, transition: "width 0.6s ease" }} />
      </div>
      <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 800, color, fontSize: 18, minWidth: 40 }}>{score}</div>
    </div>
  );
}

export default function VerifierPanel() {
  const [email, setEmail] = useState("");
  const [bulk, setBulk] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [bulkResults, setBulkResults] = useState<VerifyResult[]>([]);
  const [mode, setMode] = useState<"single" | "bulk">("single");
  const [progress, setProgress] = useState(0);

  const verifySingle = async (emailToCheck: string): Promise<VerifyResult | null> => {
    const res = await fetch("/api/email/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: emailToCheck }),
    });
    const data = await res.json() as { ok: boolean; result?: VerifyResult };
    return data.ok && data.result ? data.result : null;
  };

  const handleSingle = async () => {
    if (!email.trim()) return;
    setLoading(true);
    setResult(null);
    try {
      const r = await verifySingle(email.trim());
      setResult(r);
    } catch {
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const handleBulk = async () => {
    const lines = bulk.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return;
    setLoading(true);
    setBulkResults([]);
    setProgress(0);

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
    const headers = "Email,Format,MX,Disposable,Age,Score,Verdict\n";
    const rows = bulkResults.map((r) =>
      `"${r.email}","${r.formatValid}","${r.mxValid}","${r.isDisposable}","${r.domainAge}","${r.score}","${r.verdict}"`
    ).join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `email-verification-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
  };

  return (
    <Card>
      <CardTitle icon="✅">Email Verifier</CardTitle>
      <CardDesc>Verify email addresses — format check, MX record lookup, disposable/temporary mail detection, and domain age analysis.</CardDesc>

      <div style={{ display: "flex", gap: 0, marginBottom: 20, background: "var(--surface)", borderRadius: 8, border: "1px solid var(--border-color)", overflow: "hidden" }}>
        {(["single", "bulk"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            style={{
              flex: 1, padding: "10px 0", border: "none", cursor: "pointer", fontSize: 12, fontFamily: "'Syne', sans-serif", fontWeight: 700, transition: "all 0.2s",
              background: mode === m ? "var(--accent)" : "transparent",
              color: mode === m ? "#000" : "var(--muted)",
            }}
          >
            {m === "single" ? "Single Email" : "Bulk List"}
          </button>
        ))}
      </div>

      {mode === "single" ? (
        <>
          <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSingle()}
              placeholder="user@example.com"
              style={{ flex: 1, minWidth: 200, background: "var(--surface)", border: "1px solid var(--border-color)", borderRadius: 7, padding: "10px 14px", color: "var(--text)", fontFamily: "'DM Mono', monospace", fontSize: 13, outline: "none" }}
              onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
              onBlur={(e) => (e.target.style.borderColor = "var(--border-color)")}
            />
            <Btn onClick={handleSingle} disabled={loading} variant="primary">
              {loading ? "⟳ Verifying..." : "🔍 Verify"}
            </Btn>
          </div>

          {result && (
            <div style={{ background: "var(--surface)", borderRadius: 10, border: "1px solid var(--border-color)", padding: 20 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 700 }}>{result.email}</div>
                <VerdictBadge verdict={result.verdict} />
              </div>
              <ScoreMeter score={result.score} />

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8, marginTop: 16 }}>
                <MiniStat label="Format" ok={result.formatValid} value={result.formatValid ? "Valid" : "Invalid"} />
                <MiniStat label="MX Records" ok={result.mxValid} value={result.mxValid ? result.mxRecords?.[0] ?? "Found" : "None found"} />
                <MiniStat label="Disposable" ok={!result.isDisposable} value={result.isDisposable ? "⚠ Temp mail" : "Clean"} invert />
                <MiniStat label="Domain Age" ok={result.domainAge !== "unknown"} value={result.domainAge} />
              </div>

              <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 4 }}>
                {result.details.map((d, i) => (
                  <div key={i} style={{ fontSize: 11, color: d.startsWith("✓") ? "var(--accent)" : d.startsWith("✗") ? "var(--warn)" : "#f59e0b", lineHeight: 1.5 }}>
                    {d}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <textarea
            value={bulk}
            onChange={(e) => setBulk(e.target.value)}
            placeholder={"Paste one email per line:\njane@example.com\nmike@company.com\n..."}
            style={{ width: "100%", background: "var(--surface)", border: "1px solid var(--border-color)", borderRadius: 7, padding: "10px 14px", color: "var(--text)", fontFamily: "'DM Mono', monospace", fontSize: 12, outline: "none", resize: "vertical", minHeight: 120, marginBottom: 12 }}
            onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
            onBlur={(e) => (e.target.style.borderColor = "var(--border-color)")}
          />
          <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap", alignItems: "center" }}>
            <Btn onClick={handleBulk} disabled={loading} variant="primary">
              {loading ? `⟳ Verifying... ${progress}%` : "🔍 Verify All"}
            </Btn>
            {bulkResults.length > 0 && (
              <Btn onClick={downloadBulk} variant="ghost">⬇ Download Report</Btn>
            )}
          </div>

          {loading && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ height: 4, background: "var(--surface)", borderRadius: 2, overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${progress}%`, background: "var(--accent)", borderRadius: 2, transition: "width 0.3s" }} />
              </div>
            </div>
          )}

          {bulkResults.length > 0 && (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginBottom: 16 }}>
                {[
                  { label: "DELIVERABLE", count: bulkResults.filter((r) => r.verdict === "deliverable").length, color: "var(--accent)" },
                  { label: "RISKY", count: bulkResults.filter((r) => r.verdict === "risky").length, color: "#f59e0b" },
                  { label: "INVALID", count: bulkResults.filter((r) => r.verdict === "undeliverable").length, color: "var(--warn)" },
                ].map(({ label, count, color }) => (
                  <div key={label} style={{ background: "var(--surface)", border: "1px solid var(--border-color)", borderRadius: 8, padding: 12, textAlign: "center" }}>
                    <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 22, fontWeight: 800, color }}>{count}</div>
                    <div style={{ fontSize: 10, color: "var(--muted)", letterSpacing: 0.5 }}>{label}</div>
                  </div>
                ))}
              </div>

              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
                  <thead>
                    <tr>
                      {["Email", "MX", "Temp Mail", "Score", "Verdict"].map((h) => (
                        <th key={h} style={{ textAlign: "left", padding: "8px 10px", borderBottom: "1px solid var(--border-color)", color: "var(--muted)", fontSize: 10, letterSpacing: 1, textTransform: "uppercase", fontWeight: 400 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {bulkResults.map((r, i) => (
                      <tr key={i}>
                        <td style={{ padding: "8px 10px", borderBottom: "1px solid rgba(30,30,46,0.5)", maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.email}</td>
                        <td style={{ padding: "8px 10px", borderBottom: "1px solid rgba(30,30,46,0.5)", color: r.mxValid ? "var(--accent)" : "var(--warn)" }}>{r.mxValid ? "✓" : "✗"}</td>
                        <td style={{ padding: "8px 10px", borderBottom: "1px solid rgba(30,30,46,0.5)", color: r.isDisposable ? "var(--warn)" : "var(--muted)" }}>{r.isDisposable ? "⚠ Yes" : "—"}</td>
                        <td style={{ padding: "8px 10px", borderBottom: "1px solid rgba(30,30,46,0.5)", color: r.score >= 75 ? "var(--accent)" : r.score >= 40 ? "#f59e0b" : "var(--warn)", fontFamily: "'Syne', sans-serif", fontWeight: 700 }}>{r.score}</td>
                        <td style={{ padding: "8px 10px", borderBottom: "1px solid rgba(30,30,46,0.5)" }}>
                          <VerdictBadge verdict={r.verdict} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </Card>
  );
}

function MiniStat({ label, value, ok, invert = false }: { label: string; value: string | undefined; ok: boolean; invert?: boolean }) {
  const isGood = invert ? !ok : ok;
  return (
    <div style={{ background: "var(--card)", border: "1px solid var(--border-color)", borderRadius: 6, padding: "8px 10px" }}>
      <div style={{ fontSize: 9, color: "var(--muted)", letterSpacing: 1, textTransform: "uppercase", marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 11, color: isGood ? "var(--accent)" : "var(--warn)", fontWeight: 500, wordBreak: "break-all" }}>{value ?? "—"}</div>
    </div>
  );
}
