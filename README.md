# Fraud Checker by Syeds Enterprises

A calm, mobile-first scam shield across **7 checkers** and **14 Indian languages** (including Urdu RTL). **Deterministic rules decide** the verdict, score, and evidence; **optional Gemini AI** only explains that evidence in plain language and extracts text from consented screenshots.

> **Honest pledge:** Fraud Checker never claims anything is "100% safe", never asks for or stores full government ID numbers (Aadhaar, PAN, passport, voter ID, driving licence), and marks unavailable external lookups as **not checked** rather than clean.

## Screenshots

<!-- Add final desktop, mobile, Telugu/Hindi, Urdu RTL, and Privacy Shield captures before submission -->
- `docs/screenshots/desktop-checker.png` *(placeholder)*
- `docs/screenshots/mobile-verdict-hinglish.png` *(placeholder)*
- `docs/screenshots/mobile-urdu-rtl.png` *(placeholder)*
- `docs/screenshots/privacy-shield.png` *(placeholder)*

## Architecture Summary

```text
User Input (text / URL / QR / app / call / screenshot / privacy)
        │
        ▼
Deterministic Rule Engine (src/lib/engine/)
  • message/      — on-device English & Hinglish rules + negation awareness
  • website/      — SSRF-hardened server fetch, TLS, RDAP, DNS, HTML inspection
  • app/          — store authenticity, package ID, brands, permission combos
  • call/         — hard-STOP questionnaire, format context, message-engine notes
  • upi/          — on-device jsQR decode, intent preview, refund/mismatch rules
  • screenshot/   — consent-gated Gemini Vision OCR -> message + URL rules
  • privacy/      — incident mode, HIBP adapter, k-anonymity SHA-1, gov ID guides
        │
        ▼
RiskReport (verdict: STOP | CAUTION | LOOKS_OK, score: 0–100, evidence, nextSteps)
        │
        ├──▶ ResultView (14-language UI, Elder Mode, read-aloud, safe share summary)
        └──▶ Optional Gemini Explain (/api/explain) — read-only plain-language summary
```

See also: [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) and [docs/SUBMISSION.md](docs/SUBMISSION.md).

## Checkers & Key Features

- **7 Checkers:** Message / Social, Website, App, Call, UPI / QR, Screenshot, Privacy Shield.
- **14 Languages:** English, Hinglish, Hindi (`हिन्दी`), Bengali (`বাংলা`), Telugu (`తెలుగు`), Marathi (`मराठी`), Tamil (`தமிழ்`), Urdu (`اردو`, RTL), Gujarati (`ગુજરાતી`), Kannada (`ಕನ್ನಡ`), Malayalam (`മലയാളം`), Punjabi (`ਪੰਜਾਬੀ`), Odia (`ଓଡ଼ିଆ`), Assamese (`অসমীয়া`). *(Honest scope note: core UI and AI explanations cover all 14 options; evidence rule titles remain English with localised explanations. Remaining scheduled Indian languages are roadmap items.)*
- **Elder Mode:** Local-state toggle for larger text, bigger touch targets, higher contrast, simpler verdict wording, and concise top-3 next steps.
- **Read-aloud:** Browser `speechSynthesis` with per-language BCP-47 tags and honest voice-availability checks.
- **PWA:** Web app manifest (`Fraud Checker`), emerald-on-graphite shield icons (`192`, `512`, `maskable`), app-shell service worker, offline notice for server-dependent checks, and non-nagging install button.
- **Auto-detect routing:** Pasting a lone URL, UPI ID / `upi://` URI, IPv4, or phone number shows an overridable suggestion chip — never a silent switch.
- **Security Hardening:** Flexible IPv4 SSRF blocking (decimal/hex/octal/shorthand), per-hop socket IP pinning, `zlib` decompressor teardown, magic-byte image validation, `Content-Type` / body-size / score-bound checks on all API routes, strict CSP, `nosniff`, `no-referrer`, `DENY` framing, and `Permissions-Policy`.

