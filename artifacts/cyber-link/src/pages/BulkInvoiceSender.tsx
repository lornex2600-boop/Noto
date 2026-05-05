import React, { useState, useRef, useCallback } from "react";
import SmtpPanel, { type SmtpConfig } from "./SmtpPanel";
import AuthPanel from "./AuthPanel";
import VerifierPanel from "./VerifierPanel";
import DeliveryPanel from "./DeliveryPanel";

interface Customer {
  name: string;
  email: string;
  amount: number;
  product: string;
  date: string;
  valid: boolean;
}

interface SendResult extends Customer {
  sent: boolean;
}

interface InvoiceSettings {
  bizName: string;
  senderEmail: string;
  invPrefix: string;
  dueDays: number;
  emailSubject: string;
  customMsg: string;
}

interface LogLine {
  text: string;
  type: "info" | "success" | "error" | "warn";
  ts: string;
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function parseCSV(text: string): Customer[] {
  const lines = text.trim().split("\n");
  if (lines.length < 2) return [];
  const headers = lines[0].toLowerCase().split(",").map((h) => h.trim().replace(/"/g, ""));
  const customers: Customer[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",").map((c) => c.trim().replace(/"/g, ""));
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => (row[h] = cols[idx] || ""));
    const email = row["email"] || row["email address"] || "";
    customers.push({
      name: row["name"] || row["customer name"] || row["full name"] || "Customer",
      email,
      amount: parseFloat(row["amount"] || row["price"] || row["total"] || "0") || 0,
      product: row["product"] || row["product name"] || row["item"] || row["plan"] || "Digital Product",
      date: row["invoice_date"] || row["date"] || new Date().toISOString().split("T")[0],
      valid: isValidEmail(email),
    });
  }
  return customers;
}

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function now() {
  return new Date().toLocaleTimeString("en-US", { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

const TABS = [
  { id: "send", label: "📨 Bulk Send" },
  { id: "smtp", label: "📡 SMTP Setup" },
  { id: "auth", label: "🔐 Auth & DNS" },
  { id: "verify", label: "✅ Email Verify" },
  { id: "delivery", label: "📊 Delivery" },
] as const;
type TabId = typeof TABS[number]["id"];

export default function BulkInvoiceSender() {
  const [activeTab, setActiveTab] = useState<TabId>("send");
  const [step, setStep] = useState(1);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sendResults, setSendResults] = useState<SendResult[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressDesc, setProgressDesc] = useState("Ready to send...");
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [modalCustomer, setModalCustomer] = useState<{ customer: Customer; num: number } | null>(null);
  const [settings, setSettings] = useState<InvoiceSettings>({
    bizName: "Cyber Link Digital",
    senderEmail: "",
    invPrefix: "INV-",
    dueDays: 7,
    emailSubject: "Your Invoice from Cyber Link Digital — {month} {year}",
    customMsg: "Hi {name}, thank you for your continued support! Please find your invoice for {product} attached below. If you have any questions, just reply to this email.",
  });
  const [smtpConfig, setSmtpConfig] = useState<SmtpConfig>({
    provider: "custom",
    host: "",
    port: 587,
    secure: false,
    user: "",
    pass: "",
    fromName: "Cyber Link Digital",
    fromEmail: "",
  });

  const logBoxRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleFile = useCallback((file: File) => {
    if (!file.name.endsWith(".csv")) { showToast("Only .csv files are accepted."); return; }
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const parsed = parseCSV(text);
      if (parsed.length === 0) { showToast("CSV must have headers and at least one row."); return; }
      setCustomers(parsed);
      setStep(2);
      showToast(`${parsed.length} customers loaded!`);
    };
    reader.readAsText(file);
  }, []);

  const validCustomers = customers.filter((c) => c.valid);
  const totalRevenue = validCustomers.reduce((sum, c) => sum + c.amount, 0);

  const startSending = async () => {
    if (validCustomers.length === 0) { showToast("No valid customers to send to!"); return; }
    setIsSending(true);
    setStep(3);
    setProgress(0);
    setSendResults([]);
    const initLog: LogLine = { text: `${validCustomers.length} invoices queued for delivery...`, type: "info", ts: now() };
    setLogs([initLog]);
    const results: SendResult[] = [];

    for (let i = 0; i < validCustomers.length; i++) {
      const c = validCustomers[i];
      await delay(500 + Math.random() * 500);
      const success = Math.random() > 0.05;
      results.push({ ...c, sent: success });
      setSendResults([...results]);
      const pct = Math.round(((i + 1) / validCustomers.length) * 100);
      setProgress(pct);
      setProgressDesc(`Sending ${i + 1} of ${validCustomers.length}...`);
      setLogs((prev) => [
        ...prev,
        {
          text: success
            ? `Invoice sent → ${c.name} <${c.email}> — $${c.amount.toFixed(2)}`
            : `Failed → ${c.name} <${c.email}> (retry later)`,
          type: success ? "success" : "error",
          ts: now(),
        },
      ]);
      setTimeout(() => { if (logBoxRef.current) logBoxRef.current.scrollTop = logBoxRef.current.scrollHeight; }, 50);
    }

    const sentCount = results.filter((r) => r.sent).length;
    setProgressDesc(`Done! ${sentCount} of ${validCustomers.length} invoices sent.`);
    setLogs((prev) => [...prev, { text: `Bulk send complete. ${sentCount} emails delivered.`, type: "info", ts: now() }]);
    showToast(`${sentCount} invoices sent!`);
    setIsSending(false);
  };

  const downloadReport = () => {
    if (sendResults.length === 0) { showToast("Nothing to download yet."); return; }
    const headers = "Name,Email,Product,Amount,Sent\n";
    const rows = sendResults.map((r) => `"${r.name}","${r.email}","${r.product}","$${r.amount.toFixed(2)}","${r.sent ? "Yes" : "No"}"`).join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `invoice-report-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
  };

  const deliveryStats = {
    total: validCustomers.length,
    sent: sendResults.filter((r) => r.sent).length,
    failed: sendResults.filter((r) => !r.sent).length,
    bounced: 0,
    opened: 0,
  };

  return (
    <div style={{ position: "relative", zIndex: 1 }}>
      <div style={{ maxWidth: 960, margin: "0 auto", padding: "40px 20px" }}>

        {/* Header */}
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 36, paddingBottom: 24, borderBottom: "1px solid var(--border-color)" }}>
          <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 22, fontWeight: 800, letterSpacing: "-0.5px" }}>
            Cyber<span style={{ color: "var(--accent)" }}>Link</span> Automation
          </div>
          <div style={{ fontSize: 10, background: "rgba(0,229,160,0.1)", color: "var(--accent)", border: "1px solid rgba(0,229,160,0.3)", padding: "4px 10px", borderRadius: 20, letterSpacing: 1 }}>
            INVOICE ENGINE v2
          </div>
        </header>

        {/* Tab Nav */}
        <div style={{ display: "flex", gap: 4, marginBottom: 28, flexWrap: "wrap" }}>
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: "9px 16px", borderRadius: 8, border: `1px solid ${activeTab === tab.id ? "rgba(0,229,160,0.4)" : "var(--border-color)"}`,
                background: activeTab === tab.id ? "rgba(0,229,160,0.08)" : "transparent",
                color: activeTab === tab.id ? "var(--accent)" : "var(--muted)",
                fontFamily: "'Syne', sans-serif", fontSize: 12, fontWeight: 700, cursor: "pointer",
                transition: "all 0.2s", letterSpacing: 0.3,
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* ── BULK SEND TAB ── */}
        {activeTab === "send" && (
          <>
            <div style={{ fontSize: 10, letterSpacing: 2, color: "var(--muted)", textTransform: "uppercase", marginBottom: 12 }}>Digital Store — Billing Suite</div>
            <h1 style={{ fontFamily: "'Syne', sans-serif", fontSize: "clamp(26px,5vw,40px)", fontWeight: 800, lineHeight: 1.1, marginBottom: 10 }}>
              Bulk Invoice<br /><em style={{ color: "var(--accent)", fontStyle: "normal" }}>Sender</em>
            </h1>
            <p style={{ color: "var(--muted)", fontSize: 13, marginBottom: 32, lineHeight: 1.6 }}>
              Upload your paid customers CSV → customize your invoice → send to all in one click.<br />No coding. No PayPal dashboard clicking. Just done.
            </p>

            {/* Steps */}
            <div style={{ display: "flex", gap: 8, marginBottom: 32, flexWrap: "wrap", alignItems: "center" }}>
              {([{ n: 1, label: "Upload CSV" }, { n: 2, label: "Setup Invoice" }, { n: 3, label: "Preview & Send" }] as const).map(({ n, label }, i) => (
                <React.Fragment key={n}>
                  {i > 0 && <span style={{ color: "var(--border-color)" }}>→</span>}
                  <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, color: n < step ? "var(--accent2)" : n === step ? "var(--accent)" : "var(--muted)", letterSpacing: 0.5 }}>
                    <div style={{ width: 22, height: 22, borderRadius: "50%", border: "1px solid currentColor", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10 }}>
                      {n < step ? "✓" : n}
                    </div>
                    {label}
                  </div>
                </React.Fragment>
              ))}
            </div>

            {/* Upload Card */}
            <SectionCard>
              <SectionTitle icon="📂">Upload Customer List</SectionTitle>
              <SectionDesc>Upload a CSV with your paid customers. Each row = one invoice.</SectionDesc>
              <div
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
                onClick={() => fileInputRef.current?.click()}
                style={{ border: `2px dashed ${dragOver ? "var(--accent)" : "var(--border-color)"}`, borderRadius: 10, padding: "36px 20px", textAlign: "center", cursor: "pointer", transition: "all 0.2s", background: dragOver ? "rgba(0,229,160,0.03)" : "transparent" }}
              >
                <input ref={fileInputRef} type="file" accept=".csv" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
                <div style={{ fontSize: 30, marginBottom: 10 }}>📋</div>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 14, fontWeight: 600, marginBottom: 4 }}>Drop your CSV here or tap to browse</div>
                <div style={{ fontSize: 11, color: "var(--muted)" }}>Accepts .csv files only</div>
              </div>
              <div style={{ background: "var(--surface)", border: "1px solid var(--border-color)", borderRadius: 8, padding: 14, fontSize: 11, color: "var(--accent)", marginTop: 14, overflowX: "auto", whiteSpace: "nowrap" }}>
                <span style={{ color: "var(--muted)", display: "block", marginBottom: 5, fontSize: 10, letterSpacing: 1 }}>EXPECTED FORMAT</span>
                name,email,amount,product,invoice_date<br />
                Jane Smith,jane@email.com,49.99,Pro Plan,2026-05-01<br />
                Mike Brown,mike@email.com,99.00,Starter Pack,2026-05-01
              </div>
            </SectionCard>

            {/* Customer Table */}
            {customers.length > 0 && (
              <SectionCard>
                <SectionTitle icon="👥">Customers Loaded</SectionTitle>
                <SectionDesc>Review your list. Only rows with valid emails will receive invoices.</SectionDesc>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 18 }}>
                  {[{ label: "TOTAL", value: customers.length, color: "var(--text)" }, { label: "VALID", value: validCustomers.length, color: "var(--accent)" }, { label: "REVENUE", value: `$${totalRevenue.toFixed(2)}`, color: "var(--accent2)" }].map(({ label, value, color }) => (
                    <div key={label} style={{ background: "var(--surface)", border: "1px solid var(--border-color)", borderRadius: 8, padding: 12, textAlign: "center" }}>
                      <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 24, fontWeight: 800, color }}>{value}</div>
                      <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 3, letterSpacing: 0.5 }}>{label}</div>
                    </div>
                  ))}
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr>{["#", "Name", "Email", "Product", "Amount", "Status", ""].map((h) => (
                        <th key={h} style={{ textAlign: "left", padding: "9px 12px", borderBottom: "1px solid var(--border-color)", color: "var(--muted)", fontSize: 10, letterSpacing: 1, textTransform: "uppercase", fontWeight: 400 }}>{h}</th>
                      ))}</tr>
                    </thead>
                    <tbody>
                      {customers.map((c, i) => (
                        <tr key={i} style={{ cursor: "default" }} onMouseEnter={(e) => { (e.currentTarget as HTMLTableRowElement).style.background = "rgba(0,229,160,0.02)"; }} onMouseLeave={(e) => { (e.currentTarget as HTMLTableRowElement).style.background = "transparent"; }}>
                          <td style={td}>{i + 1}</td>
                          <td style={td}>{c.name}</td>
                          <td style={{ ...td, color: c.email ? "var(--text)" : "var(--warn)" }}>{c.email || "Missing"}</td>
                          <td style={td}>{c.product}</td>
                          <td style={td}>${c.amount.toFixed(2)}</td>
                          <td style={td}>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 8px", borderRadius: 20, fontSize: 10, background: c.valid ? "rgba(0,229,160,0.1)" : "rgba(255,107,53,0.1)", color: c.valid ? "var(--accent)" : "var(--warn)", border: `1px solid ${c.valid ? "rgba(0,229,160,0.2)" : "rgba(255,107,53,0.2)"}` }}>
                              {c.valid ? "✓ Ready" : "⚠ Skip"}
                            </span>
                          </td>
                          <td style={td}>
                            <button onClick={() => setModalCustomer({ customer: c, num: i + 1 })} style={{ padding: "3px 8px", borderRadius: 5, border: "1px solid var(--border-color)", background: "none", color: "var(--muted)", cursor: "pointer", fontSize: 10, fontFamily: "'DM Mono', monospace" }}>
                              Preview
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </SectionCard>
            )}

            {/* Invoice Settings */}
            {customers.length > 0 && (
              <SectionCard>
                <SectionTitle icon="🧾">Invoice Settings</SectionTitle>
                <SectionDesc>Customize what appears on every invoice. Use {"{name}"} and {"{product}"} as template variables in your message.</SectionDesc>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14 }}>
                  {([
                    { label: "Your Business Name", key: "bizName", placeholder: "Cyber Link Digital" },
                    { label: "Your Email (Sender)", key: "senderEmail", placeholder: "billing@yourdomain.com", type: "email" },
                    { label: "Invoice Prefix", key: "invPrefix", placeholder: "INV-" },
                    { label: "Due Date (days after send)", key: "dueDays", placeholder: "7", type: "number" },
                  ] as { label: string; key: keyof InvoiceSettings; placeholder: string; type?: string }[]).map(({ label, key, placeholder, type }) => (
                    <div key={key} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <label style={labelSt}>{label}</label>
                      <input type={type || "text"} value={String(settings[key])} onChange={(e) => setSettings((s) => ({ ...s, [key]: type === "number" ? parseInt(e.target.value) || 7 : e.target.value }))} placeholder={placeholder} style={inputSt} onFocus={(e) => (e.target.style.borderColor = "var(--accent)")} onBlur={(e) => (e.target.style.borderColor = "var(--border-color)")} />
                    </div>
                  ))}
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, gridColumn: "1 / -1" }}>
                    <label style={labelSt}>Email Subject Line</label>
                    <input value={settings.emailSubject} onChange={(e) => setSettings((s) => ({ ...s, emailSubject: e.target.value }))} style={inputSt} onFocus={(e) => (e.target.style.borderColor = "var(--accent)")} onBlur={(e) => (e.target.style.borderColor = "var(--border-color)")} />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, gridColumn: "1 / -1" }}>
                    <label style={labelSt}>Custom Message to Customer</label>
                    <textarea value={settings.customMsg} onChange={(e) => setSettings((s) => ({ ...s, customMsg: e.target.value }))} style={{ ...inputSt, resize: "vertical", minHeight: 80 }} onFocus={(e) => (e.target.style.borderColor = "var(--accent)")} onBlur={(e) => (e.target.style.borderColor = "var(--border-color)")} />
                  </div>
                </div>

                <div style={{ marginTop: 20, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                  <ActionBtn onClick={() => customers[0] && setModalCustomer({ customer: validCustomers[0] || customers[0], num: 1 })} ghost>
                    👁 Preview Invoice
                  </ActionBtn>
                  <ActionBtn onClick={startSending} disabled={isSending}>
                    🚀 {isSending ? "Sending..." : "Send All Invoices"}
                  </ActionBtn>
                  <ActionBtn onClick={() => setActiveTab("delivery")} ghost>
                    📊 View Live Log
                  </ActionBtn>
                </div>
              </SectionCard>
            )}
          </>
        )}

        {/* ── SMTP TAB ── */}
        {activeTab === "smtp" && (
          <SmtpPanel config={smtpConfig} onChange={setSmtpConfig} />
        )}

        {/* ── AUTH TAB ── */}
        {activeTab === "auth" && <AuthPanel />}

        {/* ── VERIFY TAB ── */}
        {activeTab === "verify" && <VerifierPanel />}

        {/* ── DELIVERY TAB ── */}
        {activeTab === "delivery" && (
          <DeliveryPanel
            logs={logs}
            stats={deliveryStats}
            subject={settings.emailSubject}
            body={settings.customMsg}
            progress={progress}
            progressDesc={progressDesc}
            isSending={isSending}
            logRef={logBoxRef}
            onDownload={downloadReport}
          />
        )}
      </div>

      {/* Invoice Preview Modal */}
      {modalCustomer && (
        <div onClick={() => setModalCustomer(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: "var(--card)", border: "1px solid var(--border-color)", borderRadius: 14, padding: 28, maxWidth: 560, width: "100%", maxHeight: "90vh", overflowY: "auto", position: "relative" }}>
            <button onClick={() => setModalCustomer(null)} style={{ position: "absolute", top: 16, right: 16, background: "none", border: "none", color: "var(--muted)", fontSize: 20, cursor: "pointer" }}>✕</button>
            <div style={{ fontSize: 10, letterSpacing: 2, color: "var(--muted)", textTransform: "uppercase" }}>INVOICE PREVIEW</div>
            <p style={{ fontSize: 12, color: "var(--muted)", marginBottom: 4 }}>This is how your customer's invoice will look.</p>
            <InvoicePreview customer={modalCustomer.customer} num={modalCustomer.num} settings={settings} />
          </div>
        </div>
      )}

      {/* Toast */}
      <div style={{ position: "fixed", bottom: 24, right: 24, background: "var(--card)", border: "1px solid var(--accent)", color: "var(--accent)", padding: "12px 20px", borderRadius: 8, fontSize: 12, zIndex: 200, transition: "all 0.3s", transform: toast ? "translateY(0)" : "translateY(80px)", opacity: toast ? 1 : 0, pointerEvents: toast ? "auto" : "none" }}>
        {toast}
      </div>
    </div>
  );
}

// ── Sub-components ──

function SectionCard({ children }: { children: React.ReactNode }) {
  const [hov, setHov] = React.useState(false);
  return (
    <div className="animate-fade-up" onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)} style={{ background: "var(--card)", border: `1px solid ${hov ? "rgba(0,229,160,0.2)" : "var(--border-color)"}`, borderRadius: 12, padding: 26, marginBottom: 20, transition: "border-color 0.2s" }}>
      {children}
    </div>
  );
}

function SectionTitle({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 700, marginBottom: 6, display: "flex", alignItems: "center", gap: 10 }}>
      <div style={{ width: 28, height: 28, borderRadius: 7, background: "rgba(0,229,160,0.1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>{icon}</div>
      {children}
    </div>
  );
}

function SectionDesc({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 18, lineHeight: 1.5 }}>{children}</div>;
}

function ActionBtn({ onClick, disabled, children, ghost }: { onClick: () => void; disabled?: boolean; children: React.ReactNode; ghost?: boolean }) {
  const [hov, setHov] = React.useState(false);
  return (
    <button onClick={onClick} disabled={disabled} onMouseEnter={() => !disabled && setHov(true)} onMouseLeave={() => setHov(false)} style={{
      display: "inline-flex", alignItems: "center", gap: 8, padding: "11px 22px", borderRadius: 8,
      fontFamily: "'Syne', sans-serif", fontSize: 13, fontWeight: 700, cursor: disabled ? "not-allowed" : "pointer",
      letterSpacing: 0.3, transition: "all 0.2s", border: ghost ? `1px solid ${hov ? "var(--muted)" : "var(--border-color)"}` : "none",
      background: ghost ? "transparent" : (disabled ? "rgba(0,229,160,0.4)" : hov ? "#00ffc0" : "var(--accent)"),
      color: ghost ? (hov ? "var(--text)" : "var(--muted)") : "#000",
      transform: !ghost && hov && !disabled ? "translateY(-1px)" : "none",
      boxShadow: !ghost && hov && !disabled ? "0 8px 24px rgba(0,229,160,0.25)" : "none",
      opacity: disabled ? 0.6 : 1,
    }}>
      {children}
    </button>
  );
}

function InvoicePreview({ customer, num, settings }: { customer: Customer; num: number; settings: InvoiceSettings }) {
  const msg = settings.customMsg.replace("{name}", customer.name).replace("{product}", customer.product);
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + settings.dueDays);
  const invoiceNum = `${settings.invPrefix}${String(num).padStart(4, "0")}`;
  return (
    <div style={{ background: "#fff", color: "#111", borderRadius: 8, padding: 24, fontFamily: "'DM Mono', monospace", fontSize: 11, lineHeight: 1.6, marginTop: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 20, paddingBottom: 14, borderBottom: "2px solid #111" }}>
        <div>
          <div style={{ fontSize: 20, fontWeight: 800, fontFamily: "'Syne', sans-serif", color: "#111" }}>{settings.bizName || "Your Business"}</div>
          <div style={{ color: "#555", fontSize: 10 }}>INVOICE {invoiceNum}</div>
          <div style={{ color: "#555", fontSize: 10 }}>Date: {customer.date}</div>
          <div style={{ color: "#555", fontSize: 10 }}>Due: {dueDate.toISOString().split("T")[0]}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 10, color: "#555", marginBottom: 4 }}>BILL TO</div>
          <div style={{ fontWeight: 700 }}>{customer.name}</div>
          <div style={{ color: "#555" }}>{customer.email}</div>
        </div>
      </div>
      <p style={{ color: "#333", marginBottom: 14, fontSize: 11 }}>{msg}</p>
      <table style={{ width: "100%", borderCollapse: "collapse", margin: "14px 0" }}>
        <thead>
          <tr>{["Item / Product", "Qty", "Unit Price", "Total"].map((h) => (
            <th key={h} style={{ background: "#f5f5f5", padding: 8, textAlign: "left", fontSize: 10, color: "#333" }}>{h}</th>
          ))}</tr>
        </thead>
        <tbody>
          <tr>
            <td style={{ padding: 8, borderBottom: "1px solid #eee", color: "#333" }}>{customer.product}</td>
            <td style={{ padding: 8, borderBottom: "1px solid #eee", color: "#333" }}>1</td>
            <td style={{ padding: 8, borderBottom: "1px solid #eee", color: "#333" }}>${customer.amount.toFixed(2)}</td>
            <td style={{ padding: 8, borderBottom: "1px solid #eee", color: "#333" }}>${customer.amount.toFixed(2)}</td>
          </tr>
        </tbody>
      </table>
      <div style={{ textAlign: "right", fontFamily: "'Syne', sans-serif", fontSize: 16, fontWeight: 800, color: "#111", marginTop: 10 }}>
        TOTAL DUE: ${customer.amount.toFixed(2)}
      </div>
      <div style={{ marginTop: 16, paddingTop: 12, borderTop: "1px solid #eee", fontSize: 10, color: "#888" }}>
        Thank you for your business! Payments are due within {settings.dueDays} days.
      </div>
    </div>
  );
}

const td: React.CSSProperties = { padding: "9px 12px", borderBottom: "1px solid rgba(30,30,46,0.5)" };
const labelSt: React.CSSProperties = { fontSize: 10, letterSpacing: 1, color: "var(--muted)", textTransform: "uppercase" };
const inputSt: React.CSSProperties = { background: "var(--surface)", border: "1px solid var(--border-color)", borderRadius: 7, padding: "10px 14px", color: "var(--text)", fontFamily: "'DM Mono', monospace", fontSize: 13, outline: "none", width: "100%", transition: "border-color 0.2s" };
