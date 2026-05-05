import zipfile, os

files = [
    ("artifacts/cyber-link/src/index.css",                    "src/index.css"),
    ("artifacts/cyber-link/src/main.tsx",                     "src/main.tsx"),
    ("artifacts/cyber-link/src/components/ui-kit.tsx",        "src/components/ui-kit.tsx"),
    ("artifacts/cyber-link/src/pages/BulkInvoiceSender.tsx",  "src/pages/BulkInvoiceSender.tsx"),
    ("artifacts/cyber-link/src/pages/SmtpPanel.tsx",          "src/pages/SmtpPanel.tsx"),
    ("artifacts/cyber-link/src/pages/AuthPanel.tsx",          "src/pages/AuthPanel.tsx"),
    ("artifacts/cyber-link/src/pages/VerifierPanel.tsx",      "src/pages/VerifierPanel.tsx"),
    ("artifacts/cyber-link/src/pages/DeliveryPanel.tsx",      "src/pages/DeliveryPanel.tsx"),
    ("artifacts/cyber-link/package.json",                     "package.json"),
    ("artifacts/cyber-link/vite.config.ts",                   "vite.config.ts"),
    ("artifacts/cyber-link/tsconfig.json",                    "tsconfig.json"),
    ("artifacts/api-server/src/routes/index.ts",              "api-server/routes/index.ts"),
]

readme = """# Cyber Link — Bulk Invoice Sender
## Source Code Package for AI Modification

A React + Vite web app for bulk invoice sending with a dark red/black professional theme.

---

## Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS v4
- **Fonts**: Syne (headings), DM Mono (data/code), Inter (body)
- **Backend**: Express.js API server
- **DNS**: Node `dns` module for live lookups
- **Email testing**: Nodemailer

---

## File Map

| File | Purpose |
|------|---------|
| src/index.css | All CSS variables, global styles, card-pro/input-pro utility classes |
| src/main.tsx | React entry point |
| src/components/ui-kit.tsx | Shared component library |
| src/pages/BulkInvoiceSender.tsx | Main page: tab nav, CSV upload, customer table, invoice settings, send flow |
| src/pages/SmtpPanel.tsx | SMTP config with 18+ provider presets grouped by category accordion |
| src/pages/AuthPanel.tsx | Domain DNS checker: SPF / DKIM / DMARC / MX with scoring |
| src/pages/VerifierPanel.tsx | Email verifier: format, MX, disposable detection, domain age |
| src/pages/DeliveryPanel.tsx | Live send log, spam score analyser, delivery stats |
| api-server/routes/index.ts | Express routes: /api/smtp/test, /api/email/verify, /api/domain/auth |

---

## Design Tokens (defined in src/index.css)

Variable      | Value     | Usage
--bg          | #000000   | Page background
--surface     | #080808   | Input / secondary backgrounds
--card        | #0d0d0d   | Card backgrounds
--border      | #1c1c1c   | Default borders
--border2     | #272727   | Hover borders
--red         | #e53535   | Primary accent: buttons, active tabs, highlights
--green       | #22c55e   | Success states
--amber       | #f59e0b   | Warning states
--blue        | #3b82f6   | Info states
--text        | #f0f0f0   | Primary text
--text2       | #888888   | Muted text
--text3       | #444444   | Faint labels / dividers

---

## UI Kit Components (src/components/ui-kit.tsx)

Card          -- Dark card with 2px red top-left accent bar, hover border glow
CardTitle     -- Icon box + Syne bold heading row  (prop: icon, danger)
CardDesc      -- Left-bordered muted description under title
Btn           -- Button  (variant: "primary" | "ghost" | "danger", size: "sm"|"md")
Tag           -- Inline badge  (color: "red"|"green"|"amber"|"blue"|"dim")
StatBox       -- Metric tile with label, large value, optional accent color
ProgressBar   -- Flat 3px bar  (color: "red"|"green"|"amber"|"blue")
StatusBadge   -- Green/red pill with dot indicator  (prop: ok: boolean)
Divider       -- Horizontal rule with optional centered label
Label         -- 9px uppercase monospace label
Field         -- Form field wrapper with label (prop: full, mono)
Input         -- Controlled text input matching design system

---

## Tab Structure (BulkInvoiceSender.tsx)

Tab 1 BULK SEND    -- CSV upload, customer table, invoice settings, send button + live progress
Tab 2 SMTP CONFIG  -- Provider accordion (Custom/Personal/Transactional/Testing), credentials, connection test
Tab 3 AUTH & DNS   -- Domain input, 0-100 score, SPF/DKIM/DMARC/MX row details, quick-copy fix records
Tab 4 EMAIL VERIFY -- Single email or bulk-paste mode, format/MX/disposable/age checks, export CSV
Tab 5 DELIVERY     -- Sub-tabs: Live Log / Spam Check / Statistics

---

## API Routes (api-server/routes/index.ts)

POST /api/smtp/test
  Body: { host, port, secure, user, pass }
  Returns: { ok: boolean, message?, error? }

POST /api/email/verify
  Body: { email }
  Returns: { ok: boolean, result: { email, formatValid, mxValid, mxRecords,
             isDisposable, domainAge, score, verdict, details[] } }

GET /api/domain/auth?domain=example.com
  Returns: { ok, domain, score, spf, dkim, dmarc, mx }

---

## Modification Tips for AI

1. To change the accent color from red to another color, update --red in src/index.css
   and search-replace "var(--red)" across all files.

2. To add a new tab, add an entry to the TABS array in BulkInvoiceSender.tsx
   and create a new Panel component in src/pages/.

3. To add a new UI component, add it to src/components/ui-kit.tsx following
   the existing inline-style pattern (no Tailwind classes inside components).

4. card-pro and input-pro are CSS classes defined in index.css — apply them
   directly as className strings. All other styling uses inline React styles.

5. The Syne font is used for all headings/numbers (fontFamily: "'Syne', sans-serif").
   DM Mono is used for all data, codes, monospace fields.
"""

with zipfile.ZipFile("cyber-link-source.zip", "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("README.md", readme)
    for src, dest in files:
        if os.path.exists(src):
            z.write(src, dest)
            print(f"  + {dest}")
        else:
            print(f"  MISSING: {src}")

size = os.path.getsize("cyber-link-source.zip")
print(f"\nDone. {size/1024:.1f} KB — {len(files)+1} files")
