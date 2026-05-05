import React from "react";

export function Card({ children }: { children: React.ReactNode }) {
  const [hovered, setHovered] = React.useState(false);
  return (
    <div
      className="animate-fade-up"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: "var(--card)",
        border: `1px solid ${hovered ? "rgba(0,229,160,0.2)" : "var(--border-color)"}`,
        borderRadius: 12,
        padding: 28,
        marginBottom: 20,
        transition: "border-color 0.2s",
      }}
    >
      {children}
    </div>
  );
}

export function CardTitle({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 700, marginBottom: 6, display: "flex", alignItems: "center", gap: 10 }}>
      <div style={{ width: 28, height: 28, borderRadius: 7, background: "rgba(0,229,160,0.1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>
        {icon}
      </div>
      {children}
    </div>
  );
}

export function CardDesc({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 20, lineHeight: 1.5 }}>{children}</div>;
}

export function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, gridColumn: full ? "1 / -1" : undefined }}>
      <label style={{ fontSize: 10, letterSpacing: 1, color: "var(--muted)", textTransform: "uppercase" }}>{label}</label>
      {children}
    </div>
  );
}

export function Input({ value, onChange, placeholder, type = "text" }: {
  value: string; onChange: (v: string) => void; placeholder?: string; type?: string;
}) {
  const [focused, setFocused] = React.useState(false);
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{
        background: "var(--surface)", border: `1px solid ${focused ? "var(--accent)" : "var(--border-color)"}`,
        borderRadius: 7, padding: "10px 14px", color: "var(--text)",
        fontFamily: "'DM Mono', monospace", fontSize: 13, outline: "none", width: "100%", transition: "border-color 0.2s",
      }}
    />
  );
}

export function Btn({ onClick, disabled, children, variant = "primary" }: {
  onClick: () => void; disabled?: boolean; children: React.ReactNode; variant?: "primary" | "ghost";
}) {
  const [hovered, setHovered] = React.useState(false);
  const isPrimary = variant === "primary";
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      onMouseEnter={() => !disabled && setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: "inline-flex", alignItems: "center", gap: 8, padding: "11px 22px", borderRadius: 8,
        fontFamily: "'Syne', sans-serif", fontSize: 13, fontWeight: 700, cursor: disabled ? "not-allowed" : "pointer",
        letterSpacing: 0.3, transition: "all 0.2s",
        ...(isPrimary ? {
          background: disabled ? "rgba(0,229,160,0.4)" : hovered ? "#00ffc0" : "var(--accent)",
          color: "#000", border: "none",
          transform: hovered && !disabled ? "translateY(-1px)" : "none",
          boxShadow: hovered && !disabled ? "0 8px 24px rgba(0,229,160,0.25)" : "none",
          opacity: disabled ? 0.6 : 1,
        } : {
          background: "transparent", color: hovered ? "var(--text)" : "var(--muted)",
          border: `1px solid ${hovered ? "var(--muted)" : "var(--border-color)"}`,
        }),
      }}
    >
      {children}
    </button>
  );
}

export function GhostBtn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return <Btn onClick={onClick} variant="ghost">{children}</Btn>;
}

export function StatusBadge({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 8, fontSize: 12,
      background: ok ? "rgba(0,229,160,0.1)" : "rgba(255,107,53,0.1)",
      color: ok ? "var(--accent)" : "var(--warn)",
      border: `1px solid ${ok ? "rgba(0,229,160,0.25)" : "rgba(255,107,53,0.25)"}`,
    }}>
      {ok ? "✓" : "✗"} {children}
    </span>
  );
}
