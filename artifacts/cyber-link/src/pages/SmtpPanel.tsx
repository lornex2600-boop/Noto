import { useState } from "react";
import { Card, CardTitle, CardDesc, Field, Input, Btn, GhostBtn, StatusBadge } from "@/components/ui-kit";

export interface SmtpConfig {
  provider: string;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromName: string;
  fromEmail: string;
}

const PROVIDERS: Record<string, Partial<SmtpConfig> & { label: string; note?: string }> = {
  custom: { label: "Custom SMTP", host: "", port: 587, secure: false },
  gmail: { label: "Gmail / Google Workspace", host: "smtp.gmail.com", port: 587, secure: false, note: "Use App Password (2FA required)" },
  outlook: { label: "Outlook / Hotmail / Office 365", host: "smtp.office365.com", port: 587, secure: false, note: "Use your Microsoft account credentials" },
  yahoo: { label: "Yahoo Mail", host: "smtp.mail.yahoo.com", port: 587, secure: false, note: "Requires App Password" },
  zoho: { label: "Zoho Mail", host: "smtp.zoho.com", port: 587, secure: false },
  protonmail: { label: "ProtonMail Bridge", host: "127.0.0.1", port: 1025, secure: false, note: "Requires ProtonMail Bridge running locally" },
  icloud: { label: "iCloud Mail", host: "smtp.mail.me.com", port: 587, secure: false, note: "Use App-Specific Password" },
  sendgrid: { label: "SendGrid", host: "smtp.sendgrid.net", port: 587, secure: false, note: "Username: apikey | Password: your API key" },
  mailgun: { label: "Mailgun", host: "smtp.mailgun.org", port: 587, secure: false, note: "Use Mailgun SMTP credentials from dashboard" },
  ses: { label: "Amazon SES", host: "email-smtp.us-east-1.amazonaws.com", port: 587, secure: false, note: "Use IAM SMTP credentials; change region as needed" },
  postmark: { label: "Postmark", host: "smtp.postmarkapp.com", port: 587, secure: false, note: "Username & Password: your Server API Token" },
  brevo: { label: "Brevo (Sendinblue)", host: "smtp-relay.brevo.com", port: 587, secure: false, note: "Login = your Brevo email; Password = SMTP key" },
  mailjet: { label: "Mailjet", host: "in-v3.mailjet.com", port: 587, secure: false, note: "Username = API Key, Password = Secret Key" },
  sparkpost: { label: "SparkPost", host: "smtp.sparkpostmail.com", port: 587, secure: false, note: "Username: SMTP_Injection | Password: API key" },
  elastic: { label: "Elastic Email", host: "smtp.elasticemail.com", port: 2525, secure: false },
  socketlabs: { label: "SocketLabs", host: "smtp.socketlabs.com", port: 587, secure: false },
  pepipost: { label: "Netcore/Pepipost", host: "smtp.pepipost.com", port: 587, secure: false },
  smtp2go: { label: "SMTP2GO", host: "mail.smtp2go.com", port: 2525, secure: false },
  mailchimp: { label: "Mailchimp Transactional (Mandrill)", host: "smtp.mandrillapp.com", port: 587, secure: false },
  sendinblue: { label: "Mailtrap (Testing)", host: "sandbox.smtp.mailtrap.io", port: 2525, secure: false, note: "Mailtrap testing sandbox — emails never leave" },
};

interface Props {
  config: SmtpConfig;
  onChange: (c: SmtpConfig) => void;
}

