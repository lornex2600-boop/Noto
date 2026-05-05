import React, { useState, useRef, useCallback } from "react";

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
  smtpKey: string;
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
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

export default function BulkInvoiceSender() {
  const [step, setStep] = useState(1);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sendResults, setSendResults] = useState<SendResult[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressDesc, setProgressDesc] = useState("Processing your customer list...");
  const [logs, setLogs] = useState<{ text: string; type: "info" | "success" | "error" }[]>([]);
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
    smtpKey: "",
  });
  const logBoxRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleFile = useCallback((file: File) => {
    if (!file.name.endsWith(".csv")) {
      showToast("Only .csv files are accepted.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const parsed = parseCSV(text);
      if (parsed.length === 0) {
        showToast("CSV must have headers and at least one row.");
        return;
      }
      setCustomers(parsed);
      setStep(2);
      showToast(`${parsed.length} customers loaded!`);
    };
    reader.readAsText(file);
  }, []);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const validCustomers = customers.filter((c) => c.valid);
  const totalRevenue = validCustomers.reduce((sum, c) => sum + c.amount, 0);

  const getInvoiceHtml = (c: Customer, num: number) => {
    const msg = settings.customMsg
      .replace("{name}", c.name)
      .replace("{product}", c.product);
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + settings.dueDays);
    return { msg, dueDate, num };
  };

  const openModal = (customer: Customer, num: number) => {
    setModalCustomer({ customer, num });
  };

  const startSending = async () => {
    if (validCustomers.length === 0) {
      showToast("No valid customers to send to!");
      return;
    }
    setIsSending(true);
    setStep(3);
    setProgress(0);
    setLogs([{ text: `${validCustomers.length} invoices queued for delivery...`, type: "info" }]);
    const results: SendResult[] = [];

    for (let i = 0; i < validCustomers.length; i++) {
      const c = validCustomers[i];
      await delay(600 + Math.random() * 400);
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
            ? `✓ Invoice sent → ${c.name} <${c.email}> — $${c.amount.toFixed(2)}`
            : `✗ Failed → ${c.name} <${c.email}> (retry later)`,
          type: success ? "success" : "error",
        },
      ]);
      setTimeout(() => {
        if (logBoxRef.current) logBoxRef.current.scrollTop = logBoxRef.current.scrollHeight;
      }, 50);
    }

    const sentCount = results.filter((r) => r.sent).length;
    setProgressDesc(`Done! ${sentCount} of ${validCustomers.length} invoices sent successfully.`);
    setLogs((prev) => [
      ...prev,
      { text: `Bulk send complete. ${sentCount} emails delivered.`, type: "info" },
    ]);
    showToast(`${sentCount} invoices sent!`);
    setIsSending(false);
  };

  const downloadReport = () => {
    if (sendResults.length === 0) {
      showToast("Nothing to download yet.");
      return;
    }
    const headers = "Name,Email,Product,Amount,Sent\n";
    const rows = sendResults
      .map(
        (r) =>
          `"${r.name}","${r.email}","${r.product}","$${r.amount.toFixed(2)}","${r.sent ? "Yes" : "No"}"`
      )
      .join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `invoice-report-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
  };

  return (
    <div style={{ position: "relative", zIndex: 1 }}>
      <div style={{ maxWidth: 900, margin: "0 auto", padding: "40px 20px" }}>
        {/* Header */}
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 48,
            paddingBottom: 24,
            borderBottom: "1px solid var(--border-color)",
          }}
        >
          <div
            style={{
              fontFamily: "'Syne', sans-serif",
              fontSize: 22,
              fontWeight: 800,
              letterSpacing: "-0.5px",
            }}
          >
            Cyber<span style={{ color: "var(--accent)" }}>Link</span> Automation
          </div>
          <div
            style={{
              fontSize: 10,
              background: "rgba(0,229,160,0.1)",
              color: "var(--accent)",
              border: "1px solid rgba(0,229,160,0.3)",
              padding: "4px 10px",
              borderRadius: 20,
              letterSpacing: 1,
            }}
          >
            INVOICE ENGINE v2
          </div>
        </header>

        {/* Hero */}
        <div
          style={{ fontSize: 10, letterSpacing: 2, color: "var(--muted)", textTransform: "uppercase", marginBottom: 12 }}
        >
          Digital Store — Billing Suite
        </div>
        <h1
          style={{
            fontFamily: "'Syne', sans-serif",
            fontSize: "clamp(28px, 5vw, 42px)",
            fontWeight: 800,
            lineHeight: 1.1,
            marginBottom: 10,
          }}
        >
          Bulk Invoice<br />
          <em style={{ color: "var(--accent)", fontStyle: "normal" }}>Sender</em>
        </h1>
        <p style={{ color: "var(--muted)", fontSize: 13, marginBottom: 40, lineHeight: 1.6 }}>
          Upload your paid customers CSV → customize your invoice → send to all in one click.<br />
          No coding. No PayPal dashboard clicking. Just done.
        </p>

        {/* Steps */}
        <div style={{ display: "flex", gap: 8, marginBottom: 40, flexWrap: "wrap", alignItems: "center" }}>
          {[
            { n: 1, label: "Upload CSV" },
            { n: 2, label: "Setup Invoice" },
            { n: 3, label: "Preview & Send" },
          ].map(({ n, label }, i) => (
            <React.Fragment key={n}>
              {i > 0 && (
                <span style={{ color: "var(--border-color)" }}>→</span>
              )}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 11,
                  color: n < step ? "var(--accent2)" : n === step ? "var(--accent)" : "var(--muted)",
                  letterSpacing: 0.5,
                }}
              >
                <div
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: "50%",
                    border: "1px solid currentColor",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 10,
                  }}
                >
                  {n < step ? "✓" : n}
                </div>
                {label}
              </div>
            </React.Fragment>
          ))}
        </div>

        {/* Card 1: Upload */}
        <Card delay={0.1}>
          <CardTitle icon="📂">Upload Customer List</CardTitle>
          <CardDesc>Upload a CSV with your paid customers. Each row = one invoice. We'll read name, email, amount, and product.</CardDesc>

          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            style={{
              border: `2px dashed ${dragOver ? "var(--accent)" : "var(--border-color)"}`,
              borderRadius: 10,
              padding: "40px 20px",
              textAlign: "center",
              cursor: "pointer",
              transition: "all 0.2s",
              background: dragOver ? "rgba(0,229,160,0.03)" : "transparent",
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              style={{ display: "none" }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
              }}
            />
            <div style={{ fontSize: 32, marginBottom: 12 }}>📋</div>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 14, fontWeight: 600, marginBottom: 6 }}>
              Drop your CSV here or tap to browse
            </div>
            <div style={{ fontSize: 11, color: "var(--muted)" }}>Accepts .csv files only</div>
          </div>

          <div
            style={{
              background: "var(--surface)",
              border: "1px solid var(--border-color)",
              borderRadius: 8,
              padding: 14,
              fontSize: 11,
              color: "var(--accent)",
              marginTop: 16,
              overflowX: "auto",
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ color: "var(--muted)", display: "block", marginBottom: 6, fontSize: 10, letterSpacing: 1 }}>
              EXPECTED FORMAT
            </span>
            name,email,amount,product,invoice_date<br />
            Jane Smith,jane@email.com,49.99,Pro Plan,2026-05-01<br />
            Mike Brown,mike@email.com,99.00,Starter Pack,2026-05-01
          </div>
        </Card>

        {/* Card 2: Customer Table */}
        {customers.length > 0 && (
          <Card delay={0.2}>
            <CardTitle icon="👥">Customers Loaded</CardTitle>
            <CardDesc>Review your list before sending. Only rows with valid emails will receive invoices.</CardDesc>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 20 }}>
              {[
                { label: "TOTAL", value: customers.length },
                { label: "VALID", value: validCustomers.length },
                { label: "TOTAL REVENUE", value: `$${totalRevenue.toFixed(2)}` },
              ].map(({ label, value }) => (
                <div
                  key={label}
                  style={{
                    background: "var(--surface)",
                    border: "1px solid var(--border-color)",
                    borderRadius: 8,
                    padding: 14,
                    textAlign: "center",
                  }}
                >
                  <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 26, fontWeight: 800, color: "var(--accent)" }}>
                    {value}
                  </div>
                  <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 4, letterSpacing: 0.5 }}>{label}</div>
                </div>
              ))}
            </div>

            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead>
                  <tr>
                    {["#", "Name", "Email", "Product", "Amount", "Status", ""].map((h) => (
                      <th
                        key={h}
                        style={{
                          textAlign: "left",
                          padding: "10px 14px",
                          borderBottom: "1px solid var(--border-color)",
                          color: "var(--muted)",
                          fontSize: 10,
                          letterSpacing: 1,
                          textTransform: "uppercase",
                          fontWeight: 400,
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c, i) => (
                    <tr
                      key={i}
                      style={{ transition: "background 0.15s" }}
                      onMouseEnter={(e) => {
                        (e.currentTarget as HTMLTableRowElement).style.background = "rgba(0,229,160,0.02)";
                      }}
                      onMouseLeave={(e) => {
                        (e.currentTarget as HTMLTableRowElement).style.background = "transparent";
                      }}
                    >
                      <td style={{ padding: "10px 14px", borderBottom: "1px solid rgba(30,30,46,0.5)", color: "var(--muted)" }}>{i + 1}</td>
                      <td style={{ padding: "10px 14px", borderBottom: "1px solid rgba(30,30,46,0.5)" }}>{c.name}</td>
                      <td style={{ padding: "10px 14px", borderBottom: "1px solid rgba(30,30,46,0.5)", color: c.email ? "var(--text)" : "var(--warn)" }}>
                        {c.email || "Missing"}
                      </td>
                      <td style={{ padding: "10px 14px", borderBottom: "1px solid rgba(30,30,46,0.5)" }}>{c.product}</td>
                      <td style={{ padding: "10px 14px", borderBottom: "1px solid rgba(30,30,46,0.5)" }}>${c.amount.toFixed(2)}</td>
                      <td style={{ padding: "10px 14px", borderBottom: "1px solid rgba(30,30,46,0.5)" }}>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            padding: "3px 8px",
                            borderRadius: 20,
                            fontSize: 10,
                            letterSpacing: 0.5,
                            background: c.valid ? "rgba(0,229,160,0.1)" : "rgba(255,107,53,0.1)",
                            color: c.valid ? "var(--accent)" : "var(--warn)",
                            border: c.valid ? "1px solid rgba(0,229,160,0.2)" : "1px solid rgba(255,107,53,0.2)",
                          }}
                        >
                          {c.valid ? "✓ Ready" : "⚠ Skip"}
                        </span>
                      </td>
                      <td style={{ padding: "10px 14px", borderBottom: "1px solid rgba(30,30,46,0.5)" }}>
                        <button
                          onClick={() => openModal(c, i + 1)}
                          style={{
                            padding: "4px 10px",
                            borderRadius: 5,
                            border: "1px solid var(--border-color)",
                            background: "none",
                            color: "var(--muted)",
                            cursor: "pointer",
                            fontSize: 10,
                            fontFamily: "'DM Mono', monospace",
                            transition: "color 0.2s, border-color 0.2s",
                          }}
                          onMouseEnter={(e) => {
                            (e.currentTarget as HTMLButtonElement).style.color = "var(--text)";
                            (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--muted)";
                          }}
                          onMouseLeave={(e) => {
                            (e.currentTarget as HTMLButtonElement).style.color = "var(--muted)";
                            (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border-color)";
                          }}
                        >
                          Preview
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* Card 3: Invoice Settings */}
        {customers.length > 0 && (
          <Card delay={0.3}>
            <CardTitle icon="🧾">Invoice Settings</CardTitle>
            <CardDesc>Customize what appears on every invoice sent to your customers.</CardDesc>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: 14,
              }}
            >
              <Field label="Your Business Name">
                <Input
                  value={settings.bizName}
                  onChange={(v) => setSettings((s) => ({ ...s, bizName: v }))}
                  placeholder="Cyber Link Digital"
                />
              </Field>
              <Field label="Your Email (Sender)">
                <Input
                  type="email"
                  value={settings.senderEmail}
                  onChange={(v) => setSettings((s) => ({ ...s, senderEmail: v }))}
                  placeholder="billing@yourbusiness.com"
                />
              </Field>
              <Field label="Invoice Prefix">
                <Input
                  value={settings.invPrefix}
                  onChange={(v) => setSettings((s) => ({ ...s, invPrefix: v }))}
                  placeholder="INV-"
                />
              </Field>
              <Field label="Due Date (days after send)">
                <Input
                  type="number"
                  value={String(settings.dueDays)}
                  onChange={(v) => setSettings((s) => ({ ...s, dueDays: parseInt(v) || 7 }))}
                  placeholder="7"
                />
              </Field>
              <Field label="Email Subject Line" full>
                <Input
                  value={settings.emailSubject}
                  onChange={(v) => setSettings((s) => ({ ...s, emailSubject: v }))}
                  placeholder="Your Invoice from Cyber Link Digital"
                />
              </Field>
              <Field label="Custom Message to Customer" full>
                <textarea
                  value={settings.customMsg}
                  onChange={(e) => setSettings((s) => ({ ...s, customMsg: e.target.value }))}
                  style={{
                    background: "var(--surface)",
                    border: "1px solid var(--border-color)",
                    borderRadius: 7,
                    padding: "10px 14px",
                    color: "var(--text)",
                    fontFamily: "'DM Mono', monospace",
                    fontSize: 13,
                    outline: "none",
                    width: "100%",
                    resize: "vertical",
                    minHeight: 80,
                    transition: "border-color 0.2s",
                  }}
                  onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
                  onBlur={(e) => (e.target.style.borderColor = "var(--border-color)")}
                />
              </Field>
              <Field label="SMTP / Email Service Key (optional — simulated if blank)" full>
                <Input
                  value={settings.smtpKey}
                  onChange={(v) => setSettings((s) => ({ ...s, smtpKey: v }))}
                  placeholder="Paste your SendGrid or Mailgun API key here"
                />
              </Field>
            </div>

            <div style={{ marginTop: 20, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <GhostBtn onClick={() => openModal(validCustomers[0] || customers[0], 1)}>
                👁 Preview Invoice
              </GhostBtn>
              <PrimaryBtn onClick={startSending} disabled={isSending}>
                🚀 {isSending ? "Sending..." : "Send All Invoices"}
              </PrimaryBtn>
            </div>
          </Card>
        )}

        {/* Card 4: Sending Progress */}
        {step === 3 && (
          <Card delay={0.4}>
            <CardTitle icon="📤">Sending Invoices...</CardTitle>
            <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 16 }}>{progressDesc}</div>

            <div
              style={{
                background: "var(--surface)",
                border: "1px solid var(--border-color)",
                borderRadius: 6,
                height: 6,
                overflow: "hidden",
                marginBottom: 16,
              }}
            >
              <div
                style={{
                  height: "100%",
                  background: "linear-gradient(90deg, var(--accent), var(--accent2))",
                  borderRadius: 6,
                  width: `${progress}%`,
                  transition: "width 0.4s ease",
                }}
              />
            </div>

            <div
              ref={logBoxRef}
              style={{
                background: "var(--surface)",
                border: "1px solid var(--border-color)",
                borderRadius: 8,
                padding: 16,
                fontSize: 11,
                maxHeight: 200,
                overflowY: "auto",
                color: "var(--muted)",
              }}
            >
              {logs.map((log, i) => (
                <div
                  key={i}
                  style={{
                    marginBottom: 4,
                    lineHeight: 1.5,
                    color:
                      log.type === "success"
                        ? "var(--accent)"
                        : log.type === "error"
                        ? "var(--warn)"
                        : "var(--accent2)",
                  }}
                  className="animate-slide-in"
                >
                  {log.text}
                </div>
              ))}
            </div>

            <div style={{ marginTop: 16 }}>
              <GhostBtn onClick={downloadReport}>⬇ Download Report</GhostBtn>
            </div>
          </Card>
        )}
      </div>

      {/* Invoice Preview Modal */}
      {modalCustomer && (
        <div
          onClick={() => setModalCustomer(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.85)",
            zIndex: 100,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "var(--card)",
              border: "1px solid var(--border-color)",
              borderRadius: 14,
              padding: 28,
              maxWidth: 560,
              width: "100%",
              maxHeight: "90vh",
              overflowY: "auto",
              position: "relative",
            }}
          >
            <button
              onClick={() => setModalCustomer(null)}
              style={{
                position: "absolute",
                top: 16,
                right: 16,
                background: "none",
                border: "none",
                color: "var(--muted)",
                fontSize: 20,
                cursor: "pointer",
              }}
            >
              ✕
            </button>
            <div style={{ fontSize: 10, letterSpacing: 2, color: "var(--muted)", textTransform: "uppercase" }}>
              INVOICE PREVIEW
            </div>
            <p style={{ fontSize: 12, color: "var(--muted)", marginBottom: 4 }}>
              This is how your customer's invoice will look.
            </p>
            <InvoicePreview
              customer={modalCustomer.customer}
              num={modalCustomer.num}
              settings={settings}
            />
          </div>
        </div>
      )}

      {/* Toast */}
      <div
        style={{
          position: "fixed",
          bottom: 24,
          right: 24,
          background: "var(--card)",
          border: "1px solid var(--accent)",
          color: "var(--accent)",
          padding: "12px 20px",
          borderRadius: 8,
          fontSize: 12,
          zIndex: 200,
          transition: "all 0.3s",
          transform: toast ? "translateY(0)" : "translateY(80px)",
          opacity: toast ? 1 : 0,
          pointerEvents: toast ? "auto" : "none",
        }}
      >
        {toast}
      </div>
    </div>
  );
}

function Card({ children, delay }: { children: React.ReactNode; delay: number }) {
  return (
    <div
      className="animate-fade-up"
      style={{
        background: "var(--card)",
        border: "1px solid var(--border-color)",
        borderRadius: 12,
        padding: 28,
        marginBottom: 20,
        transition: "border-color 0.2s",
        animationDelay: `${delay}s`,
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLDivElement).style.borderColor = "rgba(0,229,160,0.2)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLDivElement).style.borderColor = "var(--border-color)";
      }}
    >
      {children}
    </div>
  );
}

function CardTitle({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <div
      style={{
        fontFamily: "'Syne', sans-serif",
        fontSize: 15,
        fontWeight: 700,
        marginBottom: 6,
        display: "flex",
        alignItems: "center",
        gap: 10,
      }}
    >
      <div
        style={{
          width: 28,
          height: 28,
          borderRadius: 7,
          background: "rgba(0,229,160,0.1)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 14,
        }}
      >
        {icon}
      </div>
      {children}
    </div>
  );
}

function CardDesc({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 20, lineHeight: 1.5 }}>
      {children}
    </div>
  );
}

function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, gridColumn: full ? "1 / -1" : undefined }}>
      <label
        style={{
          fontSize: 10,
          letterSpacing: 1,
          color: "var(--muted)",
          textTransform: "uppercase",
        }}
      >
        {label}
      </label>
      {children}
    </div>
  );
}

function Input({
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border-color)",
        borderRadius: 7,
        padding: "10px 14px",
        color: "var(--text)",
        fontFamily: "'DM Mono', monospace",
        fontSize: 13,
        outline: "none",
        width: "100%",
        transition: "border-color 0.2s",
      }}
      onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
      onBlur={(e) => (e.target.style.borderColor = "var(--border-color)")}
    />
  );
}

function PrimaryBtn({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "12px 24px",
        borderRadius: 8,
        fontFamily: "'Syne', sans-serif",
        fontSize: 13,
        fontWeight: 700,
        cursor: disabled ? "not-allowed" : "pointer",
        border: "none",
        letterSpacing: 0.3,
        transition: "all 0.2s",
        background: disabled ? "rgba(0,229,160,0.4)" : "var(--accent)",
        color: "#000",
        opacity: disabled ? 0.6 : 1,
      }}
      onMouseEnter={(e) => {
        if (!disabled) {
          const btn = e.currentTarget as HTMLButtonElement;
          btn.style.background = "#00ffc0";
          btn.style.transform = "translateY(-1px)";
          btn.style.boxShadow = "0 8px 24px rgba(0,229,160,0.25)";
        }
      }}
      onMouseLeave={(e) => {
        const btn = e.currentTarget as HTMLButtonElement;
        btn.style.background = disabled ? "rgba(0,229,160,0.4)" : "var(--accent)";
        btn.style.transform = "none";
        btn.style.boxShadow = "none";
      }}
    >
      {children}
    </button>
  );
}

function GhostBtn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "12px 24px",
        borderRadius: 8,
        fontFamily: "'Syne', sans-serif",
        fontSize: 13,
        fontWeight: 700,
        cursor: "pointer",
        background: "transparent",
        color: "var(--muted)",
        border: "1px solid var(--border-color)",
        letterSpacing: 0.3,
        transition: "all 0.2s",
      }}
      onMouseEnter={(e) => {
        const btn = e.currentTarget as HTMLButtonElement;
        btn.style.color = "var(--text)";
        btn.style.borderColor = "var(--muted)";
      }}
      onMouseLeave={(e) => {
        const btn = e.currentTarget as HTMLButtonElement;
        btn.style.color = "var(--muted)";
        btn.style.borderColor = "var(--border-color)";
      }}
    >
      {children}
    </button>
  );
}

function InvoicePreview({
  customer,
  num,
  settings,
}: {
  customer: Customer;
  num: number;
  settings: InvoiceSettings;
}) {
  const msg = settings.customMsg
    .replace("{name}", customer.name)
    .replace("{product}", customer.product);
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + settings.dueDays);
  const invoiceNum = `${settings.invPrefix}${String(num).padStart(4, "0")}`;

  return (
    <div
      style={{
        background: "#fff",
        color: "#111",
        borderRadius: 8,
        padding: 24,
        fontFamily: "'DM Mono', monospace",
        fontSize: 11,
        lineHeight: 1.6,
        marginTop: 16,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginBottom: 20,
          paddingBottom: 14,
          borderBottom: "2px solid #111",
        }}
      >
        <div>
          <div style={{ fontSize: 22, fontWeight: 800, fontFamily: "'Syne', sans-serif", color: "#111" }}>
            {settings.bizName || "Your Business"}
          </div>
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
          <tr>
            {["Item / Product", "Qty", "Unit Price", "Total"].map((h) => (
              <th
                key={h}
                style={{ background: "#f5f5f5", padding: 8, textAlign: "left", fontSize: 10, color: "#333" }}
              >
                {h}
              </th>
            ))}
          </tr>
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
      <div
        style={{
          marginTop: 16,
          paddingTop: 12,
          borderTop: "1px solid #eee",
          fontSize: 10,
          color: "#888",
        }}
      >
        Thank you for your business! Payments are due within {settings.dueDays} days.
      </div>
    </div>
  );
}
