import { describe, expect, it } from "vitest";
import { analyze } from "../../index";
import { checkBrandImpersonation } from "./brands";
import { fetchPageSafely, type HopResponse } from "./fetchPage";
import { inspectHtml } from "./pageInspect";
import { evaluateRdapEvidence, parseRdapResponse } from "./rdap";
import { checkSafeBrowsing } from "./safeBrowsing";
import { scoreWebsiteSignals, analyzeWebsiteServer } from "./server";
import { isBlockedIp, resolveAndValidateHost } from "./ssrf";
import { normalizeWebsiteUrl, runUrlChecks } from "./urlChecks";

describe("website URL normalization & scheme safety", () => {
  it("prepends https:// when scheme is omitted", () => {
    const r = normalizeWebsiteUrl("sbi.co.in/login");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.normalized).toBe("https://sbi.co.in/login");
      expect(r.hadScheme).toBe(false);
    }
  });

  it("keeps explicit http:// and https://", () => {
    const r1 = normalizeWebsiteUrl("http://example.com");
    const r2 = normalizeWebsiteUrl("https://example.com/a?b=1");
    expect(r1.ok && r1.url.protocol).toBe("http:");
    expect(r2.ok && r2.url.protocol).toBe("https:");
  });

  it.each([
    "javascript:alert(1)",
    "file:///etc/passwd",
    "data:text/html,<script>alert(1)</script>",
    "ftp://files.example.com/a.zip",
    "gopher://127.0.0.1:6379/_INFO",
    "//evil.com/phish",
  ])("rejects unsupported scheme or protocol-relative URL: %s", (bad) => {
    const r = normalizeWebsiteUrl(bad);
    expect(r.ok).toBe(false);
  });

  it("rejects empty or oversized input", () => {
    expect(normalizeWebsiteUrl("   ").ok).toBe(false);
    expect(normalizeWebsiteUrl(`https://example.com/${"a".repeat(2100)}`).ok).toBe(false);
  });
});

describe("URL structure checks", () => {
  it("detects URL shortener", () => {
    const norm = normalizeWebsiteUrl("https://bit.ly/3xyzabc");
    expect(norm.ok).toBe(true);
    if (norm.ok) {
      const ids = runUrlChecks(norm.url).map((e) => e.id);
      expect(ids).toContain("url_shortener");
    }
  });

  it("detects raw IP host", () => {
    const norm = normalizeWebsiteUrl("http://203.0.113.10/login");
    expect(norm.ok).toBe(true);
    if (norm.ok) {
      const ids = runUrlChecks(norm.url).map((e) => e.id);
      expect(ids).toContain("url_ip_host");
      expect(ids).toContain("url_insecure_http");
    }
  });

  it("detects @ userinfo trick", () => {
    const norm = normalizeWebsiteUrl("https://sbi.co.in@evil-phish.com/kyc");
    expect(norm.ok).toBe(true);
    if (norm.ok) {
      const ids = runUrlChecks(norm.url).map((e) => e.id);
      expect(ids).toContain("url_userinfo_at");
    }
  });

  it("detects punycode host", () => {
    const norm = normalizeWebsiteUrl("https://xn--sbi-90a.com");
    expect(norm.ok).toBe(true);
    if (norm.ok) {
      const ids = runUrlChecks(norm.url).map((e) => e.id);
      expect(ids).toContain("url_punycode");
    }
  });

  it("detects excessive subdomains and hyphens/digits", () => {
    const norm = normalizeWebsiteUrl("https://a.b.c.d.login-verify-2026-99.xyz/kyc");
    expect(norm.ok).toBe(true);
    if (norm.ok) {
      const ids = runUrlChecks(norm.url).map((e) => e.id);
      expect(ids).toContain("url_excessive_subdomains");
      expect(ids).toContain("url_hyphens_digits");
      expect(ids).toContain("url_suspicious_keywords");
      expect(ids).toContain("url_risky_tld");
    }
  });

  it("treats risky TLD cautiously as weak signal only (< 25 points alone)", () => {
    const r = analyze({ kind: "website", text: "https://myportfolio.xyz" });
    expect(r.score).toBeLessThan(25);
    expect(r.verdict).toBe("LOOKS_OK");
    expect(r.evidence.map((e) => e.id)).toContain("url_risky_tld");
  });
});

