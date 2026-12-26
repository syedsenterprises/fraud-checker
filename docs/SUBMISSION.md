# Fraud Checker by Syeds Enterprises — Gemini Sprint Submission

## Problem
People across India receive suspicious SMS messages, WhatsApp forwards, phishing links, fake KYC APKs, UPI refund requests, and "digital arrest" video calls every day. Most security tools are English-only, give opaque risk scores without proof, or ask users to blindly trust an AI chatbot or hand over sensitive ID numbers.

## Solution
**Fraud Checker by Syeds Enterprises** is a calm, mobile-first, rules-based scam shield built with Next.js, TypeScript, and Tailwind CSS across **7 checkers** and **14 Indian languages** (including Urdu RTL):

1. **Message / Social** — on-device English & Hinglish scam rules with negation awareness (genuine bank safety warnings are not flagged as attacks).
2. **Website Intelligence** — SSRF-hardened server inspection (URL structure, Indian brand impersonation & typosquatting, redirects up to 5 hops, TLS certificate, RDAP domain age, DNS, HTML form inspection without executing JS, optional Google Safe Browsing).
3. **App Checker** — store domain authenticity, Play/App Store ID parsing, brand impersonation, dangerous permission combinations, remote-access apps, predatory loan-app flags, APK-from-stranger hard `STOP`.
4. **Call Checker** — guided hard-STOP rules (OTP/PIN, screen share, digital arrest, safe account), message-engine notes analysis, Indian/international/140/160 number format context (never claims Truecaller access), and mandatory `1930` / Sanchar Saathi (Chakshu) next steps.
5. **UPI / QR Checker** — on-device QR decoding (`jsQR` + `<canvas>`), plain `pa`/`pn`/`am`/`tn` intent preview before any verdict, handle-style cues, note/amount mismatch, collect-request alerts, refund/prize/job/loan `STOP`, bare UPI `CAUTION`, standing UPI PIN warning.
6. **Screenshot Checker** — local preview, magic-byte validation, privacy notice, explicit consent gate, server-side Gemini Vision text extraction (never stored), routed into the message + website URL engine, with a manual paste fallback when unconfigured.
7. **Privacy Shield** — incident response mode (*"I already shared / clicked / paid"*), email validation + disposable domain detection + optional HIBP adapter, browser SHA-1 k-anonymity password check (only the 5-char prefix leaves the device), phone safety guides, selector-only government ID guides (**zero ID number inputs**), and local digital footprint search links.

## How Gemini Is Used (Rules Decide, Gemini Explains)
- The **deterministic rule engine** always decides the verdict (`STOP` / `CAUTION` / `LOOKS_OK`), score (`0–100`, floored at `90` for hard-rule `STOP`), and exact quoted evidence.
- **Gemini (`gemini-3.5-flash-lite` by default, configurable via `GEMINI_MODEL`)** is used strictly for two bounded tasks:
  1. **Plain-language explanation** (`/api/explain`): receives a structured, length-capped summary of the rule report (raw user text excluded, wrapped in `<<<REPORT_DATA>>>` untrusted data markers) and writes a short explanation in the user's selected language. System instructions and post-checks forbid verdict changes, invented evidence, and guaranteed-safety claims.
  2. **Screenshot OCR** (`/api/check-screenshot`): extracts visible text verbatim only after explicit user consent. Images are never stored or logged.
- If `GEMINI_API_KEY` is missing, times out, or fails, the full rule-based result still renders cleanly with an honest `"AI explanation not available"` note.

## Accessibility & Reach
- **14 languages** with native-script picker: English, Hinglish, Hindi (`हिन्दी`), Bengali (`বাংলা`), Telugu (`తెలుగు`), Marathi (`मराठी`), Tamil (`தமிழ்`), Urdu (`اردو`, full RTL), Gujarati (`ગુજરાતી`), Kannada (`ಕನ್ನಡ`), Malayalam (`മലയാളം`), Punjabi (`ਪੰਜਾਬੀ`), Odia (`ଓଡ଼ିଆ`), Assamese (`অসমীয়া`).
- **Elder Mode** (local state only): larger typography, bigger touch targets, higher contrast, simpler verdict wording, and concise top-3 next steps.
- **Read-aloud** via browser `speechSynthesis` with per-language BCP-47 tags and honest voice-availability detection.
- **Privacy-preserving sharing**: WhatsApp & copy summaries in the selected language, excluding user input and matched snippets.
- **Installable PWA**: graphite-and-emerald shield manifest, icons (`192`, `512`, `maskable`), app-shell service worker, and honest offline messaging.

## Verification & Security Hardening
- **207 / 207 automated tests passing** (`vitest run`) across all 7 checkers, hard-STOP floor, SSRF bypasses, API abuse, magic-byte upload checks, k-anonymity prefix isolation, Gemini mocked fallbacks, prompt injection boundary, i18n completeness, RTL direction, PWA/manifest/health, SEO/JSON-LD/data-rights compliance, and adversarial pre-deploy audit regressions.
- **Security hardening**: flexible IPv4 literal blocking (decimal/hex/octal/shorthand), `zlib` decompressor teardown against bombs, per-hop socket IP pinning, `Content-Type` / body-size / `score` bounds on all API routes, CSP + `nosniff` + `no-referrer` + `DENY` framing + `Permissions-Policy` headers, `0` `npm audit` vulnerabilities, `0` client-bundle secret hits.
- **Live verified**: Hinglish explanation (`gemini-3.5-flash-lite`), Telugu explanation (`1123 ms`), scam SMS screenshot OCR (`781 ms` → `STOP 100/100`), live website inspection, and desktop + mobile browser checks (`0` console errors, `0` CSP violations, `0px` horizontal overflow).

## Honest Limits
- No checker can guarantee something is safe or list everywhere a phone number or ID has leaked.
- APK binary scanning is not available yet (App checker analyses links and declared details only).
- Call checks do not access Truecaller or any private caller database.
- Evidence rule titles remain English with localised UI and AI explanations.
- Optional integrations (Gemini, Google Safe Browsing, HIBP) show honest `not checked` / `unavailable` states without keys.
- In-memory per-IP rate limiting resets on server restart and is not shared across multiple serverless instances.

## Roadmap
- Remaining scheduled Indian languages (Maithili, Santali, Kashmiri, Nepali, Konkani, Sindhi, Dogri, Manipuri, Bodo, Sanskrit) and native-speaker translation review.
- Shared distributed rate-limit store (e.g., Upstash Redis / edge rate limiting) for high-traffic production deployments.
- Safe sandboxed APK static/binary inspection pipeline.
- Localised rule-engine titles and sample cases across all 14 languages.
