import React from "react";

/* ── Card ── */
export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`card-pro animate-fade-up ${className ?? ""}`}>
      {children}
    </div>
  );
}

/* ── Section heading ── */
export function CardTitle({ icon, children, danger }: { icon: string; children: React.ReactNode; danger?: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
      <div style={{
        width: 30, height: 30, borderRadius: 3,
        background: danger ? "rgba(229,53,53,0.12)" : "rgba(255,255,255,0.05)",
        border: `1px solid ${danger ? "rgba(229,53,53,0.25)" : "var(--border)"}`,
        display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14,
      }}>
        {icon}
      </div>
      <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 700, letterSpacing: "-0.2px" }}>
        {children}
      </div>
    </div>
  );
}

export function CardDesc({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ fontSize: 12, color: "var(--text2)", marginBottom: 22, lineHeight: 1.6, marginTop: 6, borderLeft: "2px solid var(--border)", paddingLeft: 10 }}>
      {children}
    </div>
  );
}

/* ── Field ── */
export function Field({ label, children, full, mono }: { label: string; children: React.ReactNode; full?: boolean; mono?: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5, gridColumn: full ? "1 / -1" : undefined }}>
      <label style={{
        fontSize: 9, letterSpacing: 1.5, color: "var(--text3)", textTransform: "uppercase",
        fontFamily: mono ? "'DM Mono', monospace" : "inherit",
      }}>
        {label}
      </label>
      {children}
    </div>
  );
}

/* ── Input ── */
export function Input({ value, onChange, placeholder, type = "text" }: {
  value: string; onChange: (v: string) => void; placeholder?: string; type?: string;
}) {
  const [f, setF] = React.useState(false);
  return (
    <input
      type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
      onFocus={() => setF(true)} onBlur={() => setF(false)}
      style={{
        background: "var(--surface)", border: `1px solid ${f ? "var(--red)" : "var(--border)"}`,
        borderRadius: 3, padding: "10px 12px", color: "var(--text)",
        fontFamily: "'DM Mono', monospace", fontSize: 12, outline: "none", width: "100%",
        transition: "border-color 0.15s",
      }}
    />
  );
}

/* ── Button ── */
export function Btn({ onClick, disabled, children, variant = "primary", size = "md" }: {
  onClick: () => void; disabled?: boolean; children: React.ReactNode;
  variant?: "primary" | "ghost" | "danger"; size?: "sm" | "md";
}) {
  const [h, setH] = React.useState(false);
  const pad = size === "sm" ? "7px 14px" : "10px 20px";
  const fs = size === "sm" ? 11 : 12;

  const styles: Record<string, React.CSSProperties> = {
    primary: {
      background: disabled ? "#1a0a0a" : h ? "#ff4444" : "var(--red)",
      color: disabled ? "var(--text3)" : "#000",
      border: "none",
      transform: h && !disabled ? "translateY(-1px)" : "none",
      boxShadow: h && !disabled ? "0 4px 20px rgba(229,53,53,0.35)" : "none",
    },
    ghost: {
      background: "transparent",
      color: h ? "var(--text)" : "var(--text2)",
      border: `1px solid ${h ? "var(--border2)" : "var(--border)"}`,
    },
    danger: {
      background: h ? "rgba(229,53,53,0.18)" : "rgba(229,53,53,0.08)",
      color: "var(--red)",
      border: "1px solid rgba(229,53,53,0.3)",
    },
  };

  return (
    <button
      onClick={onClick} disabled={disabled}
      onMouseEnter={() => !disabled && setH(true)}
      onMouseLeave={() => setH(false)}
      style={{
        display: "inline-flex", alignItems: "center", gap: 7, padding: pad,
        borderRadius: 3, fontFamily: "'Syne', sans-serif", fontSize: fs, fontWeight: 700,
        cursor: disabled ? "not-allowed" : "pointer", letterSpacing: 0.3,
        transition: "all 0.15s", opacity: disabled ? 0.4 : 1,
        ...styles[variant],
      }}
    >
      {children}
    </button>
  );
}

