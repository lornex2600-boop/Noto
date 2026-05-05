import { useState } from "react";
import { Card, CardTitle, CardDesc, Btn, StatusBadge, Divider, Tag, Label } from "@/components/ui-kit";

export interface SmtpConfig {
  provider: string; host: string; port: number; secure: boolean;
  user: string; pass: string; fromName: string; fromEmail: string;
}

const PROVIDERS: Record<string, Partial<SmtpConfig> & { label: string; category: string; note?: string }> = {
  custom:      { label: "Custom SMTP",                    category: "Custom",       host: "",                                    port: 587, secure: false },
  gmail:       { label: "Gmail / Google Workspace",       category: "Personal",     host: "smtp.gmail.com",                      port: 587, secure: false, note: "Use an App Password (requires 2FA)" },
  outlook:     { label: "Outlook / Office 365",           category: "Personal",     host: "smtp.office365.com",                  port: 587, secure: false, note: "Use your Microsoft credentials" },
  yahoo:       { label: "Yahoo Mail",                     category: "Personal",     host: "smtp.mail.yahoo.com",                 port: 587, secure: false, note: "Requires App Password" },
  icloud:      { label: "iCloud Mail",                    category: "Personal",     host: "smtp.mail.me.com",                    port: 587, secure: false, note: "Use App-Specific Password" },
  zoho:        { label: "Zoho Mail",                      category: "Personal",     host: "smtp.zoho.com",                       port: 587, secure: false },
  protonmail:  { label: "ProtonMail Bridge",              category: "Personal",     host: "127.0.0.1",                           port: 1025, secure: false, note: "Requires ProtonMail Bridge app running locally" },
  sendgrid:    { label: "SendGrid",                       category: "Transactional",host: "smtp.sendgrid.net",                   port: 587, secure: false, note: "Username: apikey | Password: your API key" },
  mailgun:     { label: "Mailgun",                        category: "Transactional",host: "smtp.mailgun.org",                    port: 587, secure: false },
  ses:         { label: "Amazon SES",                     category: "Transactional",host: "email-smtp.us-east-1.amazonaws.com",  port: 587, secure: false, note: "Use IAM SMTP credentials; adjust region as needed" },
  postmark:    { label: "Postmark",                       category: "Transactional",host: "smtp.postmarkapp.com",                port: 587, secure: false, note: "Username & Password: your Server Token" },
  brevo:       { label: "Brevo (Sendinblue)",             category: "Transactional",host: "smtp-relay.brevo.com",                port: 587, secure: false, note: "Login = your Brevo email; Password = SMTP key" },
  mailjet:     { label: "Mailjet",                        category: "Transactional",host: "in-v3.mailjet.com",                   port: 587, secure: false, note: "Username = API Key, Password = Secret Key" },
  sparkpost:   { label: "SparkPost",                      category: "Transactional",host: "smtp.sparkpostmail.com",              port: 587, secure: false },
  elastic:     { label: "Elastic Email",                  category: "Transactional",host: "smtp.elasticemail.com",               port: 2525, secure: false },
  smtp2go:     { label: "SMTP2GO",                        category: "Transactional",host: "mail.smtp2go.com",                    port: 2525, secure: false },
  socketlabs:  { label: "SocketLabs",                     category: "Transactional",host: "smtp.socketlabs.com",                 port: 587, secure: false },
  mandrill:    { label: "Mandrill (Mailchimp)",            category: "Transactional",host: "smtp.mandrillapp.com",                port: 587, secure: false },
  mailtrap:    { label: "Mailtrap (Testing Sandbox)",     category: "Testing",      host: "sandbox.smtp.mailtrap.io",            port: 2525, secure: false, note: "Emails captured in sandbox — never delivered to real inboxes" },
};

const CATEGORIES = ["Custom", "Personal", "Transactional", "Testing"];

interface Props { config: SmtpConfig; onChange: (c: SmtpConfig) => void; }