## Local Setup & Run

```bash
npm install
cp .env.example .env.local   # Add optional keys (never commit .env.local)
npm run dev                  # http://localhost:3000
```

Production build locally:

```bash
npm run build
npm start
```

### Environment Variables

| Variable | Required? | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Optional | Enables plain-language explanations (`/api/explain`) and consented screenshot OCR (`/api/check-screenshot`). Get a free key from [Google AI Studio](https://aistudio.google.com/apikey). |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-3.5-flash-lite`. |
| `GOOGLE_SAFE_BROWSING_API_KEY` | Optional | Adds Safe Browsing v4 check in Website Intelligence. |
| `HIBP_API_KEY` | Optional | Enables email breach lookup in Privacy Shield (`/api/check-email-exposure`). |

The production build works **with no `.env.local` present**: unconfigured integrations honestly display `not checked` / `unavailable` while all rule-based checkers continue working.

## Deploying to Vercel (`https://fraud.syedsenterprises.org`)

1. Push the local git repository to your GitHub account (confirm `.env.local` is ignored by `.gitignore` — `.env*` is ignored while `!.env.example` stays tracked).
2. Sign in to [Vercel](https://vercel.com) → **Add New → Project** → import the repository (Next.js preset is detected automatically).
3. Under **Environment Variables** (Production & Preview), add:
   - `GEMINI_API_KEY` (required for AI explanations & screenshot OCR)
   - `GEMINI_MODEL=gemini-3.5-flash-lite` (optional; matches default)
   - `GOOGLE_SAFE_BROWSING_API_KEY` (optional)
   - `HIBP_API_KEY` (optional)
4. Click **Deploy**.
5. **Attach Custom Domain (`fraud.syedsenterprises.org`)**:
   - In Vercel → **Project Settings → Domains**, add `fraud.syedsenterprises.org`.
   - At your DNS provider for `syedsenterprises.org`, add a `CNAME` record: host `fraud` → `cname.vercel-dns.com` (if using Cloudflare DNS, set proxy to **DNS only / grey cloud** while Vercel provisions the TLS certificate).
6. Verify the live deployment:
   - Open `https://fraud.syedsenterprises.org/api/health` and confirm `ok: true`, `checkers: 7`, `languages: 14`, and `integrations.gemini: true`.
   - Open `https://fraud.syedsenterprises.org/manifest.webmanifest` and confirm the PWA manifest loads.
   - Test on desktop and mobile: run the **Digital arrest** sample, request a **Hinglish/Telugu** AI explanation, and check social card tags (`metadataBase` is pre-configured to `https://fraud.syedsenterprises.org`).

### Free-Tier Notes (Honest Limits)
- Free-tier Gemini API keys have request-per-minute / daily quota limits; if exhausted, the UI falls back cleanly to the rule-based verdict.
- API rate limiting (20 req/min/IP per route) is currently **in-memory per process**, so on serverless platforms limits reset on cold starts and are not shared across instances.

## Verification

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

## Honest Limits

- No tool can guarantee a message, link, or app is safe or list everywhere a phone number or government ID has leaked.
- APK binary scanning is not available yet (App checker inspects links and declared details only).
- Call checks do not access Truecaller or any private caller database.
- Website checker does not execute JavaScript, so heavily client-rendered SPAs or anti-bot pages may return incomplete text (`CAUTION`).
- Evidence rule titles remain English while core UI and Gemini explanations are localised across 14 languages.
- `POST /api/check-website` and other APIs rely on `X-Forwarded-For` for rate-limit bucketing (accurate behind a trusted proxy like Vercel).

## Roadmap

- Remaining scheduled Indian languages (Maithili, Santali, Kashmiri, Nepali, Konkani, Sindhi, Dogri, Manipuri, Bodo, Sanskrit) and native-speaker translation review.
- Shared distributed rate-limit store (e.g., Upstash Redis or edge rate limiting).
- Sandboxed static APK binary scanning pipeline.
- Localised rule-engine titles across all 14 languages.