export function GhostBtn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return <Btn onClick={onClick} variant="ghost">{children}</Btn>;
}

/* ── Status badge ── */
export function StatusBadge({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 6, padding: "7px 12px", borderRadius: 3,
      fontSize: 11, fontFamily: "'DM Mono', monospace",
      background: ok ? "rgba(34,197,94,0.08)" : "rgba(229,53,53,0.08)",
      color: ok ? "var(--green)" : "var(--red)",
      border: `1px solid ${ok ? "rgba(34,197,94,0.2)" : "rgba(229,53,53,0.2)"}`,
    }}>
      <span style={{ fontSize: 9 }}>{ok ? "●" : "●"}</span>{children}
    </span>
  );
}

/* ── Tag ── */
export function Tag({ color = "red", children }: { color?: "red" | "green" | "amber" | "blue" | "dim"; children: React.ReactNode }) {
  const map = {
    red:   { bg: "rgba(229,53,53,0.1)",   color: "var(--red)",   border: "rgba(229,53,53,0.2)" },
    green: { bg: "rgba(34,197,94,0.1)",   color: "var(--green)", border: "rgba(34,197,94,0.2)" },
    amber: { bg: "rgba(245,158,11,0.1)",  color: "var(--amber)", border: "rgba(245,158,11,0.2)" },
    blue:  { bg: "rgba(59,130,246,0.1)",  color: "var(--blue)",  border: "rgba(59,130,246,0.2)" },
    dim:   { bg: "rgba(255,255,255,0.04)", color: "var(--text2)", border: "var(--border)" },
  };
  const s = map[color];
  return (
    <span style={{ display: "inline-flex", alignItems: "center", padding: "3px 8px", borderRadius: 2, fontSize: 10, fontFamily: "'DM Mono', monospace", letterSpacing: 0.5, background: s.bg, color: s.color, border: `1px solid ${s.border}` }}>
      {children}
    </span>
  );
}

/* ── Divider ── */
export function Divider({ label }: { label?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "20px 0" }}>
      <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
      {label && <span style={{ fontSize: 9, letterSpacing: 2, color: "var(--text3)", textTransform: "uppercase" }}>{label}</span>}
      <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
    </div>
  );
}

/* ── Stat box ── */
export function StatBox({ label, value, sub, accent }: { label: string; value: React.ReactNode; sub?: string; accent?: "red" | "green" | "amber" | "blue" }) {
  const colors = { red: "var(--red)", green: "var(--green)", amber: "var(--amber)", blue: "var(--blue)" };
  return (
    <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 3, padding: "14px 16px" }}>
      <div style={{ fontSize: 9, letterSpacing: 2, color: "var(--text3)", textTransform: "uppercase", marginBottom: 8 }}>{label}</div>
      <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 28, fontWeight: 800, lineHeight: 1, color: accent ? colors[accent] : "var(--white)" }}>
        {value}
      </div>
      {sub && <div style={{ fontSize: 10, color: "var(--text2)", marginTop: 5 }}>{sub}</div>}
    </div>
  );
}

/* ── Progress bar ── */
export function ProgressBar({ value, color = "red" }: { value: number; color?: "red" | "green" | "amber" | "blue" }) {
  const colors = { red: "var(--red)", green: "var(--green)", amber: "var(--amber)", blue: "var(--blue)" };
  return (
    <div style={{ height: 3, background: "var(--surface)", borderRadius: 0, overflow: "hidden" }}>
      <div style={{ height: "100%", width: `${Math.min(100, value)}%`, background: colors[color], transition: "width 0.4s ease" }} />
    </div>
  );
}

/* ── Label ── */
export function Label({ children }: { children: React.ReactNode }) {
  return <span style={{ fontSize: 9, letterSpacing: 2, color: "var(--text3)", textTransform: "uppercase", fontFamily: "'DM Mono', monospace" }}>{children}</span>;
}
