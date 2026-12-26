# HireTriage — Waitlist Landing Page

Static landing page for **HireTriage — Stop AI Hiring Fraud Before It Wastes Recruiter Time**, published on GitHub Pages.

Live: https://dodonohue.github.io/hiretriage-waitlist/

The page uses the same palette as the TetherWall waitlist: white and slate backgrounds, near-black navy text (`#0F172A`), and emerald green accents (`#10B981` / `#059669`), with the Inter font.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Nav, hero + triage queue preview, problem stats, how it works, compliance, pricing, waitlist form, footer |
| `styles.css` | TetherWall light green & near-black styling, plus HireTriage sections |
| `script.js` | Validation, submission, confirmation, mobile menu |
| `favicon.svg` | Green funnel mark |
| `google-apps-script/Code.gs` | Apps Script Web App that writes signups into the **HireTriage Waitlist** sheet |
| `.nojekyll` | Serve files as-is on GitHub Pages |

## Connect the waitlist form to Google Sheets

Sheet: **HireTriage Waitlist** — https://docs.google.com/spreadsheets/d/1dgp2WBIM9n36NGeHmLp6R10qodFzw1q8-EwXpEe-eZo/edit

Until `APPS_SCRIPT_URL` in `script.js` is set, signups are stored only in the visitor's browser (preview mode).

1. Open the sheet → **Extensions → Apps Script**. Replace the placeholder code with `google-apps-script/Code.gs` and click **Save**.
2. **Deploy → New deployment → Web app**. *Execute as:* **Me**. *Who has access:* **Anyone**. Authorize, then copy the **Web app URL** (ends in `/exec`).
3. Paste that URL into `APPS_SCRIPT_URL` at the top of `script.js`, then commit and push.

Each row: `Timestamp`, `Name`, `Work Email`, `Company`, `Current ATS`, `Shadow Mode Audit`, `Source`. Duplicate emails are skipped. There is **no honeypot field**, because browser autofill can fill hidden fields and silently drop real signups. Values starting with `=`, `+`, `-`, or `@` are escaped to prevent formula injection.

The form posts `application/x-www-form-urlencoded` (`name`, `email`, `company`, `ats`, `shadow_audit`, `source`, `page`, `submittedAt`) so the browser does not send a CORS preflight, which Apps Script cannot answer.

If you edit `Code.gs` later, redeploy with **Deploy → Manage deployments → Edit → Version: New version** so the `/exec` URL stays the same.
