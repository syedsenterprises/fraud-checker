# Privacy & Consent Architecture

**Last updated:** 27 December 2026  
**Product:** Fraud Checker by Syeds Enterprises (`https://fraud.syedsenterprises.org`)  
**Operator:** Syeds Enterprises (Syed Shahed, Founder · Hyderabad, India · `founder@syedsenterprises.org`)

This document records the exact technical privacy boundaries enforced in code and the mandatory rules governing any future telemetry or communications features.

---

## 1. Per-Checker Processing Boundaries

| Checker / Feature | Where processing runs | What leaves the browser | Server / DB storage |
| --- | --- | --- | --- |
| **Message / Social** | Browser (`src/lib/engine/checkers/message.ts`) | Nothing (unless user clicks optional *Explain in plain words (AI)*) | None |
| **App Checker** | Browser (`src/lib/engine/checkers/app.ts`) | Nothing | None |
| **Call Checker** | Browser (`src/lib/engine/checkers/call.ts`) | Nothing | None |
| **UPI / QR Checker** | Browser (`src/lib/engine/checkers/upi.ts` + `jsQR` canvas) | Nothing — QR image never leaves the device | None |
| **Website Intelligence** | Server (`POST /api/check-website`) | Submitted URL only | None (in-memory fetch, DNS, TLS, RDAP, optional Safe Browsing) |
| **Screenshot Checker** | Browser preview; Server (`POST /api/check-screenshot`) **only after consent checkbox** | Image bytes in memory to Gemini Vision when user ticks consent & submits; nothing in manual-paste fallback | None |
| **AI Explanation** | Server (`POST /api/explain`) **only on user button click** | Structured `RiskReport` metadata (verdict, score, rule titles/reasons, next steps, language — raw matched user snippets excluded) | None |
| **Privacy Shield — Password** | Browser SHA-1 + k-anonymity fetch | **Only first 5 hex characters** of SHA-1 hash sent to `https://api.pwnedpasswords.com/range/<5hex>` | None |
| **Privacy Shield — Email** | Browser validation + optional Server (`POST /api/check-email-exposure`) | Email address sent transiently to HIBP v3 if `HIBP_API_KEY` is configured | None |
| **Privacy Shield — Phone, Govt ID, Incident Mode, Footprint** | Browser (`src/lib/privacy/`) | Nothing (Govt ID section has **zero** ID-number input fields; footprint links open only if clicked) | None |

---

## 2. Explicit Consent Gates & Honest Absence of Cookie Banners

1. **No cookie-consent banner theatre:** Fraud Checker sets **zero** analytics, advertising, retargeting, or cross-site tracking cookies and loads zero third-party analytics SDKs. Showing a fake cookie wall when no tracking cookies exist misleads users; instead, essential local storage is disclosed directly in the UI privacy summary bar, `/privacy`, and `/data-rights`.
2. **Screenshot upload consent gate (`ScreenshotPanel.tsx` + `/api/check-screenshot`):** Image preview is 100% local. The submit button for AI OCR requires ticking an explicit consent checkbox, and the server route independently rejects requests where `consent !== "true"`.
3. **Share-summary redaction (`shareSummary.ts`):** Copy and WhatsApp summaries share only verdict, score, rule titles, and safety steps — never the user's pasted message, URL, phone number, email, password, or matched snippets.

---

## 3. Browser-Local Storage Inventory & One-Click Erasure

Fraud Checker writes at most two optional UI preference keys to `window.localStorage` (`src/lib/preferences.ts`):

- `fc_lang`: selected UI language code (omitted/removed when set to default `en`).
- `fc_elder`: `"1"` when Elder Mode is enabled (removed when `OFF`).

Additionally, the PWA service worker (`public/sw.js`) caches static app-shell GET responses under Cache Storage prefix `fraud-checker-shell-*` so repeat loads are fast and offline server-dependent actions show an honest offline message.

Users can inspect live `fc_*` values and erase all `fc_*` keys, `sessionStorage`, and `fraud-checker-*` caches in one click at **`/data-rights`** (`DataRightsControl.tsx` → `clearAllLocalData()`).

---

## 4. Mandatory Rules for Future Releases

These engineering constraints apply before adding new capabilities in future milestones:

1. **Future Analytics / Telemetry Rule (Opt-In Before Load):**
   - No analytics, session-replay, crash-telemetry, or marketing script may ever load by default.
   - If privacy-preserving analytics is introduced later, it **must** remain completely unloaded (`0` network requests, `0` cookies/identifiers) until the user grants explicit, granular opt-in consent, with a one-click toggle to withdraw consent on `/data-rights`.
2. **Future Newsletter / Updates Rule (Mandatory One-Click Unsubscribe):**
   - This version has **no** newsletter, mailing list, or account notifications, and `/data-rights` states this plainly rather than showing a fake unsubscribe control.
   - If an optional email newsletter or alert list is added in a future version, double opt-in and **mandatory one-click unsubscribe** (RFC 8058 `List-Unsubscribe-Post` headers plus a no-login web unsubscribe link) must ship before sending the first email.
3. **Government ID Prohibition:**
   - Never add an input field accepting Aadhaar, PAN, passport, voter ID, or driving licence numbers.
