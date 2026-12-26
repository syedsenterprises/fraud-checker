# Fraud Checker — 2-Minute Demo Script

**Total runtime:** ~2 minutes (live) · **Fallback ready:** works offline for on-device checkers.

---

## 0:00 – 0:15 · Opening & Digital Arrest (`STOP`)
- **Action:** On the **Message / Social** tab, click the **Digital arrest** sample chip.
- **Say:** *"Every day, families in India face digital-arrest calls, fake KYC links, and UPI refund traps. Watch what happens when we check a real digital-arrest script — deterministic rules decide the verdict immediately: **STOP**, **100/100**, hard-rule floor at 90, with exact evidence quoted from the text."*

## 0:15 – 0:35 · Hinglish & Telugu AI Explanation (Rules Decide, Gemini Explains)
- **Action:** Switch the language picker to **Hinglish** (or **తెలుగు · Telugu**), click **Explain in plain words (AI)**.
- **Say:** *"The verdict never comes from an LLM. Gemini only explains the rule engine's evidence in everyday language — here in Telugu or Hinglish — and is blocked from changing the verdict or claiming anything is safe. Notice the clear label: `AI explanation (Gemini) — verdict by rules`."*
- **Optional:** Toggle **Elder Mode: ON** to show larger text, higher contrast, and simpler top-3 next steps.

## 0:35 – 0:55 · UPI Refund Trap (`STOP`) vs Bare UPI (`CAUTION`)
- **Action:** Open the **UPI / QR** tab.
  1. Paste: `upi://pay?pa=refunddesk@ybl&pn=Refund%20Team&am=2499&tn=Flipkart%20refund`
  2. Point out decoded `pa`, `pn`, `am`, `tn` displayed **before** any verdict.
  3. Set context to **Refund / cashback promised** → click **Check UPI / QR** → **`STOP` (`90/100`)**.
  4. Clear, paste `ramesh.kumar@okaxis`, leave context **Not sure / bare UPI ID** → **`CAUTION` (`25/100`)**.
- **Say:** *"We decode UPI intent links and QR images on-device — nothing leaves the phone. Entering a UPI PIN only sends money out, never receives it. A bare UPI ID isn't falsely accused; it stays CAUTION."*

## 0:55 – 1:15 · Website Look-Alike Check
- **Action:** Open the **Website** tab. Paste `https://sbi-kyc-update.xyz/verify` (or `https://bit.ly/3abc` if you want a live shortener check).
- **Say:** *"Our SSRF-hardened server checker inspects redirects hop by hop, TLS certificates, RDAP domain age, DNS, and page forms — blocking private IPs including decimal/octal/IPv6 bypasses. Hidden-destination shorteners and failed RDAP lookups never show a green verdict."*

## 1:15 – 1:35 · Screenshot Check (Consent-Gated Gemini Vision)
- **Action:** Open the **Screenshot** tab. Upload a prepared scam SMS image, tick the explicit consent box, click **Extract text with AI**.
- **Say:** *"Only after explicit consent do we send the image to Gemini for text extraction — never stored. That extracted text runs straight through the exact same message engine and website brand rules."*
- *(Sample SMS image text: `URGENT: Your SBI bank account will be blocked today due to pending KYC. Share your OTP immediately and verify at https://sbi-kyc-update.xyz/verify - SBI Team`)*

## 1:35 – 1:55 · Privacy Shield Incident Mode + 1930
- **Action:** Open the **Privacy Shield** tab. Click **I sent money**, then switch to **Government ID safety** and click **Aadhaar**.
- **Say:** *"If someone already clicked, shared, or paid, Privacy Shield gives an ordered action plan starting with calling **1930** immediately. And notice what isn't here: **no input field exists** for Aadhaar, PAN, passport, voter ID, or driving licence numbers — we never ask for or store them."*

## 1:55 – 2:00 · Close
- **Action:** Briefly switch language to **اردو · Urdu** to show native RTL layout, then click back to English / show **Call 1930** and **cybercrime.gov.in**.
- **Say:** *"14 Indian languages, 7 checkers, zero storage, 197 automated tests, rules decide and Gemini explains. Live at fraud.syedsenterprises.org — Fraud Checker by Syeds Enterprises."*

---

## Venue Wi-Fi Fallback Plan
If venue Wi-Fi drops or Gemini rate-limits:
1. Stay on the already-loaded PWA app shell — the offline banner honestly states which checks need internet.
2. Demo the **on-device checkers** seamlessly offline:
   - **Message / Social** (`Digital arrest`, `Fake KYC`, `OTP request`, `Normal message`)
   - **UPI / QR** (`upi://pay?...` refund trap `STOP`, bare UPI `CAUTION`, local QR image decode)
   - **App** (`SMS` + `Accessibility` combo `STOP`, fake store domain `STOP`)
   - **Call** (OTP hard rule `STOP`, genuine clinic appointment `LOOKS_OK`)
   - **Privacy Shield** (Incident mode, password strength, Government ID guides, local footprint links)
3. Show the **Language selector** (Telugu, Tamil, Marathi, Urdu RTL) and **Elder Mode** — all work 100% locally.
