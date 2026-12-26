# Fraud Checker by Syeds Enterprises

**A calm, mobile-first, rules-based scam & fraud shield built in India — across 7 checkers and 14 Indian languages (including Urdu RTL).**  
Deterministic rules decide the verdict, score, and quoted evidence; optional Google Gemini AI explains that evidence in plain language without ever overriding verdicts or storing user inputs.

- **Live URL:** [https://fraud.syedsenterprises.org](https://fraud.syedsenterprises.org)
- **Upcoming Security Suite Home:** `https://security.syedsenterprises.org`
- **Operator:** Syeds Enterprises (Syed Shahed, Founder · Hyderabad, India · [founder@syedsenterprises.org](mailto:founder@syedsenterprises.org))
- **Code License:** [MIT License](./LICENSE) *(source code is MIT; brand, names, shield mark, and hosted service remain reserved by Syeds Enterprises)*

> **Honesty Pledge:** Fraud Checker never claims any message, link, caller, app, or UPI ID is guaranteed safe, never asks for or stores government ID numbers (Aadhaar, PAN, passport, voter ID, driving licence), and marks unconfigured external lookups honestly as **not checked** rather than clean.

---

## Screenshots

| Desktop Checker (`1280×800`) | Mobile Verdict (`390×844`) |
| --- | --- |
| ![Fraud Checker desktop home view](docs/screenshots/desktop-checker.png) | ![Fraud Checker mobile STOP verdict view](docs/screenshots/mobile-verdict.png) |

---

## Features & 7 Checkers

1. **Message / Social (100% on-device):** English & Hinglish scam heuristics with negation awareness (genuine bank alerts warning *"Do not share this OTP"* score `0` `LOOKS OK`, while OTP requests force a Hard-rule `STOP` at `90/100+`). Includes non-silent auto-detect routing suggestions for lone URLs, UPI IDs, and phone numbers.
2. **Website Intelligence (SSRF-hardened server route):** Inspects URL structure, Indian brand impersonation & typosquatting, hop-by-hop redirects (up to 5 hops), TLS certificates, RDAP domain registration age, DNS records, HTML credential forms (without executing JavaScript), and optional Google Safe Browsing v4. Shortened URLs and failed RDAP lookups are floored at `CAUTION` — never green.
3. **App Checker (100% on-device):** Verifies Google Play and Apple App Store domain authenticity (fake store look-alikes force `STOP`), parses package/bundle IDs, flags brand impersonation, detects dangerous permission combinations (`SMS + Accessibility`, `Overlay + Accessibility`, `Device Admin`, `Install unknown apps`), remote-access tools, predatory loan-app patterns, and APK installs sent by strangers (`STOP`).
4. **Call Checker (100% on-device):** Combines guided yes/no hard-STOP triggers (OTP/PIN request, remote-access/screen-share, digital-arrest threats, safe-account transfers), message-engine transcript checks, Indian numbering format context (`+91` mobile, STD landline, `140` telemarketing, `160` service, international), and immediate `1930` + Sanchar Saathi (Chakshu) steps.
5. **UPI / QR Checker (100% on-device):** Decodes QR images locally via `<canvas>` + `jsQR` (no image leaves the browser), previews `pa` (payee address), `pn` (payee name), `am` (amount), and `tn` (note) **before** showing any verdict, flags note/amount mismatches and collect-request traps, marks refund/prize/job/loan payment prompts `STOP`, keeps bare UPI IDs `CAUTION` (`25/100`), and routes website QR codes to Website Intelligence.
6. **Screenshot Checker (explicit consent gate):** Local image preview with magic-byte validation (`PNG`/`JPEG`/`WEBP`). Only after the user ticks an explicit consent checkbox does `/api/check-screenshot` call Gemini Vision to extract visible text in memory (never stored), then pipes extracted text + URLs through the deterministic rule engines. Includes a manual paste fallback when no API key is configured.
7. **Privacy Shield:**
   - **Incident Mode (*"I already shared / clicked / paid"*):** Ordered recovery checklists per incident type (`1930` and bank freeze first whenever money or credentials are involved).
   - **Password Exposure (k-anonymity):** Hashes passwords with SHA-1 in the browser and sends **only the first 5 hex characters** to the Pwned Passwords range API, plus local strength scoring.
   - **Email Exposure:** Format & disposable-domain checks plus optional Have I Been Pwned v3 server adapter (`not checked` when unconfigured).
   - **Phone Safety, Govt-ID Official Guides (zero ID inputs), & Local Digital Footprint Links.**
8. **Accessibility, PWA & Trust Layer:**
   - **Elder Mode** (larger text, bigger touch targets, high contrast, concise top-3 steps) and **`speechSynthesis` Read-Aloud** with per-language BCP-47 voice detection.
   - **Installable PWA** (`manifest.webmanifest`, generated shield icons, app-shell service worker with honest offline notices).
   - **Trust, DPDP Compliance & Scam Guides:** `/about`, `/privacy` (DPDP Act 2023 aligned), `/data-rights` (one-click local preference & cache clear with live proof), `/terms`, `/disclaimer`, `/grievance`, `/contact`, `/refund`, 4 answer-first scam guides (`/guides/*`), `/sitemap.xml`, `/robots.txt`, `/llms.txt`, and validated Schema.org JSON-LD.

---

## 14 Supported Languages

Core UI strings, verdicts, localised privacy summaries, redacted WhatsApp/copy share summaries, read-aloud BCP-47 tags, and optional Gemini explanations work across **14 languages** (persistable locally in browser state only):

| Language | Native Label | Direction |
| --- | --- | --- |
| English | English | LTR |
| Hinglish (Roman Hindi) | Hinglish | LTR |
| Hindi | हिन्दी | LTR |
| Bengali | বাংলা | LTR |
| Telugu | తెలుగు | LTR |
| Marathi | मराठी | LTR |
| Tamil | தமிழ் | LTR |
| Urdu | اردو | **RTL (`dir="rtl"`)** |
| Gujarati | ગુજરાતી | LTR |
| Kannada | ಕನ್ನಡ | LTR |
| Malayalam | മലയാളം | LTR |
| Punjabi | ਪੰਜਾਬੀ | LTR |
| Odia | ଓଡ଼ିଆ | LTR |
| Assamese | অসমীয়া | LTR |

*Honest scope note:* Core UI and AI explanations support all 14 languages above; rule-engine evidence titles remain in English with localised guidance lines. Remaining scheduled Indian languages are on the roadmap and are not claimed yet.

---

## Architecture: Rules Decide, Gemini Explains

```mermaid
flowchart TD
    U["User Input (Text / URL / App / Call / UPI-QR / Screenshot / Privacy)"]
    RE["Deterministic Rule Engine (src/lib/engine/)"]
    WS["SSRF-Hardened Website Route (/api/check-website)"]
    VS["Consent-Gated Vision OCR (/api/check-screenshot)"]
    RR["RiskReport (Verdict: STOP | CAUTION | LOOKS_OK, Score 0-100, Quoted Evidence)"]
    UI["14-Language UI + Elder Mode + Read-Aloud + Safe Share Summary"]
    EX["Optional Gemini Explain (/api/explain, gemini-3.5-flash-lite)"]

    U -->|"On-device: Message, App, Call, UPI/jsQR, Privacy"| RE
    U -->|"Submitted URL"| WS --> RE
    U -->|"Explicit consent checkbox"| VS -->|"Extracted text only (no storage)"| RE
    RE --> RR
    RR --> UI
    RR -->|"Structured metadata only (<<<REPORT_DATA>>>)"| EX
    EX -->|"Read-only plain-language explanation"| UI
```

See also: [docs/PRIVACY_ARCHITECTURE.md](docs/PRIVACY_ARCHITECTURE.md), [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md), and [docs/SUBMISSION.md](docs/SUBMISSION.md).

---

## Security Hardening Summary

- **SSRF Protection (`src/lib/engine/checkers/website/`):** Blocks non-`http(s)` schemes, credentialed URLs, and loopback/private/link-local/CGNAT/multicast/metadata IPs across standard, decimal, octal, hex, shorthand IPv4, and IPv4-mapped IPv6 forms. Validates resolved DNS A/AAAA addresses before connect and pins sockets per redirect hop (max 5 hops), with strict byte caps (`512 KB`), decompression teardown, and timeouts.
- **XSS & Header Hardening (`next.config.ts`):** React text escaping across all evidence, titles, UPI notes, OCR text, and Gemini output; strict `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, and restrictive `Permissions-Policy`.
- **Prompt-Injection Boundary (`src/lib/ai/gemini.ts`):** Raw matched user snippets are stripped before calling `/api/explain`, delimiter tokens (`<<<`/`>>>`) are neutralised, system instructions forbid verdict/score overrides or safety guarantees, and output is post-validated and rendered strictly as plain text.
- **API & Secrets Hygiene:** Strict method, `Content-Type`, body-size, and per-IP rate-limit enforcement across all API routes; server-only keys never enter client bundles or error messages; `0` `npm audit` vulnerabilities. Full disclosure policy in [SECURITY.md](./SECURITY.md).

---

## Privacy Architecture

- **Zero accounts & zero input storage:** Checked messages, URLs, QR images, screenshots, emails, phone numbers, and passwords are never written to a database or application log.
- **Zero government-ID inputs:** No field accepting Aadhaar, PAN, passport, voter ID, or driving licence numbers exists anywhere in the app.
- **k-Anonymity passwords:** Only the first 5 SHA-1 hex characters leave the browser to `api.pwnedpasswords.com`.
- **No cookie-banner theatre:** Zero analytics, advertising, or tracking cookies exist. Essential browser preferences (`fc_lang`, `fc_elder`) and the offline shell cache can be inspected and erased in one click at `/data-rights`.
- Full details and mandatory opt-in rules for future releases: [docs/PRIVACY_ARCHITECTURE.md](docs/PRIVACY_ARCHITECTURE.md).

---

## Local Setup & Verification

**Prerequisites:** Node.js 20+ and npm.

```bash
npm install
cp .env.example .env.local   # Optional: add API keys (never commit .env.local)
npm run dev                  # Open http://localhost:3000
```

Run the full verification gate (207 unit/security/compliance tests, TypeScript, ESLint, production build):

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

### Environment Variables (`.env.local`)

| Variable | Required? | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Optional | Enables plain-language AI explanations (`/api/explain`) and consented screenshot OCR (`/api/check-screenshot`). Get a key at [Google AI Studio](https://aistudio.google.com/apikey). |
| `GEMINI_MODEL` | Optional | Gemini model ID. Defaults to `gemini-3.5-flash-lite`. |
| `GOOGLE_SAFE_BROWSING_API_KEY` | Optional | Enables Google Safe Browsing v4 lookup inside Website Intelligence. |
| `HIBP_API_KEY` | Optional | Enables Have I Been Pwned v3 email breach lookup inside Privacy Shield (`/api/check-email-exposure`). |

The production build succeeds and runs cleanly **even with no `.env.local` present** — unconfigured integrations display honest `not checked` / `unavailable` states while all deterministic rule checkers continue working.

---

## Deploying to Vercel (`https://fraud.syedsenterprises.org`)

1. **Push to GitHub:** Push your local repository to GitHub (verify `.env.local` is ignored via `git status --ignored` — `.gitignore` excludes `.env*` while tracking `!.env.example`).
2. **Import into Vercel:** In [Vercel](https://vercel.com) → **Add New → Project**, import the GitHub repository (Next.js App Router is detected automatically).
3. **Configure Environment Variables:** Add `GEMINI_API_KEY` (and optional `GEMINI_MODEL=gemini-3.5-flash-lite`, `GOOGLE_SAFE_BROWSING_API_KEY`, `HIBP_API_KEY`) for Production and Preview environments.
4. **Deploy & Connect Custom Domain:**
   - Click **Deploy**.
   - Go to **Project Settings → Domains** and add `fraud.syedsenterprises.org`.
   - In your DNS provider for `syedsenterprises.org`, add `CNAME` host `fraud` → `cname.vercel-dns.com` (set Cloudflare proxy to **DNS only** during initial TLS issuance if applicable).
5. **Post-Deploy Verification:**
   - Check `https://fraud.syedsenterprises.org/api/health` (`ok: true`, `checkers: 7`, `languages: 14`).
   - Check `https://fraud.syedsenterprises.org/sitemap.xml`, `/robots.txt`, `/llms.txt`, and `/manifest.webmanifest`.
   - Test a sample check, an AI explanation, and `/data-rights` one-click clear on desktop and mobile.

*Free-tier operational notes:* Free Gemini API tiers enforce RPM/daily quotas (UI falls back gracefully to rule verdicts if rate-limited). Built-in API rate limiting (`20 req/min/IP` per route) is currently in-memory per serverless instance.

---

## Honest Limits

- No automated checker can guarantee a message, link, caller, app, or UPI ID is safe — always verify independently on official channels.
- No public tool can list everywhere an Aadhaar, PAN, passport, voter ID, driving licence, or phone number has leaked.
- APK binary decompilation/scanning is not implemented in this version (App checker analyses store links and declared details only).
- Call checks analyse numbering format and call behaviour only — no Truecaller or private caller database access.
- Website Intelligence strips scripts and does not execute client-side JavaScript, so SPA-only or bot-gated pages may return `CAUTION` for incomplete content.
- Evidence rule titles remain English while UI controls, share summaries, and AI explanations are localised across 14 languages.

---

## Roadmap

- Remaining scheduled Indian languages (Maithili, Santali, Kashmiri, Nepali, Konkani, Sindhi, Dogri, Manipuri, Bodo, Sanskrit) and community native-speaker review.
- Distributed edge rate-limit store (e.g., Upstash Redis) for multi-instance deployments.
- Sandboxed static APK metadata & manifest inspection pipeline.
- Localised rule-engine titles across all 14 languages.
- Integration under the upcoming Syeds Enterprises security tools home at `https://security.syedsenterprises.org`.

---

## Contributing & Community

Contributions to scam rules, regional Indian-language phrasing, accessibility, and tests are welcome! Please read:

- [CONTRIBUTING.md](./CONTRIBUTING.md)
- [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md)
- [SECURITY.md](./SECURITY.md) (responsible vulnerability disclosure to `founder@syedsenterprises.org`)

---

## Sponsor

If Fraud Checker helps protect your family, community, or organisation, you can support ongoing open-source development and public hosting via GitHub Sponsors:

- **GitHub Sponsors:** [https://github.com/sponsors/syedsenterprises](https://github.com/sponsors/syedsenterprises)

---

## License & Brand Reservation

- **Source Code:** Licensed under the [MIT License](./LICENSE) — Copyright © 2026 Syeds Enterprises.
- **Brand & Trademarks:** The names **"Syeds Enterprises"** and **"Fraud Checker by Syeds Enterprises"**, the Fraud Checker shield mark/logo, and the hosted service at `https://fraud.syedsenterprises.org` remain the exclusive property of **Syeds Enterprises** and are not licensed under MIT.
