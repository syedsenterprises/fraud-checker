# Contributing to Fraud Checker

Thank you for helping improve **Fraud Checker by Syeds Enterprises**! Contributions to scam-detection rules, Indian-language phrasing, accessibility, and tests are welcome.

## Non-Negotiable Principles

Every pull request must uphold these rules:

1. **Rules decide, Gemini explains:** Verdicts (`STOP`, `CAUTION`, `LOOKS OK`), scores (`0–100`), and evidence come strictly from the deterministic rule engine in `src/lib/engine/`. AI adapters must never override verdicts or invent evidence.
2. **Honesty over hype:** Never claim any message, website, caller, app, or UPI ID is guaranteed safe. Unavailable external checks must report `"not checked"` rather than a fake clean result.
3. **Zero sensitive storage & zero govt-ID inputs:** Never store user inputs on disk, in databases, or in logs. Never add an input field for Aadhaar, PAN, passport, voter ID, or driving licence numbers.
4. **Calibration discipline:** Genuine bank warnings (e.g., *"Do not share this OTP"*) must keep scoring `0` (`LOOKS OK`); bare UPI IDs must stay `CAUTION`; URL shorteners and failed RDAP lookups must never show green `LOOKS OK`; Hard-rule STOPs must stay floored at `90/100`.
5. **14-language completeness:** `src/lib/i18n.ts` and `src/lib/preferences.ts` enforce complete translations across all 14 options via TypeScript types. Keep brand names, `UPI`, `OTP`, `PIN`, `KYC`, `1930`, and `cybercrime.gov.in` intact.

## Local Development

```bash
npm install
npm run dev
```

Before opening a pull request, run the full verification gate:

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

All tests, TypeScript checks, ESLint checks, and the production build (with or without `.env.local`) must pass.

## Licensing & Brand Note

By contributing code to this repository, you agree that your code contributions are licensed under the [MIT License](./LICENSE). The **Syeds Enterprises** and **Fraud Checker by Syeds Enterprises** names, shield logo, and hosted domain remain reserved by Syeds Enterprises.
