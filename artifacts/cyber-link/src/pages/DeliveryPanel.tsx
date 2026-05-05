import { useState } from "react";
import { Card, CardTitle, CardDesc } from "@/components/ui-kit";

interface LogLine {
  text: string;
  type: "info" | "success" | "error" | "warn";
  ts: string;
}

interface DeliveryStats {
  total: number;
  sent: number;
  failed: number;
  bounced: number;
  opened: number;
}

interface SpamCheck {
  label: string;
  pass: boolean;
  tip: string;
}

function analyzeSpam(subject: string, body: string): { score: number; checks: SpamCheck[] } {
  const spamWords = ["free","win","winner","guaranteed","click here","urgent","act now","limited time","100%","no risk","make money","cash","prize","congratulations","subscribe now","unsubscribe"];
  const allCaps = (s: string) => s === s.toUpperCase() && s.length > 3;
  const text = (subject + " " + body).toLowerCase();

  const checks: SpamCheck[] = [
    {
      label: "No spam trigger words",
      pass: !spamWords.some((w) => text.includes(w)),
      tip: `Avoid: ${spamWords.filter((w) => text.includes(w)).join(", ") || "none found"}`,
    },
    {
      label: "Subject not ALL CAPS",
      pass: !allCaps(subject.replace(/[^a-zA-Z]/g, "")),
      tip: "All-caps subjects are a strong spam signal",
    },
    {
      label: "Subject length OK (<70 chars)",
      pass: subject.length <= 70,
      tip: `Current: ${subject.length} chars — keep under 70`,
    },
    {
      label: "No excessive punctuation (!!!)",
      pass: !/[!?]{2,}/.test(subject + body),
      tip: "Multiple ! or ? in a row triggers spam filters",
    },
    {
      label: "No $ signs in subject",
      pass: !subject.includes("$"),
      tip: "Dollar signs in subjects are common spam markers",
    },
    {
      label: "Has personalization ({name})",
      pass: body.includes("{name}") || body.includes("Hi ") || body.includes("Hello "),
      tip: "Personalized emails have higher inbox placement",
    },
    {
      label: "Message body is substantial",
      pass: body.split(" ").length >= 15,
      tip: "Very short emails are often flagged as phishing",
    },
  ];

  const passed = checks.filter((c) => c.pass).length;
  const score = Math.round((passed / checks.length) * 100);
  return { score, checks };
}

function InboxMeter({ score }: { score: number }) {
  const label = score >= 80 ? "Likely Inbox" : score >= 55 ? "May Vary" : "Likely Spam";
  const color = score >= 80 ? "var(--accent)" : score >= 55 ? "#f59e0b" : "var(--warn)";
  const segments = [
    { label: "SPAM", color: "var(--warn)", width: 33 },
    { label: "PROMO", color: "#f59e0b", width: 33 },
    { label: "INBOX", color: "var(--accent)", width: 34 },
  ];
  const arrowPos = Math.min(98, Math.max(2, score));

  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ position: "relative", height: 24, borderRadius: 12, overflow: "hidden", display: "flex" }}>
        {segments.map((s) => (
          <div key={s.label} style={{ width: `${s.width}%`, background: s.color, opacity: 0.25, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span style={{ fontSize: 8, letterSpacing: 1, color: s.color, opacity: 3, fontWeight: 700 }}>{s.label}</span>
          </div>
        ))}
        <div style={{ position: "absolute", left: `${arrowPos}%`, top: 0, bottom: 0, width: 3, background: color, borderRadius: 2, transform: "translateX(-50%)", transition: "left 0.8s ease" }} />
      </div>
      <div style={{ textAlign: "center", marginTop: 6, fontFamily: "'Syne', sans-serif", fontSize: 13, fontWeight: 700, color }}>{label}</div>
    </div>
  );
}

interface Props {
  logs: LogLine[];
  stats: DeliveryStats;
  subject: string;
  body: string;
  progress: number;
  progressDesc: string;
  isSending: boolean;
  logRef: React.RefObject<HTMLDivElement | null>;
  onDownload: () => void;
}

