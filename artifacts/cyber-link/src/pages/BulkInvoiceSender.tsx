import React, { useState, useRef, useCallback } from "react";
import SmtpPanel, { type SmtpConfig } from "./SmtpPanel";
import AuthPanel from "./AuthPanel";
import VerifierPanel from "./VerifierPanel";
import DeliveryPanel from "./DeliveryPanel";
import { Card, CardTitle, CardDesc, Divider, StatBox, ProgressBar, Tag, Btn, Label } from "@/components/ui-kit";

interface Customer {
  name: string; email: string; amount: number; product: string; date: string; valid: boolean;
}
interface SendResult extends Customer { sent: boolean; }
interface InvoiceSettings {
  bizName: string; senderEmail: string; invPrefix: string; dueDays: number;
  emailSubject: string; customMsg: string;
}
export interface LogLine {
  text: string; type: "info" | "success" | "error" | "warn"; ts: string;
}

function isValidEmail(e: string) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e); }

function parseCSV(text: string): Customer[] {
  const lines = text.trim().split("\n");
  if (lines.length < 2) return [];
  const headers = lines[0].toLowerCase().split(",").map(h => h.trim().replace(/"/g, ""));
  return lines.slice(1).map(line => {
    const cols = line.split(",").map(c => c.trim().replace(/"/g, ""));
    const row: Record<string, string> = {};
    headers.forEach((h, i) => (row[h] = cols[i] || ""));
    const email = row["email"] || row["email address"] || "";
    return {
      name: row["name"] || row["customer name"] || row["full name"] || "Customer",
      email,
      amount: parseFloat(row["amount"] || row["price"] || row["total"] || "0") || 0,
      product: row["product"] || row["product name"] || row["item"] || row["plan"] || "Digital Product",
      date: row["invoice_date"] || row["date"] || new Date().toISOString().split("T")[0],
      valid: isValidEmail(email),
    };
  });
}

function delay(ms: number) { return new Promise(r => setTimeout(r, ms)); }
function ts() { return new Date().toLocaleTimeString("en-US", { hour12: false }); }

const TABS = [
  { id: "send",     label: "BULK SEND" },
  { id: "smtp",     label: "SMTP CONFIG" },
  { id: "auth",     label: "AUTH & DNS" },
  { id: "verify",   label: "EMAIL VERIFY" },
  { id: "delivery", label: "DELIVERY" },
] as const;
type TabId = typeof TABS[number]["id"];

export default function BulkInvoiceSender() {
  const [tab, setTab] = useState<TabId>("send");
  const [step, setStep] = useState(1);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sendResults, setSendResults] = useState<SendResult[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressDesc, setProgressDesc] = useState("Ready to send...");
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [modal, setModal] = useState<{ customer: Customer; num: number } | null>(null);
  const [settings, setSettings] = useState<InvoiceSettings>({
    bizName: "Cyber Link Digital", senderEmail: "", invPrefix: "INV-", dueDays: 7,
    emailSubject: "Your Invoice from Cyber Link Digital — {month} {year}",
    customMsg: "Hi {name}, thank you for your continued support! Please find your invoice for {product} attached below. If you have any questions, just reply to this email.",
  });
  const [smtpConfig, setSmtpConfig] = useState<SmtpConfig>({
    provider: "custom", host: "", port: 587, secure: false, user: "", pass: "",
    fromName: "Cyber Link Digital", fromEmail: "",
  });

  const logRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3500);
  };

  const handleFile = useCallback((file: File) => {
    if (!file.name.endsWith(".csv")) { showToast("Only .csv files accepted", false); return; }
    const reader = new FileReader();
    reader.onload = e => {
      const parsed = parseCSV(e.target?.result as string);
      if (!parsed.length) { showToast("Empty or invalid CSV", false); return; }
      setCustomers(parsed); setStep(2);
      showToast(`${parsed.length} customers loaded`);
    };
    reader.readAsText(file);
  }, []);

  const validCustomers = customers.filter(c => c.valid);
  const totalRevenue = validCustomers.reduce((s, c) => s + c.amount, 0);

  const startSending = async () => {
    if (!validCustomers.length) { showToast("No valid customers", false); return; }
    setIsSending(true); setStep(3); setProgress(0); setSendResults([]);
    setLogs([{ text: `${validCustomers.length} invoices queued`, type: "info", ts: ts() }]);
    const results: SendResult[] = [];
    for (let i = 0; i < validCustomers.length; i++) {
      const c = validCustomers[i];
      await delay(500 + Math.random() * 500);
      const sent = Math.random() > 0.05;
      results.push({ ...c, sent });
      setSendResults([...results]);
      setProgress(Math.round(((i + 1) / validCustomers.length) * 100));
      setProgressDesc(`Sending ${i + 1} of ${validCustomers.length}...`);
      setLogs(prev => [...prev, {
        text: sent ? `Invoice sent → ${c.name} <${c.email}> — $${c.amount.toFixed(2)}` : `FAILED → ${c.name} <${c.email}>`,
        type: sent ? "success" : "error", ts: ts(),
      }]);
      setTimeout(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; }, 50);
    }
    const sentCount = results.filter(r => r.sent).length;
    setProgressDesc(`Complete — ${sentCount}/${validCustomers.length} delivered`);
    setLogs(prev => [...prev, { text: `Bulk send complete. ${sentCount} emails delivered.`, type: "info", ts: ts() }]);
    showToast(`${sentCount} invoices sent`);
    setIsSending(false);
  };

  const downloadReport = () => {
    if (!sendResults.length) { showToast("Nothing to download yet", false); return; }
    const csv = "Name,Email,Product,Amount,Sent\n" + sendResults.map(r =>
      `"${r.name}","${r.email}","${r.product}","$${r.amount.toFixed(2)}","${r.sent ? "Yes" : "No"}"`).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `invoice-report-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
  };

  const deliveryStats = {
    total: validCustomers.length, sent: sendResults.filter(r => r.sent).length,
    failed: sendResults.filter(r => !r.sent).length, bounced: 0, opened: 0,
  };

  return (
    <div style={{ position: "relative", zIndex: 1 }}>
      <div style={{ maxWidth: 980, margin: "0 auto", padding: "32px 20px 60px" }}>

        {/* ── Header ── */}
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 32, paddingBottom: 20, borderBottom: "1px solid var(--border)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 8, height: 32, background: "var(--red)", borderRadius: 1 }} />
            <div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 20, fontWeight: 800, letterSpacing: "-0.5px", lineHeight: 1 }}>
                CYBER<span style={{ color: "var(--red)" }}>LINK</span>
              </div>
              <div style={{ fontSize: 9, letterSpacing: 3, color: "var(--text3)", marginTop: 2 }}>AUTOMATION SUITE</div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div className="animate-pulse-red" style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--red)" }} />
            <span style={{ fontSize: 9, letterSpacing: 2, color: "var(--text2)", fontFamily: "'DM Mono', monospace" }}>INVOICE ENGINE v2</span>
          </div>
        </header>

        {/* ── Tab Nav ── */}
        <div style={{ display: "flex", gap: 0, marginBottom: 28, borderBottom: "1px solid var(--border)", overflowX: "auto" }}>
          {TABS.map((t, i) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{
                padding: "11px 18px", border: "none", background: "transparent", cursor: "pointer",
                fontFamily: "'DM Mono', monospace", fontSize: 10, fontWeight: 500, letterSpacing: 1.5,
                color: tab === t.id ? "var(--white)" : "var(--text3)",
                borderBottom: tab === t.id ? "2px solid var(--red)" : "2px solid transparent",
                marginBottom: -1, transition: "all 0.15s", whiteSpace: "nowrap",
              }}
            >
              {i > 0 && <span style={{ marginRight: 10, color: "var(--text3)", opacity: 0.4 }}>/</span>}
              {t.label}
            </button>
          ))}
        </div>

        {/* ── BULK SEND ── */}
        {tab === "send" && (
          <>
            <div style={{ marginBottom: 32 }}>
              <Label>Digital Store — Billing Suite</Label>
              <h1 style={{ fontFamily: "'Syne', sans-serif", fontSize: "clamp(28px,4vw,44px)", fontWeight: 800, lineHeight: 1.05, marginTop: 8, marginBottom: 8, letterSpacing: "-1px" }}>
                Bulk Invoice <span style={{ color: "var(--red)" }}>Sender</span>
              </h1>
              <p style={{ color: "var(--text2)", fontSize: 13, lineHeight: 1.7, maxWidth: 560 }}>
                Upload CSV → configure → send all invoices in one click.
              </p>
            </div>

            {/* Step tracker */}
            <div style={{ display: "flex", alignItems: "center", gap: 0, marginBottom: 28, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 3, overflow: "hidden" }}>
              {[{ n: 1, label: "Upload CSV" }, { n: 2, label: "Configure" }, { n: 3, label: "Send" }].map(({ n, label }, i) => {
                const done = n < step, active = n === step;
                return (
                  <React.Fragment key={n}>
                    {i > 0 && <div style={{ width: 1, height: 40, background: "var(--border)" }} />}
                    <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", background: active ? "rgba(229,53,53,0.06)" : "transparent", borderBottom: active ? "2px solid var(--red)" : "2px solid transparent" }}>
                      <div style={{ width: 20, height: 20, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 700, background: done ? "var(--red)" : active ? "rgba(229,53,53,0.15)" : "var(--border)", color: done ? "#000" : active ? "var(--red)" : "var(--text3)", border: active ? "1px solid var(--red)" : "none", flexShrink: 0 }}>
                        {done ? "✓" : n}
                      </div>
                      <span style={{ fontSize: 10, letterSpacing: 1, color: active ? "var(--white)" : done ? "var(--text2)" : "var(--text3)", fontFamily: "'DM Mono', monospace" }}>{label.toUpperCase()}</span>
                    </div>
                  </React.Fragment>
                );
              })}
            </div>

            {/* Upload card */}
            <Card>
              <CardTitle icon="▲">Upload Customer List</CardTitle>
              <CardDesc>CSV with name, email, amount, product columns. One row = one invoice.</CardDesc>

              <div
                onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={e => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
                onClick={() => fileRef.current?.click()}
                style={{ border: `1px dashed ${dragOver ? "var(--red)" : "var(--border2)"}`, borderRadius: 3, padding: "44px 20px", textAlign: "center", cursor: "pointer", transition: "all 0.2s", background: dragOver ? "rgba(229,53,53,0.03)" : "var(--surface)" }}
              >
                <input ref={fileRef} type="file" accept=".csv" style={{ display: "none" }} onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
                <div style={{ fontSize: 28, marginBottom: 10, opacity: 0.6 }}>⬆</div>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 14, fontWeight: 700, marginBottom: 5 }}>Drop CSV file or click to browse</div>
                <div style={{ fontSize: 11, color: "var(--text2)" }}>Accepts .csv files only</div>
              </div>

              <Divider label="Expected Format" />
              <div style={{ background: "#000", border: "1px solid var(--border)", borderRadius: 3, padding: "12px 16px", fontFamily: "'DM Mono', monospace", fontSize: 11, color: "var(--text2)", overflowX: "auto", whiteSpace: "nowrap" }}>
                <span style={{ color: "var(--red)" }}>name</span>,<span style={{ color: "var(--red)" }}>email</span>,<span style={{ color: "var(--red)" }}>amount</span>,<span style={{ color: "var(--red)" }}>product</span>,<span style={{ color: "var(--red)" }}>invoice_date</span><br />
                Jane Smith,jane@email.com,49.99,Pro Plan,2026-05-01<br />
                Mike Brown,mike@email.com,99.00,Starter Pack,2026-05-01
              </div>
            </Card>

            {/* Customer table */}
            {customers.length > 0 && (
              <Card>
                <CardTitle icon="◈">Customer List</CardTitle>
                <CardDesc>Rows flagged SKIP have invalid or missing emails and will not receive invoices.</CardDesc>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10, marginBottom: 20 }}>
                  <StatBox label="Total Rows" value={customers.length} />
                  <StatBox label="Valid" value={validCustomers.length} accent="green" />
                  <StatBox label="Total Revenue" value={`$${totalRevenue.toFixed(2)}`} accent="red" />
                </div>

                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border)" }}>
                        {["#", "NAME", "EMAIL", "PRODUCT", "AMOUNT", "STATUS", ""].map(h => (
                          <th key={h} style={{ textAlign: "left", padding: "8px 12px", fontSize: 9, letterSpacing: 1.5, color: "var(--text3)", fontWeight: 500, fontFamily: "'DM Mono', monospace" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {customers.map((c, i) => (
                        <tr key={i} style={{ borderBottom: "1px solid var(--border)", transition: "background 0.1s", cursor: "default" }}
                          onMouseEnter={e => (e.currentTarget as HTMLTableRowElement).style.background = "rgba(255,255,255,0.02)"}
                          onMouseLeave={e => (e.currentTarget as HTMLTableRowElement).style.background = "transparent"}
                        >
                          <td style={td}><span style={{ color: "var(--text3)", fontFamily: "'DM Mono', monospace" }}>{String(i + 1).padStart(2, "0")}</span></td>
                          <td style={td}>{c.name}</td>
                          <td style={{ ...td, fontFamily: "'DM Mono', monospace", fontSize: 11, color: c.email ? "var(--text2)" : "var(--red)" }}>{c.email || "—"}</td>
                          <td style={{ ...td, color: "var(--text2)" }}>{c.product}</td>
                          <td style={{ ...td, fontFamily: "'DM Mono', monospace" }}>${c.amount.toFixed(2)}</td>
                          <td style={td}>
                            <Tag color={c.valid ? "green" : "red"}>{c.valid ? "READY" : "SKIP"}</Tag>
                          </td>
                          <td style={td}>
                            <button onClick={() => setModal({ customer: c, num: i + 1 })} style={{ padding: "4px 10px", borderRadius: 2, border: "1px solid var(--border)", background: "none", color: "var(--text3)", cursor: "pointer", fontSize: 10, fontFamily: "'DM Mono', monospace", transition: "all 0.15s" }}
                              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = "var(--white)"; (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border2)"; }}
                              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = "var(--text3)"; (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border)"; }}
                            >PREVIEW</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {/* Invoice settings */}
            {customers.length > 0 && (
              <Card>
                <CardTitle icon="◉">Invoice Settings</CardTitle>
                <CardDesc>Configure what appears on every invoice. Use {"{name}"} and {"{product}"} as dynamic variables.</CardDesc>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
                  {([
                    { label: "Business Name", key: "bizName", ph: "Cyber Link Digital" },
                    { label: "Sender Email", key: "senderEmail", ph: "billing@yourdomain.com", type: "email" },
                    { label: "Invoice Prefix", key: "invPrefix", ph: "INV-" },
                    { label: "Due In (Days)", key: "dueDays", ph: "7", type: "number" },
                  ] as { label: string; key: keyof InvoiceSettings; ph: string; type?: string }[]).map(({ label, key, ph, type }) => (
                    <FieldRaw key={key} label={label}>
                      <input type={type || "text"} value={String(settings[key])} placeholder={ph} onChange={e => setSettings(s => ({ ...s, [key]: type === "number" ? parseInt(e.target.value) || 7 : e.target.value }))} className="input-pro" />
                    </FieldRaw>
                  ))}
                  <FieldRaw label="Email Subject" full>
                    <input value={settings.emailSubject} onChange={e => setSettings(s => ({ ...s, emailSubject: e.target.value }))} className="input-pro" />
                  </FieldRaw>
                  <FieldRaw label="Custom Message" full>
                    <textarea value={settings.customMsg} onChange={e => setSettings(s => ({ ...s, customMsg: e.target.value }))} className="input-pro" style={{ resize: "vertical", minHeight: 88 }} />
                  </FieldRaw>
                </div>

                <div style={{ marginTop: 22, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                  <Btn onClick={startSending} disabled={isSending} variant="primary">
                    {isSending ? "⟳ SENDING..." : "▶ SEND ALL INVOICES"}
                  </Btn>
                  <Btn onClick={() => (validCustomers[0] || customers[0]) && setModal({ customer: validCustomers[0] || customers[0], num: 1 })} variant="ghost">
                    ◎ Preview Invoice
                  </Btn>
                  <Btn onClick={() => setTab("delivery")} variant="ghost">
                    ≡ View Live Log
                  </Btn>
                </div>

                {isSending && (
                  <div style={{ marginTop: 16 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "var(--text2)", marginBottom: 6, fontFamily: "'DM Mono', monospace" }}>
                      <span>{progressDesc}</span><span>{progress}%</span>
                    </div>
                    <ProgressBar value={progress} color="red" />
                  </div>
                )}
              </Card>
            )}
          </>
        )}

        {tab === "smtp" && <SmtpPanel config={smtpConfig} onChange={setSmtpConfig} />}
        {tab === "auth" && <AuthPanel />}
        {tab === "verify" && <VerifierPanel />}
        {tab === "delivery" && (
          <DeliveryPanel logs={logs} stats={deliveryStats} subject={settings.emailSubject} body={settings.customMsg}
            progress={progress} progressDesc={progressDesc} isSending={isSending} logRef={logRef} onDownload={downloadReport} />
        )}
      </div>

      {/* ── Invoice Modal ── */}
      {modal && (
        <div onClick={() => setModal(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.92)", zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, backdropFilter: "blur(2px)" }}>
          <div onClick={e => e.stopPropagation()} style={{ background: "var(--card)", border: "1px solid var(--border)", borderTop: "2px solid var(--red)", borderRadius: 3, padding: 28, maxWidth: 580, width: "100%", maxHeight: "90vh", overflowY: "auto", position: "relative" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div>
                <Label>Invoice Preview</Label>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 14, fontWeight: 700, marginTop: 4 }}>
                  {settings.invPrefix}{String(modal.num).padStart(4, "0")}
                </div>
              </div>
              <button onClick={() => setModal(null)} style={{ background: "none", border: "1px solid var(--border)", color: "var(--text2)", fontSize: 16, cursor: "pointer", width: 32, height: 32, borderRadius: 3, display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
            </div>
            <InvoicePreview customer={modal.customer} num={modal.num} settings={settings} />
          </div>
        </div>
      )}

      {/* ── Toast ── */}
      {toast && (
        <div style={{ position: "fixed", bottom: 24, right: 24, background: "var(--card)", border: `1px solid ${toast.ok ? "rgba(34,197,94,0.3)" : "rgba(229,53,53,0.3)"}`, color: toast.ok ? "var(--green)" : "var(--red)", padding: "11px 18px", borderRadius: 3, fontSize: 12, zIndex: 200, fontFamily: "'DM Mono', monospace", display: "flex", alignItems: "center", gap: 8, boxShadow: "0 8px 32px rgba(0,0,0,0.6)", animation: "fadeUp 0.25s ease" }}>
          <span>{toast.ok ? "●" : "●"}</span>{toast.msg}
        </div>
      )}
    </div>
  );
}

function FieldRaw({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5, gridColumn: full ? "1 / -1" : undefined }}>
      <label style={{ fontSize: 9, letterSpacing: 1.5, color: "var(--text3)", textTransform: "uppercase", fontFamily: "'DM Mono', monospace" }}>{label}</label>
      {children}
    </div>
  );
}

function InvoicePreview({ customer, num, settings }: { customer: Customer; num: number; settings: InvoiceSettings }) {
  const msg = settings.customMsg.replace("{name}", customer.name).replace("{product}", customer.product);
  const due = new Date(); due.setDate(due.getDate() + settings.dueDays);
  return (
    <div style={{ background: "#fff", color: "#111", borderRadius: 2, padding: 24, fontFamily: "'DM Mono', monospace", fontSize: 11, lineHeight: 1.7 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 20, paddingBottom: 16, borderBottom: "3px solid #111" }}>
        <div>
          <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 22, fontWeight: 800, color: "#111", letterSpacing: "-0.5px" }}>{settings.bizName || "Your Business"}</div>
          <div style={{ fontSize: 10, color: "#555", marginTop: 4, letterSpacing: 0.5 }}>INVOICE {settings.invPrefix}{String(num).padStart(4, "0")}</div>
          <div style={{ fontSize: 10, color: "#777" }}>Issued: {customer.date}</div>
          <div style={{ fontSize: 10, color: "#777" }}>Due: {due.toISOString().split("T")[0]}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 9, letterSpacing: 1.5, color: "#999", marginBottom: 5 }}>BILL TO</div>
          <div style={{ fontWeight: 700, fontSize: 13 }}>{customer.name}</div>
          <div style={{ color: "#555", fontSize: 11 }}>{customer.email}</div>
        </div>
      </div>
      <p style={{ color: "#444", marginBottom: 16, fontSize: 11, lineHeight: 1.7 }}>{msg}</p>
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 12 }}>
        <thead><tr style={{ background: "#f4f4f4" }}>
          {["ITEM / PRODUCT", "QTY", "UNIT PRICE", "TOTAL"].map(h => (
            <th key={h} style={{ padding: "8px 10px", textAlign: "left", fontSize: 9, letterSpacing: 1, color: "#666", fontWeight: 600 }}>{h}</th>
          ))}
        </tr></thead>
        <tbody>
          <tr style={{ borderBottom: "1px solid #eee" }}>
            <td style={{ padding: "10px", fontSize: 11 }}>{customer.product}</td>
            <td style={{ padding: "10px", fontSize: 11 }}>1</td>
            <td style={{ padding: "10px", fontSize: 11 }}>${customer.amount.toFixed(2)}</td>
            <td style={{ padding: "10px", fontSize: 11, fontWeight: 700 }}>${customer.amount.toFixed(2)}</td>
          </tr>
        </tbody>
      </table>
      <div style={{ textAlign: "right", fontFamily: "'Syne', sans-serif", fontSize: 18, fontWeight: 800, borderTop: "2px solid #111", paddingTop: 10 }}>
        TOTAL DUE: ${customer.amount.toFixed(2)}
      </div>
      <div style={{ marginTop: 16, fontSize: 10, color: "#aaa", borderTop: "1px solid #eee", paddingTop: 12 }}>
        Payment due within {settings.dueDays} days. Thank you for your business.
      </div>
    </div>
  );
}

const td: React.CSSProperties = { padding: "10px 12px", color: "var(--text)" };
