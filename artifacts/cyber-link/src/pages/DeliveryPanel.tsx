import { useState } from "react";
import { Card, CardTitle, CardDesc, Btn, Divider, Tag, StatBox, Label, ProgressBar } from "@/components/ui-kit";
import type { LogLine } from "./BulkInvoiceSender";

interface DeliveryStats { total: number; sent: number; failed: number; bounced: number; opened: number; }

interface SpamCheck { label: string; pass: boolean; tip: string; weight: string; }

function analyzeSpam(subject: string, body: string): { score: number; checks: SpamCheck[] } {
  const spamWords = ["free","win","winner","guaranteed","click here","urgent","act now","limited time","100%","no risk","make money","cash","prize","congratulations","subscribe now"];
  const text = (subject + " " + body).toLowerCase();
  const checks: SpamCheck[] = [
    { label: "No spam trigger words",       weight: "HIGH",   pass: !spamWords.some(w => text.includes(w)), tip: `Avoid: ${spamWords.filter(w => text.includes(w)).join(", ") || "none"}` },
    { label: "Subject not ALL CAPS",        weight: "HIGH",   pass: !(subject.replace(/[^a-zA-Z]/g,"") === subject.replace(/[^a-zA-Z]/g,"").toUpperCase() && subject.replace(/[^a-zA-Z]/g,"").length > 3), tip: "All-caps subjects are a strong spam signal" },
    { label: "Subject under 70 characters", weight: "MEDIUM", pass: subject.length <= 70, tip: `Current: ${subject.length} chars — keep under 70` },
    { label: "No excessive punctuation",    weight: "MEDIUM", pass: !/[!?]{2,}/.test(subject + body), tip: "Multiple !!! or ??? triggers spam filters" },
    { label: "No $ signs in subject line",  weight: "MEDIUM", pass: !subject.includes("$"), tip: "Dollar signs in subjects are common spam markers" },
    { label: "Has personalization",         weight: "LOW",    pass: body.includes("{name}") || body.includes("Hi ") || body.includes("Hello "), tip: "Personalized emails land in inbox more often" },
    { label: "Substantial message body",    weight: "LOW",    pass: body.split(" ").length >= 15, tip: "Very short emails are often flagged as phishing" },
  ];
  const score = Math.round((checks.filter(c => c.pass).length / checks.length) * 100);
  return { score, checks };
}

type SubTab = "live" | "spam" | "stats";

interface Props {
  logs: LogLine[]; stats: DeliveryStats; subject: string; body: string;
  progress: number; progressDesc: string; isSending: boolean;
  logRef: React.RefObject<HTMLDivElement | null>; onDownload: () => void;
}