export default function DeliveryPanel({ logs, stats, subject, body, progress, progressDesc, isSending, logRef, onDownload }: Props) {
  const spam = analyzeSpam(subject, body);
  const [tab, setTab] = useState<"live" | "spam" | "stats">("live");

  return (
    <Card>
      <CardTitle icon="📊">Live Delivery & Inbox Report</CardTitle>
      <CardDesc>Real-time send log, spam score analysis, and inbox placement prediction for your campaign.</CardDesc>

      <div style={{ display: "flex", gap: 0, marginBottom: 20, background: "var(--surface)", borderRadius: 8, border: "1px solid var(--border-color)", overflow: "hidden" }}>
        {([["live", "📤 Live Log"], ["spam", "🧪 Spam Check"], ["stats", "📈 Stats"]] as const).map(([t, label]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{ flex: 1, padding: "10px 0", border: "none", cursor: "pointer", fontSize: 12, fontFamily: "'Syne', sans-serif", fontWeight: 700, transition: "all 0.2s", background: tab === t ? "var(--accent)" : "transparent", color: tab === t ? "#000" : "var(--muted)" }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "live" && (
        <>
          {isSending || logs.length > 0 ? (
            <>
              <div style={{ marginBottom: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--muted)", marginBottom: 6 }}>
                  <span>{progressDesc}</span>
                  <span>{progress}%</span>
                </div>
                <div style={{ height: 6, background: "var(--surface)", borderRadius: 3, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${progress}%`, background: "linear-gradient(90deg, var(--accent), var(--accent2))", borderRadius: 3, transition: "width 0.4s ease" }} />
                </div>
              </div>

              <div
                ref={logRef}
                style={{ background: "var(--surface)", border: "1px solid var(--border-color)", borderRadius: 8, padding: 14, fontSize: 11, maxHeight: 280, overflowY: "auto", color: "var(--muted)", fontFamily: "'DM Mono', monospace" }}
              >
                {logs.map((log, i) => (
                  <div key={i} className="animate-slide-in" style={{ marginBottom: 3, lineHeight: 1.5, color: log.type === "success" ? "var(--accent)" : log.type === "error" ? "var(--warn)" : log.type === "warn" ? "#f59e0b" : "var(--accent2)" }}>
                    <span style={{ color: "var(--muted)", marginRight: 8 }}>{log.ts}</span>{log.text}
                  </div>
                ))}
                {isSending && (
                  <div style={{ color: "var(--accent2)", animation: "pulse 1s infinite" }}>⟳ sending...</div>
                )}
              </div>

              {!isSending && logs.length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <button
                    onClick={onDownload}
                    style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "11px 22px", borderRadius: 8, fontFamily: "'Syne', sans-serif", fontSize: 13, fontWeight: 700, cursor: "pointer", background: "transparent", color: "var(--muted)", border: "1px solid var(--border-color)", transition: "all 0.2s" }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.color = "var(--text)"; (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--muted)"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.color = "var(--muted)"; (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border-color)"; }}
                  >
                    ⬇ Download Report CSV
                  </button>
                </div>
              )}
            </>
          ) : (
            <div style={{ textAlign: "center", padding: "40px 20px", color: "var(--muted)", fontSize: 12 }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>📭</div>
              No sends yet. Upload a CSV and click Send All Invoices to see live logs here.
            </div>
          )}
        </>
      )}

      {tab === "spam" && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
            <div style={{ background: "var(--surface)", border: "1px solid var(--border-color)", borderRadius: 8, padding: 16 }}>
              <div style={{ fontSize: 10, letterSpacing: 2, color: "var(--muted)", textTransform: "uppercase", marginBottom: 6 }}>Spam Score</div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 40, fontWeight: 800, color: spam.score >= 80 ? "var(--accent)" : spam.score >= 55 ? "#f59e0b" : "var(--warn)", lineHeight: 1 }}>
                {spam.score}
              </div>
              <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 4 }}>/ 100 — higher is better</div>
            </div>
            <div style={{ background: "var(--surface)", border: "1px solid var(--border-color)", borderRadius: 8, padding: 16 }}>
              <div style={{ fontSize: 10, letterSpacing: 2, color: "var(--muted)", textTransform: "uppercase", marginBottom: 6 }}>Inbox Placement</div>
              <InboxMeter score={spam.score} />
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {spam.checks.map((c, i) => (
              <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "10px 12px", background: "var(--surface)", borderRadius: 8, border: `1px solid ${c.pass ? "rgba(0,229,160,0.1)" : "rgba(255,107,53,0.1)"}` }}>
                <div style={{ width: 20, height: 20, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, flexShrink: 0, background: c.pass ? "rgba(0,229,160,0.12)" : "rgba(255,107,53,0.12)", color: c.pass ? "var(--accent)" : "var(--warn)" }}>
                  {c.pass ? "✓" : "✗"}
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: c.pass ? "var(--text)" : "var(--warn)", marginBottom: 2 }}>{c.label}</div>
                  {!c.pass && <div style={{ fontSize: 11, color: "var(--muted)", lineHeight: 1.4 }}>{c.tip}</div>}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === "stats" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 12 }}>
          {[
            { label: "Total Queued", value: stats.total, color: "var(--text)" },
            { label: "Sent", value: stats.sent, color: "var(--accent)" },
            { label: "Failed", value: stats.failed, color: "var(--warn)" },
            { label: "Delivery Rate", value: stats.total > 0 ? `${Math.round((stats.sent / stats.total) * 100)}%` : "—", color: "var(--accent2)" },
          ].map(({ label, value, color }) => (
            <div key={label} style={{ background: "var(--surface)", border: "1px solid var(--border-color)", borderRadius: 8, padding: 16, textAlign: "center" }}>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 28, fontWeight: 800, color, lineHeight: 1 }}>{value}</div>
              <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 6, letterSpacing: 0.5 }}>{label}</div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