export default function SmtpPanel({ config, onChange }: Props) {
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message?: string; error?: string } | null>(null);

  const selectProvider = (key: string) => {
    const preset = PROVIDERS[key];
    onChange({
      ...config,
      provider: key,
      host: preset.host ?? config.host,
      port: preset.port ?? config.port,
      secure: preset.secure ?? config.secure,
    });
    setTestResult(null);
  };

  const testConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/smtp/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          host: config.host,
          port: config.port,
          secure: config.secure,
          user: config.user,
          pass: config.pass,
        }),
      });
      const data = await res.json() as { ok: boolean; message?: string; error?: string };
      setTestResult(data);
    } catch {
      setTestResult({ ok: false, error: "Network error — API server unreachable" });
    } finally {
      setTesting(false);
    }
  };

  const selected = PROVIDERS[config.provider] || PROVIDERS["custom"];

  return (
    <Card>
      <CardTitle icon="📡">SMTP & Email Delivery Configuration</CardTitle>
      <CardDesc>Select your email provider or enter custom SMTP settings. All major transactional and personal email services supported.</CardDesc>

      <div style={{ marginBottom: 20 }}>
        <label style={labelStyle}>Email Provider</label>
        <select
          value={config.provider}
          onChange={(e) => selectProvider(e.target.value)}
          style={inputStyle}
        >
          {Object.entries(PROVIDERS).map(([key, p]) => (
            <option key={key} value={key}>{p.label}</option>
          ))}
        </select>
        {selected.note && (
          <div style={{ marginTop: 6, fontSize: 11, color: "var(--accent2)", background: "rgba(0,136,255,0.07)", border: "1px solid rgba(0,136,255,0.15)", borderRadius: 6, padding: "6px 10px" }}>
            ℹ {selected.note}
          </div>
        )}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14, marginBottom: 20 }}>
        <Field label="SMTP Host">
          <Input value={config.host} onChange={(v) => onChange({ ...config, host: v })} placeholder="smtp.example.com" />
        </Field>
        <Field label="Port">
          <Input type="number" value={String(config.port)} onChange={(v) => onChange({ ...config, port: parseInt(v) || 587 })} placeholder="587" />
        </Field>
        <Field label="Encryption">
          <select
            value={config.secure ? "ssl" : "tls"}
            onChange={(e) => onChange({ ...config, secure: e.target.value === "ssl", port: e.target.value === "ssl" ? 465 : 587 })}
            style={inputStyle}
          >
            <option value="tls">STARTTLS (port 587)</option>
            <option value="ssl">SSL/TLS (port 465)</option>
            <option value="none">None (port 25)</option>
          </select>
        </Field>
        <Field label="Username / Login">
          <Input value={config.user} onChange={(v) => onChange({ ...config, user: v })} placeholder="you@example.com" />
        </Field>
        <Field label="Password / API Key">
          <Input type="password" value={config.pass} onChange={(v) => onChange({ ...config, pass: v })} placeholder="••••••••••••" />
        </Field>
        <Field label="From Name">
          <Input value={config.fromName} onChange={(v) => onChange({ ...config, fromName: v })} placeholder="Cyber Link Digital" />
        </Field>
        <Field label="From Email">
          <Input type="email" value={config.fromEmail} onChange={(v) => onChange({ ...config, fromEmail: v })} placeholder="billing@yourdomain.com" />
        </Field>
      </div>

      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <Btn onClick={testConnection} disabled={testing} variant="primary">
          {testing ? "⟳ Testing..." : "⚡ Test SMTP Connection"}
        </Btn>
        {testResult && (
          <StatusBadge ok={testResult.ok}>
            {testResult.ok ? testResult.message : testResult.error}
          </StatusBadge>
        )}
      </div>

      <div style={{ marginTop: 24, borderTop: "1px solid var(--border-color)", paddingTop: 20 }}>
        <div style={{ fontSize: 10, letterSpacing: 2, color: "var(--muted)", textTransform: "uppercase", marginBottom: 12 }}>Inboxing Tips</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10 }}>
          {[
            { icon: "🔐", title: "Authenticate Your Domain", desc: "Set up SPF, DKIM and DMARC records — use the Auth tab to check" },
            { icon: "📬", title: "Warm Up Slowly", desc: "Start with 50/day, double weekly. Sudden volume spikes trigger spam filters" },
            { icon: "📝", title: "Plain Text Fallback", desc: "Always include a plain-text version alongside HTML emails" },
            { icon: "🔗", title: "Avoid Spam Triggers", desc: "No ALL CAPS, avoid words like FREE, WIN, CLICK HERE in subjects" },
            { icon: "🏷️", title: "List-Unsubscribe Header", desc: "Add RFC 2369 List-Unsubscribe header to all bulk sends" },
            { icon: "📊", title: "Monitor Reputation", desc: "Check Google Postmaster Tools and Microsoft SNDS regularly" },
          ].map(({ icon, title, desc }) => (
            <div key={title} style={{ background: "var(--surface)", border: "1px solid var(--border-color)", borderRadius: 8, padding: 12 }}>
              <div style={{ fontSize: 16, marginBottom: 6 }}>{icon}</div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>{title}</div>
              <div style={{ fontSize: 11, color: "var(--muted)", lineHeight: 1.5 }}>{desc}</div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

const labelStyle: React.CSSProperties = {
  fontSize: 10,
  letterSpacing: 1,
  color: "var(--muted)",
  textTransform: "uppercase",
  display: "block",
  marginBottom: 6,
};

const inputStyle: React.CSSProperties = {
  background: "var(--surface)",
  border: "1px solid var(--border-color)",
  borderRadius: 7,
  padding: "10px 14px",
  color: "var(--text)",
  fontFamily: "'DM Mono', monospace",
  fontSize: 13,
  outline: "none",
  width: "100%",
};
