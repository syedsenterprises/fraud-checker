import {
  FOUNDER_NAME,
  LAST_UPDATED_DISPLAY,
  LAST_UPDATED_ISO,
  ORG_NAME,
  SITE_URL,
} from "./seo";

export interface OfficialSourceLink {
  label: string;
  url: string;
  note: string;
}

export interface ScamGuide {
  slug: "digital-arrest-scam" | "upi-refund-scam" | "fake-kyc-scam" | "otp-scam";
  title: string;
  shortTitle: string;
  description: string;
  directAnswer: string;
  whatItIs: string[];
  redFlags: string[];
  whatToDoNow: string[];
  howToCheck: {
    tabLabel: string;
    instructions: string;
    samplePrompt: string;
  };
  officialSources: OfficialSourceLink[];
}

export const SCAM_GUIDES: ScamGuide[] = [
  {
    slug: "digital-arrest-scam",
    title: "Digital Arrest Scam: What It Is, Red Flags & What to Do",
    shortTitle: "Digital Arrest Scam",
    description:
      "Plain-language guide to fake police, CBI, customs, and 'digital arrest' video-call scams in India: warning signs, why digital arrest does not exist in law, and immediate 1930 steps.",
    directAnswer:
      "'Digital arrest' does not exist in Indian law. Real police, CBI, ED, customs, or courts never arrest people over phone or video calls, never forbid you from speaking to family, and never ask you to transfer savings to a 'safe' or 'RBI verification' account.",
    whatItIs: [
      "Callers pose as courier staff, TRAI/telecom officers, police, CBI, Enforcement Directorate (ED), NCB, or judges. They claim a parcel in your name contained contraband or that your Aadhaar/bank account is linked to money laundering.",
      "They switch you to a video call showing a staged police room or fake warrant PDF, declare you under 'digital surveillance' or 'digital arrest', and demand that you keep the camera on and transfer your money for 'verification'.",
    ],
    redFlags: [
      "Caller uses terms like 'digital arrest', 'online custody', or 'non-bailable warrant on WhatsApp'.",
      "You are told to stay continuously on a video or audio call and not tell your spouse, parents, or bank staff.",
      "Caller demands a transfer to an 'RBI verification account', 'safe account', 'escrow account', or court deposit.",
      "Short countdown pressure (for example, 'transfer within 30 minutes or local police will arrest you').",
    ],
    whatToDoNow: [
      "If you already transferred money or shared banking credentials, call the National Cyber Crime Helpline 1930 immediately and alert your bank's fraud helpline.",
      "Disconnect the call right away — do not argue or try to 'prove innocence' on the call.",
      "Speak to a family member or trusted friend immediately, even if the caller threatened secrecy.",
      "Preserve screenshots, caller numbers, fake warrant files, and UTR/transaction references, then report at cybercrime.gov.in and Sanchar Saathi (Chakshu).",
    ],
    howToCheck: {
      tabLabel: "Call or Message / Social checker",
      instructions:
        "Open the Call tab (or paste their WhatsApp message in Message / Social). Answering 'Yes' to arrest/legal threats or 'safe account' transfers triggers an immediate Hard-rule STOP (90/100+).",
      samplePrompt:
        "An FIR is registered against you and you are under digital arrest. Stay on the video call and transfer funds to the RBI verification account.",
    },
    officialSources: [
      {
        label: "National Cyber Crime Reporting Portal (MHA / I4C)",
        url: "https://cybercrime.gov.in",
        note: "Official portal for reporting cyber fraud and financial scams (Helpline: 1930).",
      },
      {
        label: "Sanchar Saathi — Chakshu (Department of Telecommunications)",
        url: "https://sancharsaathi.gov.in",
        note: "Report suspected fraud communications received over calls, SMS, or WhatsApp.",
      },
      {
        label: "RBI Public Awareness (RBI Kehta Hai)",
        url: "https://rbikehtahai.rbi.org.in",
        note: "Official Reserve Bank of India consumer safety guidance.",
      },
    ],
  },
  {
    slug: "upi-refund-scam",
    title: "UPI Refund & Collect-Request Scam: How PIN Traps Work",
    shortTitle: "UPI Refund Scam",
    description:
      "Learn how scammers use UPI collect requests, QR codes, and mismatched payment notes to pull money out of your account while promising a refund, cashback, or prize.",
    directAnswer:
      "Entering your UPI PIN or scanning a payment QR code ONLY sends money OUT of your bank account — it is never required to receive a refund, cashback, salary, or Marketplace buyer payment.",
    whatItIs: [
      "A scammer pretends to be an e-commerce refund agent, airline helpdesk, OLX/Marketplace buyer, or reward executive and claims money is ready to be credited to you.",
      "They send a UPI collect request or a QR code (often putting misleading text like 'Refund Rs 2,499' in the note field) and ask you to approve it with your UPI PIN.",
    ],
    redFlags: [
      "Someone asks you to scan a QR code or enter your UPI PIN to 'receive' or 'claim' money.",
      "A UPI payment note (tn) says 'Refund ₹500' while the actual payment amount (am) is ₹5,000.",
      "Unexpected collect request appearing inside Google Pay, PhonePe, Paytm, or BHIM during a call.",
      "Promises of lottery prizes, cashback rewards, job registration refunds, or loan disbursals tied to a UPI request.",
    ],
    whatToDoNow: [
      "If money left your account, call 1930 immediately and report the transaction inside your UPI app and bank helpline.",
      "Decline and block any unexpected UPI collect request immediately.",
      "Never scan a QR code sent by a stranger claiming they want to pay you.",
      "Save the UPI Reference / UTR ID, payee VPA handle, and chat screenshots, and file a report at cybercrime.gov.in.",
    ],
    howToCheck: {
      tabLabel: "UPI / QR checker",
      instructions:
        "Upload the QR image (decoded locally in your browser) or paste the upi:// link in the UPI / QR tab. Fraud Checker shows payee address (pa), name (pn), amount (am), and note (tn) before the verdict, flags note/amount mismatches, and triggers Hard-rule STOP when the context is a refund, prize, job, or loan.",
      samplePrompt: "upi://pay?pa=refunddesk@ybl&pn=Refund%20Team&am=2499&tn=Flipkart%20refund",
    },
    officialSources: [
      {
        label: "NPCI — UPI Safety & Consumer Awareness",
        url: "https://www.npci.org.in",
        note: "Official National Payments Corporation of India information on UPI.",
      },
      {
        label: "National Cyber Crime Reporting Portal",
        url: "https://cybercrime.gov.in",
        note: "Report unauthorised UPI fraud transfers (call 1930 immediately).",
      },
      {
        label: "RBI Kehta Hai — Safe Digital Banking",
        url: "https://rbikehtahai.rbi.org.in",
        note: "Official RBI advisories on PIN and QR code safety.",
      },
    ],
  },
  {
    slug: "fake-kyc-scam",
    title: "Fake KYC, Account-Block & Malicious APK Scams",
    shortTitle: "Fake KYC Scam",
    description:
      "How to spot fake bank, SIM, FASTag, and electricity-bill KYC messages that push look-alike phishing websites, remote-access apps, or SMS-stealing APK files.",
    directAnswer:
      "Banks, telecom operators, and utilities do not ask you to complete KYC through random SMS links, personal WhatsApp numbers, remote-access apps (like AnyDesk), or downloadable .apk files.",
    whatItIs: [
      "Victims receive an urgent SMS or WhatsApp message warning that their bank account, credit card, SIM card, PAN/Aadhaar link, or electricity connection will be blocked tonight unless KYC is updated.",
      "The message links either to a look-alike phishing site asking for net-banking login and OTP, or to a malicious Android .apk file / AnyDesk session that silently forwards incoming SMS OTPs to the attacker.",
    ],
    redFlags: [
      "Threats that your bank account, SIM, or electricity will be disconnected 'today' or 'within 24 hours'.",
      "Links on non-official domains borrowing bank names (for example, sbi-kyc-update.xyz or shortened bit.ly links).",
      "Requests to install an .apk file sent over WhatsApp/SMS or grant SMS + Accessibility permissions.",
      "A 'support executive' asking you to install AnyDesk, TeamViewer, QuickSupport, or RustDesk.",
    ],
    whatToDoNow: [
      "If you entered credentials, shared an OTP, or lost money, call 1930 and your bank's official number immediately to freeze access.",
      "If you installed an APK sent by a caller/message, turn on Airplane Mode immediately, revoke Accessibility/Device Admin/SMS permissions, uninstall the app, and change passwords from a clean device.",
      "Never click links inside block-threat SMS messages — open your bank's official app independently or visit your branch.",
      "Report the phishing link and sender number on Sanchar Saathi (Chakshu) and cybercrime.gov.in.",
    ],
    howToCheck: {
      tabLabel: "Website, App, or Message checker",
      instructions:
        "Paste the SMS into Message / Social, inspect the link in Website (for domain age, TLS, redirects, and credential forms), or check the app/permissions in the App tab.",
      samplePrompt:
        "Dear Customer, your SBI account will be blocked today due to pending KYC. Update immediately at http://sbi-kyc-update.xyz/verify",
    },
    officialSources: [
      {
        label: "RBI Official Website",
        url: "https://www.rbi.org.in",
        note: "Verify regulated bank links and RBI customer advisories.",
      },
      {
        label: "Sanchar Saathi (DoT)",
        url: "https://sancharsaathi.gov.in",
        note: "Report KYC phishing SMS/calls via Chakshu and review SIMs issued in your name.",
      },
      {
        label: "National Cyber Crime Reporting Portal",
        url: "https://cybercrime.gov.in",
        note: "Official reporting portal and 1930 helpline.",
      },
    ],
  },
  {
    slug: "otp-scam",
    title: "OTP, PIN & Screen-Share Theft: How to Protect & Recover",
    shortTitle: "OTP & PIN Scam",
    description:
      "Why nobody legitimate ever asks for your OTP, ATM/UPI PIN, or CVV, how scammers trick people into reading or screen-sharing codes, and exact recovery steps if you shared one.",
    directAnswer:
      "No genuine bank employee, RBI officer, courier agent, or customer-care executive will ever ask you to read out, forward, or type an OTP, UPI PIN, ATM PIN, or CVV on a call or link.",
    whatItIs: [
      "Attackers initiate a login, card payment, beneficiary addition, or UPI mandate on your account, triggering a real OTP from your bank to your phone.",
      "They call pretending to cancel an accidental charge, redeem expiring reward points, reschedule a parcel delivery, or upgrade your credit card limit, and ask for the 'verification code' you just received — or watch it pop up via screen sharing.",
    ],
    redFlags: [
      "Caller asks for an OTP to 'cancel' a transaction, 'stop' a card charge, or 'redeem' reward points.",
      "SMS from your real bank explicitly says 'Do not share this OTP', while the person on the phone claims it is just a routine reference code.",
      "Caller asks you to share your screen on WhatsApp, Google Meet, AnyDesk, or TeamViewer while logging in.",
      "Hinglish/local-language pressure such as 'turant OTP batao warna card block ho jayega'.",
    ],
    whatToDoNow: [
      "If you shared an OTP, PIN, CVV, or password, call your bank's official helpline immediately to block the card, UPI, and net-banking session — and call 1930 right away if money moved.",
      "Cut any ongoing call and stop screen sharing or turn on Airplane Mode if a remote-access app was installed.",
      "Change passwords from a clean device and enable two-step verification on your email and financial accounts.",
      "Save call logs, SMS screenshots, and transaction alerts and report at cybercrime.gov.in and Sanchar Saathi (Chakshu).",
    ],
    howToCheck: {
      tabLabel: "Message / Social or Call checker",
      instructions:
        "Paste the message or call notes into Fraud Checker. Requests to share an OTP/PIN trigger an automatic Hard-rule STOP (90/100+), whereas genuine bank warnings saying 'Do not share this OTP' are recognised via negation rules and score 0 (LOOKS OK).",
      samplePrompt:
        "Calling from customer care: your credit card reward points expire tonight. Please share the OTP sent to your mobile to redeem.",
    },
    officialSources: [
      {
        label: "RBI Kehta Hai — Never Share OTP / PIN / CVV",
        url: "https://rbikehtahai.rbi.org.in",
        note: "Official RBI consumer education campaign.",
      },
      {
        label: "National Cyber Crime Reporting Portal",
        url: "https://cybercrime.gov.in",
        note: "Call 1930 immediately if an OTP theft caused financial loss.",
      },
      {
        label: "Sanchar Saathi — Chakshu",
        url: "https://sancharsaathi.gov.in",
        note: "Report fraudulent callers impersonating banks or couriers.",
      },
    ],
  },
];

export function getGuideBySlug(slug: string): ScamGuide | undefined {
  return SCAM_GUIDES.find((g) => g.slug === slug);
}

export function buildGuideJsonLd(guide: ScamGuide) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.description,
    datePublished: LAST_UPDATED_ISO,
    dateModified: LAST_UPDATED_ISO,
    inLanguage: "en-IN",
    mainEntityOfPage: `${SITE_URL}/guides/${guide.slug}`,
    author: {
      "@type": "Person",
      name: FOUNDER_NAME,
    },
    publisher: {
      "@type": "Organization",
      name: ORG_NAME,
      url: SITE_URL,
    },
  };
}

export { LAST_UPDATED_DISPLAY, LAST_UPDATED_ISO };
