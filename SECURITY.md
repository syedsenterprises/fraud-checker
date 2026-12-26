# Security Policy

## Supported Version

Security fixes apply to the latest `main` branch deployed at `https://fraud.syedsenterprises.org`.

## Reporting a Vulnerability

Please report suspected security or privacy vulnerabilities responsibly by emailing:

- **Email:** [founder@syedsenterprises.org](mailto:founder@syedsenterprises.org)
- **Subject line:** `SECURITY — Fraud Checker`

Please **do not** open a public GitHub issue for unpatched security vulnerabilities.

### What to include

1. Affected route, file, or checker (`src/...` or `/api/...`).
2. Step-by-step reproduction or proof-of-concept request/payload.
3. Expected vs actual behaviour and potential security or privacy impact.

### Response commitment

- **Acknowledgement:** within **48 hours**.
- **Triage & fix plan:** within **7 days** for confirmed vulnerabilities, prioritised by severity.

## Testing Guidelines

- Test against a **local instance** (`npm run build && npm start`) rather than flooding the live service or third-party websites.
- Never include real people's passwords, OTPs, bank account details, or government ID numbers in reports.

## Built-in Security Controls

- **SSRF defence (`/api/check-website`):** `http`/`https` only, credentialed URL rejection, flexible IPv4/IPv6 private & reserved range blocking (including decimal/octal/hex and IPv4-mapped IPv6), DNS resolution validation before connect and across every redirect hop, response byte cap, and strict timeouts.
- **XSS & output safety:** React text escaping everywhere, strict Content-Security-Policy and security headers in `next.config.ts`, plain-text rendering of Gemini output, and safe URL construction for WhatsApp sharing.
- **Prompt-injection containment:** Deterministic rules decide verdicts and scores; Gemini receives structured rule metadata inside untrusted-data delimiters and cannot alter verdicts, invent evidence, or output safety guarantees.
- **Secrets & privacy:** `GEMINI_API_KEY`, `HIBP_API_KEY`, and `GOOGLE_SAFE_BROWSING_API_KEY` are read exclusively on the server and never exposed to client bundles or error payloads. User inputs are never persisted.