describe("brand impersonation & typosquatting", () => {
  it("recognizes exact official domain and true subdomains as positive evidence (0 risk pts)", () => {
    const r1 = checkBrandImpersonation("onlinesbi.sbi");
    expect(r1.officialBrand?.id).toBe("sbi");
    expect(r1.evidence[0]?.id).toBe("official_domain");
    expect(r1.evidence[0]?.points).toBe(0);

    const r2 = checkBrandImpersonation("retail.onlinesbi.sbi.co.in");
    expect(r2.officialBrand?.id).toBe("sbi");
  });

  it("flags brand in subdomain of unrelated domain", () => {
    const r = checkBrandImpersonation("sbi.verify-account.xyz");
    expect(r.officialBrand).toBeNull();
    expect(r.evidence.map((e) => e.id)).toContain("brand_in_subdomain");
  });

  it("flags brand inside non-official domain", () => {
    const r = checkBrandImpersonation("hdfcbank-kyc-update.com");
    expect(r.officialBrand).toBeNull();
    expect(r.evidence.map((e) => e.id)).toContain("brand_in_domain");
  });

  it("detects typosquatting against official domains", () => {
    expect(checkBrandImpersonation("hdfcbnak.com").evidence.map((e) => e.id)).toContain("brand_typosquat");
    expect(checkBrandImpersonation("paytm.cm").evidence.map((e) => e.id)).toContain("brand_typosquat");
    expect(checkBrandImpersonation("sb1.co.in").evidence.map((e) => e.id)).toContain("brand_typosquat");
  });

  it("does not false-positive on unrelated normal domains", () => {
    expect(checkBrandImpersonation("example.com").evidence).toHaveLength(0);
    expect(checkBrandImpersonation("orbit.com").evidence).toHaveLength(0);
    expect(checkBrandImpersonation("bobby.org").evidence).toHaveLength(0);
  });
});