export default function DeliveryPanel({ logs, stats, subject, body, progress, progressDesc, isSending, logRef, onDownload }: Props) {
  const [sub, setSub] = useState<SubTab>("live");
  const spam = analyzeSpam(subject, body);
  const spamColor = spam.score >= 80 ? "var(--green)" : spam.score >= 55 ? "var(--amber)" : "var(--red)";
  const spamLabel = spam.score >= 80 ? "LIKELY INBOX" : spam.score >= 55 ? "MAY VARY" : "LIKELY SPAM";

  return (
    <Card>
      <CardTitle icon="◈">Live Delivery & Inbox Report</CardTitle>
      <CardDesc>Real-time send log, spam score analysis, and delivery statistics for your campaign.</CardDesc>

      {/* Sub-tab nav */}
      <div style={{ display: "flex", gap: 0, marginBottom: 20, borderBottom: "1px solid var(--border)" }}>
        {([["live", "LIVE LOG"], ["spam", "SPAM CHECK"], ["stats", "STATISTICS"]] as [SubTab, string][]).map(([t, label]) => (
          <button key={t} onClick={() => setSub(t)} style={{ padding: "10px 16px", border: "none", background: "transparent", cursor: "pointer", fontFamily: "'DM Mono', monospace", fontSize: 10, letterSpacing: 1.5, color: sub === t ? "var(--white)" : "var(--text3)", borderBottom: sub === t ? "2px solid var(--red)" : "2px solid transparent", marginBottom: -1, transition: "all 0.15s" }}>
            {label}
          </button>
        ))}
      </div>

      {/* ── LIVE LOG ── */}
      {sub === "live" && (
        <>
          {logs.length > 0 || isSending ? (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span style={{ fontSize: 11, color: "var(--text2)", fontFamily: "'DM Mono', monospace" }}>{progressDesc}</span>
                <span style={{ fontSize: 11, fontFamily: "'Syne', sans-serif", fontWeight: 700, color: "var(--red)" }}>{progress}%</span>
              </div>
              <ProgressBar value={progress} color="red" />

              <div ref={logRef} style={{ background: "#000", border: "1px solid var(--border)", borderRadius: 3, padding: "14px 16px", fontSize: 11, maxHeight: 300, overflowY: "auto", color: "var(--text2)", fontFamily: "'DM Mono', monospace", marginTop: 14, lineHeight: 1.8 }}>
                {logs.map((log, i) => (
                  <div key={i} className="animate-slide-in" style={{ display: "flex", gap: 12, color: log.type === "success" ? "var(--green)" : log.type === "error" ? "var(--red)" : log.type === "warn" ? "var(--amber)" : "var(--blue)" }}>
                    <span style={{ color: "var(--text3)", flexShrink: 0 }}>{log.ts}</span>
                    <span>{log.type === "success" ? "▶" : log.type === "error" ? "✗" : "ℹ"}</span>
                    <span style={{ color: "var(--text2)" }}>{log.text}</span>
                  </div>
                ))}
                {isSending && <div className="animate-pulse-red" style={{ color: "var(--red)", marginTop: 4 }}>● transmitting...</div>}
              </div>

              {!isSending && logs.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  <Btn onClick={onDownload} variant="ghost">⬇ Download Report CSV</Btn>
                </div>
              )}
            </>
          ) : (
            <div style={{ textAlign: "center", padding: "48px 20px", color: "var(--text3)" }}>
              <div style={{ fontSize: 32, marginBottom: 12, opacity: 0.3 }}>◎</div>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, letterSpacing: 1 }}>NO TRANSMISSIONS YET</div>
              <div style={{ fontSize: 11, color: "var(--text3)", marginTop: 6 }}>Upload a CSV and click Send All Invoices to see live logs</div>
            </div>
          )}
        </>
      )}

      {/* ── SPAM CHECK ── */}
      {sub === "spam" && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 20 }}>
            <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 3, padding: "20px 20px" }}>
              <Label>Content Spam Score</Label>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 56, fontWeight: 800, color: spamColor, lineHeight: 1, marginTop: 8 }}>{spam.score}</div>
              <div style={{ fontSize: 10, color: "var(--text3)", marginTop: 4 }}>/ 100 — higher is better</div>
              <div style={{ marginTop: 12, height: 3, background: "var(--border)" }}>
                <div style={{ height: "100%", width: `${spam.score}%`, background: spamColor, transition: "width 0.8s ease" }} />
              </div>
            </div>
            <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 3, padding: "20px 20px" }}>
              <Label>Inbox Placement</Label>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 18, fontWeight: 800, color: spamColor, marginTop: 8, letterSpacing: "-0.5px" }}>{spamLabel}</div>
              <div style={{ marginTop: 16, display: "flex", height: 20, borderRadius: 2, overflow: "hidden", gap: 2 }}>
                {[{ label: "SPAM", w: 33, color: "var(--red)" }, { label: "PROMO", w: 33, color: "var(--amber)" }, { label: "INBOX", w: 34, color: "var(--green)" }].map(s => (
                  <div key={s.label} style={{ width: `${s.w}%`, background: s.color, opacity: 0.18, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <span style={{ fontSize: 7, fontFamily: "'DM Mono', monospace", letterSpacing: 1, color: s.color, opacity: 6, fontWeight: 700 }}>{s.label}</span>
                  </div>
                ))}
              </div>
              <div style={{ position: "relative", height: 8, marginTop: -4 }}>
                <div style={{ position: "absolute", left: `${Math.min(96, Math.max(2, spam.score))}%`, transform: "translateX(-50%)", width: 2, height: "100%", background: spamColor, borderRadius: 1, transition: "left 0.8s ease" }} />
              </div>
              <div style={{ fontSize: 10, color: "var(--text3)", marginTop: 8, fontFamily: "'DM Mono', monospace" }}>Predicted placement based on content</div>
            </div>
          </div>

          <Divider label="Content Checks" />
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {spam.checks.map((c, i) => (
              <div key={i} style={{ display: "flex", gap: 12, padding: "11px 14px", background: "var(--surface)", borderRadius: 3, border: `1px solid ${c.pass ? "rgba(34,197,94,0.08)" : "rgba(229,53,53,0.12)"}`, alignItems: "flex-start" }}>
                <div style={{ width: 16, height: 16, borderRadius: "50%", background: c.pass ? "rgba(34,197,94,0.15)" : "rgba(229,53,53,0.15)", color: c.pass ? "var(--green)" : "var(--red)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 8, flexShrink: 0, marginTop: 1 }}>●</div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: c.pass ? 0 : 4 }}>
                    <span style={{ fontSize: 12, color: c.pass ? "var(--text)" : "var(--text2)" }}>{c.label}</span>
                    <Tag color={c.weight === "HIGH" ? "red" : c.weight === "MEDIUM" ? "amber" : "dim"}>{c.weight}</Tag>
                  </div>
                  {!c.pass && <div style={{ fontSize: 11, color: "var(--text3)", fontFamily: "'DM Mono', monospace", lineHeight: 1.5 }}>{c.tip}</div>}
                </div>
                <Tag color={c.pass ? "green" : "red"}>{c.pass ? "PASS" : "FAIL"}</Tag>
              </div>
            ))}
          </div>
        </>
      )}

      {/* ── STATS ── */}
      {sub === "stats" && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 10 }}>
            <StatBox label="Total Queued"   value={stats.total}  />
            <StatBox label="Sent"           value={stats.sent}   accent="green" />
            <StatBox label="Failed"         value={stats.failed} accent="red" />
            <StatBox label="Delivery Rate"  value={stats.total > 0 ? `${Math.round((stats.sent / stats.total) * 100)}%` : "—"} accent="blue" />
          </div>

          {stats.total > 0 && (
            <>
              <Divider label="Delivery Breakdown" />
              <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 3, padding: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "var(--text3)", marginBottom: 6, fontFamily: "'DM Mono', monospace" }}>
                  <span>SENT</span><span>{stats.sent} / {stats.total}</span>
                </div>
                <ProgressBar value={(stats.sent / stats.total) * 100} color="green" />
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "var(--text3)", marginBottom: 6, marginTop: 12, fontFamily: "'DM Mono', monospace" }}>
                  <span>FAILED</span><span>{stats.failed} / {stats.total}</span>
                </div>
                <ProgressBar value={(stats.failed / stats.total) * 100} color="red" />
              </div>
            </>
          )}

          {stats.total === 0 && (
            <div style={{ textAlign: "center", padding: "40px 20px", color: "var(--text3)" }}>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, letterSpacing: 1 }}>NO DATA YET</div>
              <div style={{ fontSize: 11, marginTop: 6 }}>Run a bulk send to see statistics here</div>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