export default function SmtpPanel({ config, onChange }: Props) {
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message?: string; error?: string } | null>(null);
  const [openCat, setOpenCat] = useState<string | null>("Transactional");

  const selectProvider = (key: string) => {
    const p = PROVIDERS[key];
    onChange({ ...config, provider: key, host: p.host ?? config.host, port: p.port ?? config.port, secure: p.secure ?? config.secure });
    setResult(null);
  };

  const test = async () => {
    setTesting(true); setResult(null);
    try {
      const res = await fetch("/api/smtp/test", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ host: config.host, port: config.port, secure: config.secure, user: config.user, pass: config.pass }),
      });
      setResult(await res.json() as { ok: boolean; message?: string; error?: string });
    } catch { setResult({ ok: false, error: "Network error — API unreachable" }); }
    finally { setTesting(false); }
  };

  const sel = PROVIDERS[config.provider] || PROVIDERS["custom"];

  return (
    <>
      <Card>
        <CardTitle icon="◈">SMTP Provider Selection</CardTitle>
        <CardDesc>Choose your email delivery provider. Settings are pre-filled automatically.</CardDesc>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {CATEGORIES.map(cat => (
            <div key={cat} style={{ border: "1px solid var(--border)", borderRadius: 3, overflow: "hidden" }}>
              <button
                onClick={() => setOpenCat(openCat === cat ? null : cat)}
                style={{ width: "100%", padding: "10px 14px", background: openCat === cat ? "rgba(229,53,53,0.06)" : "var(--surface)", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", color: openCat === cat ? "var(--white)" : "var(--text2)" }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontSize: 10, letterSpacing: 1.5, fontFamily: "'DM Mono', monospace" }}>{cat.toUpperCase()}</span>
                  <Tag color="dim">{Object.values(PROVIDERS).filter(p => p.category === cat).length} providers</Tag>
                </div>
                <span style={{ fontSize: 10, color: "var(--text3)" }}>{openCat === cat ? "▲" : "▼"}</span>
              </button>
              {openCat === cat && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 1, background: "var(--border)" }}>
                  {Object.entries(PROVIDERS).filter(([, p]) => p.category === cat).map(([key, p]) => (
                    <button key={key} onClick={() => selectProvider(key)}
                      style={{ padding: "10px 14px", background: config.provider === key ? "rgba(229,53,53,0.08)" : "var(--card)", border: config.provider === key ? "none" : "none", borderLeft: config.provider === key ? "2px solid var(--red)" : "2px solid transparent", cursor: "pointer", textAlign: "left", color: config.provider === key ? "var(--white)" : "var(--text2)", fontSize: 12, fontFamily: "'Inter', sans-serif", transition: "all 0.1s" }}>
                      {p.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {sel.note && (
          <div style={{ marginTop: 14, background: "rgba(59,130,246,0.06)", border: "1px solid rgba(59,130,246,0.15)", borderLeft: "2px solid var(--blue)", borderRadius: 3, padding: "10px 14px", fontSize: 11, color: "var(--blue)", fontFamily: "'DM Mono', monospace" }}>
            ℹ {sel.note}
          </div>
        )}
      </Card>

      <Card>
        <CardTitle icon="◉">SMTP Connection Settings</CardTitle>
        <CardDesc>Configure your server credentials. All fields support both standard and custom values.</CardDesc>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14, marginBottom: 20 }}>
          {[
            { label: "SMTP Host", key: "host", ph: "smtp.example.com" },
            { label: "Port", key: "port", ph: "587", type: "number" },
            { label: "Username / Login", key: "user", ph: "you@example.com" },
            { label: "Password / API Key", key: "pass", ph: "••••••••••••", type: "password" },
            { label: "From Name", key: "fromName", ph: "Cyber Link Digital" },
            { label: "From Email", key: "fromEmail", ph: "billing@yourdomain.com", type: "email" },
          ].map(({ label, key, ph, type }) => (
            <FieldRaw key={key} label={label}>
              <input type={type || "text"} placeholder={ph} value={String((config as Record<string, unknown>)[key])} onChange={e => onChange({ ...config, [key]: type === "number" ? parseInt(e.target.value) || 587 : e.target.value })} className="input-pro" />
            </FieldRaw>
          ))}
          <FieldRaw label="Encryption">
            <select value={config.secure ? "ssl" : "starttls"} onChange={e => { const ssl = e.target.value === "ssl"; onChange({ ...config, secure: ssl, port: ssl ? 465 : 587 }); }} className="input-pro" style={{ cursor: "pointer" }}>
              <option value="starttls">STARTTLS (port 587)</option>
              <option value="ssl">SSL / TLS (port 465)</option>
              <option value="none">None (port 25)</option>
            </select>
          </FieldRaw>
        </div>

        <Divider />

        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <Btn onClick={test} disabled={testing} variant="primary">
            {testing ? "⟳ TESTING CONNECTION..." : "▶ TEST SMTP CONNECTION"}
          </Btn>
          {result && <StatusBadge ok={result.ok}>{result.ok ? result.message : result.error}</StatusBadge>}
        </div>
      </Card>

      <Card>
        <CardTitle icon="▲">Inbox Delivery Best Practices</CardTitle>
        <CardDesc>Follow these guidelines to maximize deliverability and avoid spam folders.</CardDesc>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
          {[
            { code: "01", title: "Authenticate Your Domain", desc: "Configure SPF, DKIM, and DMARC — check the Auth & DNS tab.", risk: "CRITICAL" },
            { code: "02", title: "Warm Up Your IP", desc: "Start at 50 emails/day, doubling weekly. Sudden volume spikes trigger filters.", risk: "HIGH" },
            { code: "03", title: "Plain Text Fallback", desc: "Always include a plain-text version alongside HTML content.", risk: "MEDIUM" },
            { code: "04", title: "Avoid Spam Triggers", desc: "No ALL CAPS subjects, no FREE / WIN / CLICK HERE keywords.", risk: "HIGH" },
            { code: "05", title: "List-Unsubscribe Header", desc: "Add RFC 2369 List-Unsubscribe header to all bulk sends.", risk: "MEDIUM" },
            { code: "06", title: "Monitor Reputation", desc: "Use Google Postmaster Tools and Microsoft SNDS regularly.", risk: "MEDIUM" },
          ].map(({ code, title, desc, risk }) => (
            <div key={code} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 3, padding: "14px 16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span style={{ fontSize: 9, color: "var(--text3)", fontFamily: "'DM Mono', monospace" }}>{code}</span>
                <Tag color={risk === "CRITICAL" ? "red" : risk === "HIGH" ? "amber" : "dim"}>{risk}</Tag>
              </div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 12, fontWeight: 700, marginBottom: 5 }}>{title}</div>
              <div style={{ fontSize: 11, color: "var(--text2)", lineHeight: 1.6 }}>{desc}</div>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}

function FieldRaw({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <label style={{ fontSize: 9, letterSpacing: 1.5, color: "var(--text3)", textTransform: "uppercase", fontFamily: "'DM Mono', monospace" }}>{label}</label>
      {children}
    </div>
  );
}