describe("SSRF IP & DNS protection (mocked resolver)", () => {
  it.each([
    "127.0.0.1",
    "10.0.0.1",
    "172.16.0.1",
    "172.31.255.254",
    "192.168.1.10",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "255.255.255.255",
    "::1",
    "::",
    "fe80::1",
    "fc00::1",
    "fd12:3456::1",
    "ff02::1",
    "::ffff:127.0.0.1",
    "::ffff:169.254.169.254",
    "::ffff:7f00:1",
    "2001:db8::1",
  ])("blocks private/loopback/reserved IP: %s", (ip) => {
    expect(isBlockedIp(ip)).not.toBeNull();
  });

  it.each(["93.184.216.34", "1.1.1.1", "8.8.8.8", "2606:2800:220:1:248:1893:25c8:1946"])(
    "allows public IP: %s",
    (ip) => {
      expect(isBlockedIp(ip)).toBeNull();
    },
  );

  it("blocks hostname resolving to a private IP via mocked DNS", async () => {
    const res = await resolveAndValidateHost("rebind.attacker.example", async () => [
      { address: "93.184.216.34", family: 4 },
      { address: "127.0.0.1", family: 4 },
    ]);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("BLOCKED_ADDRESS");
  });

  it("returns DNS_FAILURE when resolver throws", async () => {
    const res = await resolveAndValidateHost("nonexistent.invalid", async () => {
      throw new Error("ENOTFOUND");
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("DNS_FAILURE");
  });
});

describe("manual redirect limit & per-hop validation", () => {
  const publicResolver = async () => [{ address: "93.184.216.34", family: 4 as const }];

  it("follows up to 5 redirects and records the chain", async () => {
    let hop = 0;
    const res = await fetchPageSafely(new URL("https://start.example.com/0"), {
      resolveHost: publicResolver,
      requestHop: async (): Promise<HopResponse> => {
        hop += 1;
        if (hop <= 5) {
          return {
            statusCode: 302,
            headers: { location: `https://hop${hop}.example.com/${hop}` },
            body: "",
            truncated: false,
            tls: null,
          };
        }
        return {
          statusCode: 200,
          headers: { "content-type": "text/html" },
          body: "<title>Done</title><p>Hello</p>",
          truncated: false,
          tls: { issuer: "DigiCert", validTo: "2030-01-01T00:00:00.000Z", daysRemaining: 365, tlsError: null },
        };
      },
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.redirectChain).toHaveLength(6);
      expect(res.finalUrl).toBe("https://hop5.example.com/5");
    }
  });

  it("aborts with TOO_MANY_REDIRECTS after 5 redirects", async () => {
    let hop = 0;
    const res = await fetchPageSafely(new URL("https://loop.example.com/0"), {
      resolveHost: publicResolver,
      requestHop: async (): Promise<HopResponse> => {
        hop += 1;
        return {
          statusCode: 302,
          headers: { location: `https://loop.example.com/${hop}` },
          body: "",
          truncated: false,
          tls: null,
        };
      },
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("TOO_MANY_REDIRECTS");
  });

  it("blocks redirect into private IP or non-http scheme on hop 2", async () => {
    const res = await fetchPageSafely(new URL("https://open.example.com"), {
      resolveHost: async (host) =>
        host === "internal.corp"
          ? [{ address: "10.0.0.5", family: 4 }]
          : [{ address: "93.184.216.34", family: 4 }],
      requestHop: async () => ({
        statusCode: 302,
        headers: { location: "http://internal.corp/admin" },
        body: "",
        truncated: false,
        tls: null,
      }),
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("BLOCKED_ADDRESS");
  });
});

describe("RDAP fixture parsing & scoring", () => {
  it("parses registration date, age in days, and registrar from RDAP JSON", () => {
    const fixture = {
      events: [
        { eventAction: "last changed", eventDate: "2026-12-20T00:00:00Z" },
        { eventAction: "registration", eventDate: "2026-12-10T00:00:00Z" },
      ],
      entities: [
        {
          roles: ["registrar"],
          vcardArray: ["vcard", [["fn", {}, "text", "Example Registrar Pvt Ltd"]]],
        },
      ],
    };
    const now = new Date("2026-12-26T00:00:00Z");
    const parsed = parseRdapResponse(fixture, now);
    expect(parsed.domainAgeDays).toBe(16);
    expect(parsed.registrar).toBe("Example Registrar Pvt Ltd");

    const ev = evaluateRdapEvidence(parsed, "fresh-phish.xyz", now.toISOString());
    expect(ev[0]?.id).toBe("domain_very_new");
    expect(ev[0]?.points).toBe(35);
    expect(ev[0]?.source).toBe("RDAP");
  });
});

describe("HTML page inspection & entity extraction", () => {
  it("strips scripts, flags cross-origin forms, password/OTP inputs, APK links, and brand in title", () => {
    const html = `
      <html>
        <head><title>SBI KYC Update Portal</title></head>
        <body>
          <script>const secret = "ignore me"; alert("OTP");</script>
          <h1>State Bank of India KYC Verification</h1>
          <form action="https://collector.evil.xyz/steal" method="post">
            <input type="password" name="netbanking_password" placeholder="Password" />
            <input type="text" name="otp_code" placeholder="Enter OTP" />
          </form>
          <a href="/downloads/sbi-kyc.apk">Download KYC App</a>
          <p>Pay verification fee to helpdesk@okaxis or call +91 98765 43210 (₹500).</p>
        </body>
      </html>
    `;
    const res = inspectHtml(html, "https://sbi-kyc.evil.com/verify", "2026-12-26T12:00:00.000Z");
    expect(res.title).toBe("SBI KYC Update Portal");
    expect(res.visibleText).not.toContain("ignore me");
    expect(res.crossOriginFormActions).toEqual(["https://collector.evil.xyz/steal"]);
    expect(res.apkOrExeLinks).toEqual(["https://sbi-kyc.evil.com/downloads/sbi-kyc.apk"]);
    expect(res.entities.upiIds).toContain("helpdesk@okaxis");
    expect(res.entities.phones).toContain("+91 98765 43210");
    expect(res.entities.amounts).toContain("₹500");
    const ids = res.evidence.map((e) => e.id);
    expect(ids).toContain("page_credential_form");
    expect(ids).toContain("form_cross_origin");
    expect(ids).toContain("page_apk_exe_download");
    expect(ids).toContain("page_brand_impersonation");
  });
});

describe("Safe Browsing optional adapter", () => {
  it("lists Safe Browsing as not_checked when API key is absent", async () => {
    const res = await checkSafeBrowsing(["https://example.com"], 1000, fetch, "");
    expect(res.source.status).toBe("not_checked");
    expect(res.evidence).toHaveLength(0);
  });

  it("lists Safe Browsing as not_checked when call fails (never clean)", async () => {
    const res = await checkSafeBrowsing(
      ["https://example.com"],
      1000,
      async () => new Response("err", { status: 500 }),
      "fake-key",
    );
    expect(res.source.status).toBe("not_checked");
  });

  it("forces STOP on Safe Browsing threat match", async () => {
    const res = await checkSafeBrowsing(
      ["https://phish.example"],
      1000,
      async () =>
        new Response(
          JSON.stringify({ matches: [{ threatType: "SOCIAL_ENGINEERING", threat: { url: "https://phish.example" } }] }),
          { status: 200 },
        ),
      "fake-key",
    );
    expect(res.source.status).toBe("checked");
    expect(res.evidence[0]?.forcesStop).toBe(true);
  });
});

describe("website scoring fixtures (no live network)", () => {
  const now = "2026-12-26T12:00:00.000Z";

  it("brand impersonation + password/OTP form = STOP", () => {
    const html = `<html><head><title>HDFC Bank NetBanking</title></head><body><form><input type="password" name="pwd"><input name="otp" placeholder="OTP"></form></body></html>`;
    const url = new URL("https://hdfcbank-verify.xyz/login");
    const report = scoreWebsiteSignals({
      submittedUrl: url.toString(),
      normalizedUrl: url,
      fetchResult: {
        ok: true,
        finalUrl: url.toString(),
        httpStatus: 200,
        redirectChain: [url.toString()],
        resolvedIps: ["93.184.216.34"],
        html,
        truncated: false,
        tls: { issuer: "Let's Encrypt", validTo: "2027-03-01T00:00:00.000Z", daysRemaining: 65, tlsError: null },
      },
      pageInspection: inspectHtml(html, url.toString(), now),
      rdap: { ok: true, data: { registeredAt: "2026-12-20T00:00:00.000Z", domainAgeDays: 6, registrar: "CheapReg" } },
      dns: { ok: true, data: { a: ["93.184.216.34"], aaaa: [], mx: [], ns: ["ns1.xyz"], hasSpf: false, hasDmarc: false } },
      safeBrowsing: { evidence: [], source: { name: "Google Safe Browsing", status: "not_checked", detail: "No key" } },
      checkedAt: now,
    });
    expect(report.verdict).toBe("STOP");
    expect(report.forcedStopBy).toContain("impersonation_credential_form");
  });

  it("IP-address host + login form = STOP", () => {
    const html = `<html><head><title>Sign in</title></head><body><form><input type="password" name="pass"></form></body></html>`;
    const url = new URL("http://203.0.113.55/auth");
    const report = scoreWebsiteSignals({
      submittedUrl: url.toString(),
      normalizedUrl: url,
      fetchResult: {
        ok: true,
        finalUrl: url.toString(),
        httpStatus: 200,
        redirectChain: [url.toString()],
        resolvedIps: ["203.0.113.55"],
        html,
        truncated: false,
        tls: null,
      },
      pageInspection: inspectHtml(html, url.toString(), now),
      rdap: { ok: false, error: "IP literal" },
      dns: { ok: false, error: "IP literal" },
      safeBrowsing: { evidence: [], source: { name: "Google Safe Browsing", status: "not_checked", detail: "No key" } },
      checkedAt: now,
    });
    expect(report.verdict).toBe("STOP");
    expect(report.forcedStopBy).toContain("ip_host_login_form");
  });

  it("official domain + HTTPS + established domain age = low risk (LOOKS_OK)", () => {
    const html = `<html><head><title>State Bank of India</title></head><body><p>Welcome to SBI official portal.</p></body></html>`;
    const url = new URL("https://sbi.co.in/");
    const report = scoreWebsiteSignals({
      submittedUrl: url.toString(),
      normalizedUrl: url,
      fetchResult: {
        ok: true,
        finalUrl: url.toString(),
        httpStatus: 200,
        redirectChain: [url.toString()],
        resolvedIps: ["103.68.221.1"],
        html,
        truncated: false,
        tls: { issuer: "DigiCert Inc", validTo: "2027-06-01T00:00:00.000Z", daysRemaining: 157, tlsError: null },
      },
      pageInspection: inspectHtml(html, url.toString(), now),
      rdap: { ok: true, data: { registeredAt: "2005-02-15T00:00:00.000Z", domainAgeDays: 7984, registrar: "NIXI" } },
      dns: { ok: true, data: { a: ["103.68.221.1"], aaaa: [], mx: ["mail.sbi.co.in"], ns: ["ns1.sbi.co.in"], hasSpf: true, hasDmarc: true } },
      safeBrowsing: { evidence: [], source: { name: "Google Safe Browsing", status: "not_checked", detail: "No key" } },
      checkedAt: now,
    });
    expect(report.verdict).toBe("LOOKS_OK");
    expect(report.score).toBe(0);
    expect(report.evidence.some((e) => e.id === "official_domain")).toBe(true);
    expect(report.siteFacts?.domainAgeDays).toBe(7984);
  });

  it("unreachable site returns CAUTION with reason, never LOOKS_OK", async () => {
    const res = await analyzeWebsiteServer("https://unreachable.example.com", {
      resolveHost: async () => {
        throw new Error("ENOTFOUND");
      },
      fetchFn: async () => new Response("", { status: 404 }),
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.report.verdict).toBe("CAUTION");
      expect(res.report.siteFacts?.fetchError?.code).toBe("DNS_FAILURE");
    }
  });

  it("URL shortener alone cannot return LOOKS_OK (minimum CAUTION in sync and server modes)", () => {
    const syncReport = analyze({ kind: "website", text: "https://bit.ly/3abc" });
    expect(syncReport.verdict).toBe("CAUTION");
    expect(syncReport.score).toBe(25);
    expect(syncReport.evidence.some((e) => e.id === "hidden_destination_caution")).toBe(true);

    const url = new URL("https://bit.ly/3abc");
    const serverReport = scoreWebsiteSignals({
      submittedUrl: url.toString(),
      normalizedUrl: url,
      fetchResult: {
        ok: true,
        finalUrl: "https://example.com/",
        httpStatus: 200,
        redirectChain: [url.toString(), "https://example.com/"],
        resolvedIps: ["93.184.216.34"],
        html: "<html><head><title>Example</title></head><body><p>Hello</p></body></html>",
        truncated: false,
        tls: { issuer: "DigiCert", validTo: "2027-06-01T00:00:00.000Z", daysRemaining: 157, tlsError: null },
      },
      pageInspection: inspectHtml("<html><head><title>Example</title></head><body><p>Hello</p></body></html>", "https://example.com/", now),
      rdap: { ok: true, data: { registeredAt: "2000-01-01T00:00:00.000Z", domainAgeDays: 9850, registrar: "IANA" } },
      dns: { ok: true, data: { a: ["93.184.216.34"], aaaa: [], mx: [], ns: ["ns1.example.com"], hasSpf: true, hasDmarc: true } },
      safeBrowsing: { evidence: [], source: { name: "Google Safe Browsing", status: "not_checked", detail: "No key" } },
      checkedAt: now,
    });
    expect(serverReport.verdict).toBe("CAUTION");
    expect(serverReport.evidence.some((e) => e.id === "hidden_destination_caution")).toBe(true);
  });

  it("RDAP failure for final domain forces minimum CAUTION with reason shown without inflating CAUTION into STOP", () => {
    const okUrl = new URL("https://example.com/");
    const lowSignalWithRdapFail = scoreWebsiteSignals({
      submittedUrl: okUrl.toString(),
      normalizedUrl: okUrl,
      fetchResult: {
        ok: true,
        finalUrl: okUrl.toString(),
        httpStatus: 200,
        redirectChain: [okUrl.toString()],
        resolvedIps: ["93.184.216.34"],
        html: "<html><head><title>Example</title></head><body><p>Hello</p></body></html>",
        truncated: false,
        tls: { issuer: "DigiCert", validTo: "2027-06-01T00:00:00.000Z", daysRemaining: 157, tlsError: null },
      },
      pageInspection: inspectHtml("<html><head><title>Example</title></head><body><p>Hello</p></body></html>", okUrl.toString(), now),
      rdap: { ok: false, error: "RDAP timed out" },
      dns: { ok: true, data: { a: ["93.184.216.34"], aaaa: [], mx: [], ns: ["ns1.example.com"], hasSpf: true, hasDmarc: true } },
      safeBrowsing: { evidence: [], source: { name: "Google Safe Browsing", status: "not_checked", detail: "No key" } },
      checkedAt: now,
    });
    expect(lowSignalWithRdapFail.verdict).toBe("CAUTION");
    expect(lowSignalWithRdapFail.score).toBe(25);
    const rdapEv = lowSignalWithRdapFail.evidence.find((e) => e.id === "rdap_lookup_failed");
    expect(rdapEv?.matchedText.join(" ")).toContain("RDAP timed out");

    const midUrl = new URL("https://hdfcbank-info.com/");
    const midSignalWithRdapFail = scoreWebsiteSignals({
      submittedUrl: midUrl.toString(),
      normalizedUrl: midUrl,
      fetchResult: {
        ok: true,
        finalUrl: midUrl.toString(),
        httpStatus: 200,
        redirectChain: [midUrl.toString()],
        resolvedIps: ["93.184.216.34"],
        html: "<html><head><title>Info</title></head><body><p>Hello</p></body></html>",
        truncated: false,
        tls: { issuer: "Let's Encrypt", validTo: "2027-06-01T00:00:00.000Z", daysRemaining: 157, tlsError: null },
      },
      pageInspection: inspectHtml("<html><head><title>Info</title></head><body><p>Hello</p></body></html>", midUrl.toString(), now),
      rdap: { ok: false, error: "RDAP HTTP 429" },
      dns: { ok: true, data: { a: ["93.184.216.34"], aaaa: [], mx: [], ns: ["ns1.example.com"], hasSpf: true, hasDmarc: true } },
      safeBrowsing: { evidence: [], source: { name: "Google Safe Browsing", status: "not_checked", detail: "No key" } },
      checkedAt: now,
    });
    expect(midSignalWithRdapFail.verdict).toBe("CAUTION");
    expect(midSignalWithRdapFail.score).toBe(35);
  });
});
