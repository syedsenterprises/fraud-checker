import type { Metadata } from "next";

export const SITE_URL = "https://fraud.syedsenterprises.org";
export const SUITE_URL = "https://security.syedsenterprises.org";
export const BRAND_NAME = "Fraud Checker by Syeds Enterprises";
export const ORG_NAME = "Syeds Enterprises";
export const FOUNDER_NAME = "Syed Shahed";
export const CONTACT_EMAIL = "founder@syedsenterprises.org";
export const LOCATION_LABEL = "Hyderabad, India";
export const LAST_UPDATED_ISO = "2026-12-27";
export const LAST_UPDATED_DISPLAY = "27 December 2026";

export interface FaqItem {
  question: string;
  answer: string;
}

/**
 * Shared answer-first FAQs displayed visibly on `/` and `/about`,
 * and emitted verbatim in FAQPage JSON-LD so structured data always matches visible copy.
 */
export const CORE_FAQS: FaqItem[] = [
  {
    question: "What is a digital arrest scam?",
    answer:
      "A digital arrest scam is a fraud where callers pretend to be police, CBI, customs, ED, or court officials and claim an FIR, parcel seizure, or warrant exists in your name, then pressure you to stay on a video call and transfer money to a 'verification' or 'safe' account. 'Digital arrest' does not exist in Indian law — cut the call immediately, tell a family member, and call 1930 if money moved.",
  },
  {
    question: "What should I do if I shared an OTP?",
    answer:
      "Call your bank or UPI provider immediately on its official helpline to freeze your account, block cards/UPI, and reset net-banking access. If any money moved, call the National Cyber Crime Helpline 1930 right away and file a report at cybercrime.gov.in. Change passwords from a clean device and turn on two-step verification.",
  },
  {
    question: "Is a bare UPI ID safe?",
    answer:
      "A bare UPI ID (such as name@okaxis) is marked CAUTION, not STOP and not green LOOKS OK. Anyone can receive money through a UPI ID, so confirm who owns it by calling the person on a number you already know and check the verified name in your UPI app before paying. Remember: entering a UPI PIN only sends money out and is never needed to receive money.",
  },
  {
    question: "How does Fraud Checker decide STOP?",
    answer:
      "A deterministic rule engine scores concrete evidence from 0 to 100 (STOP at 60+, CAUTION at 25–59, LOOKS OK under 25). High-danger rules — such as OTP/PIN requests, digital-arrest threats, remote-access app installs, fake app-store domains, APK installs from strangers, safe-account transfers, and UPI refund traps — force an immediate Hard-rule STOP floored at 90/100. Optional Gemini AI only explains the rule evidence and never changes the verdict or score.",
  },
  {
    question: "Which languages are supported?",
    answer:
      "Core UI controls, verdicts, share summaries, read-aloud tags, and optional Gemini explanations support 14 options: English, Hinglish (Roman Hindi), Hindi, Bengali, Telugu, Marathi, Tamil, Urdu (with RTL layout), Gujarati, Kannada, Malayalam, Punjabi, Odia, and Assamese. Evidence rule titles remain in English with localised explanations.",
  },
  {
    question: "Is my data stored?",
    answer:
      "No. Fraud Checker has no user accounts and does not store messages, checked URLs, uploaded screenshots, emails, phone numbers, or passwords. Message, App, Call, UPI/QR decoding, and local Privacy Shield tools run in your browser. Website checks, optional AI explanations, consented screenshot text extraction, and optional email breach checks are processed transiently in memory and discarded. Only optional UI preferences (language and Elder Mode) are saved in your browser's local storage and can be cleared in one click at /data-rights.",
  },
];

export function buildPageMetadata(params: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  const fullTitle = `${params.title} — ${BRAND_NAME}`;
  const canonicalUrl = params.path === "/" ? SITE_URL : `${SITE_URL}${params.path}`;
  return {
    title: fullTitle,
    description: params.description,
    alternates: { canonical: params.path },
    openGraph: {
      title: fullTitle,
      description: params.description,
      url: canonicalUrl,
      type: "website",
      locale: "en_IN",
      siteName: BRAND_NAME,
      images: [{ url: "/icon-512.png", width: 512, height: 512, alt: "Fraud Checker shield mark" }],
    },
    twitter: {
      card: "summary",
      title: fullTitle,
      description: params.description,
      images: ["/icon-512.png"],
    },
  };
}

export function buildOrganizationJsonLd() {
  return {
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: ORG_NAME,
    url: SITE_URL,
    email: CONTACT_EMAIL,
    founder: {
      "@type": "Person",
      name: FOUNDER_NAME,
    },
    address: {
      "@type": "PostalAddress",
      addressLocality: "Hyderabad",
      addressRegion: "Telangana",
      addressCountry: "IN",
    },
  };
}

export function buildFaqJsonLd(faqs: FaqItem[]) {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: f.answer,
      },
    })),
  };
}

export function buildHomeJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationJsonLd(),
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: BRAND_NAME,
        publisher: { "@id": `${SITE_URL}/#organization` },
        inLanguage: [
          "en-IN",
          "hi-IN",
          "bn-IN",
          "te-IN",
          "mr-IN",
          "ta-IN",
          "ur-IN",
          "gu-IN",
          "kn-IN",
          "ml-IN",
          "pa-IN",
          "or-IN",
          "as-IN",
        ],
      },
      {
        "@type": "WebApplication",
        "@id": `${SITE_URL}/#webapp`,
        name: BRAND_NAME,
        url: SITE_URL,
        applicationCategory: "SecurityApplication",
        operatingSystem: "Any (Web / PWA)",
        isAccessibleForFree: true,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "INR",
        },
        creator: { "@id": `${SITE_URL}/#organization` },
        description:
          "Rules-based scam checker across 7 checkers (Message, Website, App, Call, UPI/QR, Screenshot, Privacy Shield) and 14 Indian languages, with optional Gemini plain-language explanations.",
      },
      buildFaqJsonLd(CORE_FAQS),
    ],
  };
}

export function buildAboutJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationJsonLd(),
      buildFaqJsonLd(CORE_FAQS),
    ],
  };
}
