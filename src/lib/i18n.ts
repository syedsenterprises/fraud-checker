import type { CheckerKind, Verdict } from "./engine";
import { EAST_NORTH_LOCALES } from "./i18n/east-north";
import { SOUTH_WEST_LOCALES } from "./i18n/south-west";

export type Language =
  | "en"
  | "hinglish"
  | "hi"
  | "bn"
  | "te"
  | "mr"
  | "ta"
  | "ur"
  | "gu"
  | "kn"
  | "ml"
  | "pa"
  | "or"
  | "as";

export interface LanguageOption {
  id: Language;
  nativeLabel: string;
  englishLabel: string;
  speechLang: string;
  dir: "ltr" | "rtl";
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { id: "en", nativeLabel: "English", englishLabel: "English", speechLang: "en-IN", dir: "ltr" },
  { id: "hinglish", nativeLabel: "Hinglish", englishLabel: "Hinglish (Roman Hindi)", speechLang: "en-IN", dir: "ltr" },
  { id: "hi", nativeLabel: "हिन्दी", englishLabel: "Hindi", speechLang: "hi-IN", dir: "ltr" },
  { id: "bn", nativeLabel: "বাংলা", englishLabel: "Bengali", speechLang: "bn-IN", dir: "ltr" },
  { id: "te", nativeLabel: "తెలుగు", englishLabel: "Telugu", speechLang: "te-IN", dir: "ltr" },
  { id: "mr", nativeLabel: "मराठी", englishLabel: "Marathi", speechLang: "mr-IN", dir: "ltr" },
  { id: "ta", nativeLabel: "தமிழ்", englishLabel: "Tamil", speechLang: "ta-IN", dir: "ltr" },
  { id: "ur", nativeLabel: "اردو", englishLabel: "Urdu", speechLang: "ur-IN", dir: "rtl" },
  { id: "gu", nativeLabel: "ગુજરાતી", englishLabel: "Gujarati", speechLang: "gu-IN", dir: "ltr" },
  { id: "kn", nativeLabel: "ಕನ್ನಡ", englishLabel: "Kannada", speechLang: "kn-IN", dir: "ltr" },
  { id: "ml", nativeLabel: "മലയാളം", englishLabel: "Malayalam", speechLang: "ml-IN", dir: "ltr" },
  { id: "pa", nativeLabel: "ਪੰਜਾਬੀ", englishLabel: "Punjabi", speechLang: "pa-IN", dir: "ltr" },
  { id: "or", nativeLabel: "ଓଡ଼ିଆ", englishLabel: "Odia", speechLang: "or-IN", dir: "ltr" },
  { id: "as", nativeLabel: "অসমীয়া", englishLabel: "Assamese", speechLang: "as-IN", dir: "ltr" },
];

export function getLanguageMeta(lang: Language): LanguageOption {
  return LANGUAGE_OPTIONS.find((l) => l.id === lang) ?? LANGUAGE_OPTIONS[0];
}

export function getLanguageDirection(lang: Language): "ltr" | "rtl" {
  return getLanguageMeta(lang).dir;
}

export interface UiStrings {
  appName: string;
  byline: string;
  taglinePrefix: string;
  taglineStop: string;
  languageLabel: string;
  elderMode: string;
  elderModeHint: string;
  tabs: Record<CheckerKind, string>;
  comingSoon: string;
  verdictLabel: Record<Verdict, string>;
  verdictSub: Record<Verdict, string>;
  elderVerdictSub: Record<Verdict, string>;
  headings: {
    verdict: string;
    riskScore: string;
    confidence: string;
    scamType: string;
    hardRuleStop: string;
    aiExplanation: string;
    scammerGoal: string;
    nextSteps: string;
    scoreBreakdown: string;
    sourcesChecked: string;
    detailsSpotted: string;
    reportAndShare: string;
    tryExample: string;
    trySafeSite: string;
  };
  buttons: {
    checkNow: string;
    inspectWebsite: string;
    inspecting: string;
    clear: string;
    copySummary: string;
    shareWhatsApp: string;
    call1930: string;
    reportCybercrime: string;
    readAloud: string;
    stopReading: string;
    explainWithAi: string;
    explaining: string;
    backToTop: string;
  };
  messages: {
    messageLabel: string;
    websiteLabel: string;
    messagePrivacy: string;
    websitePrivacy: string;
    footerDisclaimer: string;
    copied: string;
    copyFailed: string;
    shareWithheld: string;
    aiUnavailableNoKey: string;
    aiUnavailableError: string;
    readAloudUnavailable: string;
    noRulesMatched: string;
    elderSimpleStepsNote: string;
  };
  summary: {
    verdict: string;
    type: string;
    warningSigns: string;
    whatToDo: string;
    noMatch: string;
    reportLine: string;
    withheldNote: Record<CheckerKind, string>;
    hardRuleNote: string;
  };
}

const CORE_LOCALES: Record<"en" | "hinglish" | "hi", UiStrings> = {
  en: {
    appName: "Fraud Checker",
    byline: "by Syeds Enterprises",
    taglinePrefix: "Paste anything suspicious. Know in seconds whether to",
    taglineStop: "STOP",
    languageLabel: "Language",
    elderMode: "Elder Mode",
    elderModeHint: "Larger text, bigger buttons, simpler words, higher contrast",
    tabs: {
      message: "Message / Social",
      website: "Website",
      app: "App",
      call: "Call",
      upi: "UPI / QR",
      screenshot: "Screenshot",
      privacy: "Privacy Shield",
    },
    comingSoon: "Coming soon",
    verdictLabel: { STOP: "STOP", CAUTION: "CAUTION", LOOKS_OK: "LOOKS OK" },
    verdictSub: {
      STOP: "Strong scam signals. Do not reply, pay, click or share anything.",
      CAUTION: "Warning signs found or inspection incomplete. Verify independently before you act.",
      LOOKS_OK: "No known scam patterns found. That is not a guarantee, so stay alert.",
    },
    elderVerdictSub: {
      STOP: "Do NOT pay, reply, or share any code. Stop right now and talk to family.",
      CAUTION: "Be careful. Check with family or call your bank's official number first.",
      LOOKS_OK: "No clear danger found, but still never share OTP or PIN.",
    },
    headings: {
      verdict: "Verdict",
      riskScore: "Risk score",
      confidence: "Confidence",
      scamType: "Scam type",
      hardRuleStop: "Hard-rule STOP",
      aiExplanation: "AI explanation (Gemini) — verdict by rules",
      scammerGoal: "What the scammer wants",
      nextSteps: "Do this now",
      scoreBreakdown: "Score breakdown",
      sourcesChecked: "Sources checked / not checked",
      detailsSpotted: "Details we spotted",
      reportAndShare: "Report and share",
      tryExample: "Try a real example",
      trySafeSite: "Try a safe reference site",
    },
    buttons: {
      checkNow: "Check now",
      inspectWebsite: "Inspect website",
      inspecting: "Inspecting website…",
      clear: "Clear",
      copySummary: "Copy summary",
      shareWhatsApp: "Share on WhatsApp",
      call1930: "Call 1930 · Cyber fraud helpline",
      reportCybercrime: "Report at cybercrime.gov.in",
      readAloud: "Read aloud",
      stopReading: "Stop reading",
      explainWithAi: "Explain in plain words (AI)",
      explaining: "Generating explanation…",
      backToTop: "Back to top",
    },
    messages: {
      messageLabel: "Paste the message, social post, link or number",
      websiteLabel: "Paste the website URL or domain to inspect",
      messagePrivacy:
        "Links, phone numbers, UPI IDs, emails, amounts and deadlines are picked out automatically. Your message text is checked on this device and is not uploaded.",
      websitePrivacy:
        "This website URL is sent to our server so the server can safely fetch and inspect the page, redirects, TLS certificate, DNS and domain age. We do not store checked URLs or page content.",
      footerDisclaimer:
        "Fraud Checker by Syeds Enterprises gives a rules-based risk assessment, not a guarantee. Results explain which warning signs were found. When in doubt, verify through official channels.",
      copied: "Summary copied.",
      copyFailed: "Copy failed. Select and copy manually.",
      shareWithheld: "Shared summaries include the verdict and warning signs only, never your original",
      aiUnavailableNoKey:
        "AI explanation not available (GEMINI_API_KEY is not configured on the server). The rule-based verdict and evidence below are complete.",
      aiUnavailableError:
        "AI explanation not available right now. The rule-based verdict and evidence below remain valid.",
      readAloudUnavailable: "No voice is available for this language in your browser.",
      noRulesMatched: "None of our scam rules matched. Score: 0.",
      elderSimpleStepsNote: "Top steps shown in simple view. Scroll down for full technical breakdown.",
    },
    summary: {
      verdict: "Verdict",
      type: "Type",
      warningSigns: "Warning signs",
      whatToDo: "What to do",
      noMatch: "No known scam patterns matched",
      reportLine: "Report fraud: call 1930 or visit https://cybercrime.gov.in",
      hardRuleNote: "hard-rule STOP",
      withheldNote: {
        message: "(Original message not included.)",
        website: "(Checked URL not included.)",
        app: "(Submitted app link/details not included.)",
        call: "(Caller number/notes not included.)",
        upi: "(UPI ID / QR data not included.)",
        screenshot: "(Screenshot or extracted text not included.)",
        privacy: "(Submitted data not included.)",
      },
    },
  },
  hinglish: {
    appName: "Fraud Checker",
    byline: "Syeds Enterprises dwara",
    taglinePrefix: "Koi bhi shak wala message ya link paste karein. Secondon mein jaanein kab",
    taglineStop: "RUKNA HAI",
    languageLabel: "Bhasha",
    elderMode: "Elder Mode",
    elderModeHint: "Bada text, bade button, aasaan shabd, zyada contrast",
    tabs: {
      message: "Message / Social",
      website: "Website",
      app: "App",
      call: "Call",
      upi: "UPI / QR",
      screenshot: "Screenshot",
      privacy: "Privacy Shield",
    },
    comingSoon: "Jald aa raha hai",
    verdictLabel: { STOP: "RUKO (STOP)", CAUTION: "SAVDHAAN", LOOKS_OK: "THEEK LAGTA HAI" },
    verdictSub: {
      STOP: "Bahut gambhir scam ke sanket hain. Reply, payment, click ya OTP share bilkul mat karein.",
      CAUTION: "Kuch khatre ke sanket mile ya jaanch poori nahi hui. Aage badhne se pehle khud verify karein.",
      LOOKS_OK: "Koi jaana-pahchana scam pattern nahi mila. Yeh guarantee nahi hai, savdhaan rahein.",
    },
    elderVerdictSub: {
      STOP: "Paisa mat bhejein, reply mat karein, OTP mat batayein. Turant parivaar se baat karein.",
      CAUTION: "Dhyan rakhein. Pehle parivaar ya bank ke official number par poochhein.",
      LOOKS_OK: "Abhi koi khatra nahi dikha, par OTP ya PIN kabhi kisi ko na batayein.",
    },
    headings: {
      verdict: "Faisla",
      riskScore: "Risk score",
      confidence: "Vishwas",
      scamType: "Scam ka prakaar",
      hardRuleStop: "Hard-rule STOP",
      aiExplanation: "AI samjhaava (Gemini) — faisla rules se",
      scammerGoal: "Thag kya chahta hai",
      nextSteps: "Abhi yeh karein",
      scoreBreakdown: "Score ka hisaab",
      sourcesChecked: "Kaun se source check hue",
      detailsSpotted: "Mili hui jaankari",
      reportAndShare: "Report aur share karein",
      tryExample: "Ek asli udaharan dekhein",
      trySafeSite: "Ek safe site check karein",
    },
    buttons: {
      checkNow: "Abhi check karein",
      inspectWebsite: "Website check karein",
      inspecting: "Check ho raha hai…",
      clear: "Saaf karein",
      copySummary: "Summary copy karein",
      shareWhatsApp: "WhatsApp par bhejein",
      call1930: "1930 par call karein · Cyber helpline",
      reportCybercrime: "cybercrime.gov.in par report karein",
      readAloud: "Padhkar sunayein",
      stopReading: "Band karein",
      explainWithAi: "Aasaan shabdon mein samjhein (AI)",
      explaining: "Samjhaya ja raha hai…",
      backToTop: "Upar wapas jayein",
    },
    messages: {
      messageLabel: "Message, social post, link ya number paste karein",
      websiteLabel: "Website ka URL ya domain paste karein",
      messagePrivacy:
        "Links, phone number, UPI ID, email, amount aur deadline apne aap nikal liye jaate hain. Aapka message is device par hi check hota hai, upload nahi hota.",
      websitePrivacy:
        "Yeh URL hamare server par jaata hai taaki page, redirects, TLS, DNS aur domain age surakshit tareeke se check ho sakein. Hum URL ya page save nahi karte.",
      footerDisclaimer:
        "Fraud Checker (Syeds Enterprises) rules par aadharit risk check deta hai, guarantee nahi. Shak hone par hamesha official app ya number se verify karein.",
      copied: "Summary copy ho gayi.",
      copyFailed: "Copy nahi hua. Khud select karke copy karein.",
      shareWithheld: "Share ki gayi summary mein sirf faisla aur sanket hote hain, aapka asli",
      aiUnavailableNoKey:
        "AI samjhaava uplabdh nahi hai (server par GEMINI_API_KEY set nahi hai). Neeche rules ka poora faisla bilkul sahi hai.",
      aiUnavailableError:
        "Abhi AI samjhaava uplabdh nahi hai. Neeche rules ka faisla aur saboot bilkul valid hain.",
      readAloudUnavailable: "Is browser mein is bhasha ke liye voice uplabdh nahi hai.",
      noRulesMatched: "Koi scam rule match nahi hua. Score: 0.",
      elderSimpleStepsNote: "Aasaan mode mein upar mukhya kadam dikhaye gaye hain.",
    },
    summary: {
      verdict: "Faisla",
      type: "Prakaar",
      warningSigns: "Khatre ke sanket",
      whatToDo: "Kya karein",
      noMatch: "Koi jaana-pahchana scam pattern nahi mila",
      reportLine: "Fraud report karein: 1930 par call karein ya https://cybercrime.gov.in dekhein",
      hardRuleNote: "hard-rule STOP",
      withheldNote: {
        message: "(Asli message shamil nahi hai.)",
        website: "(Check kiya gaya URL shamil nahi hai.)",
        app: "(App link/jaankari shamil nahi hai.)",
        call: "(Caller number/notes shamil nahi hain.)",
        upi: "(UPI ID / QR data shamil nahi hai.)",
        screenshot: "(Screenshot ya text shamil nahi hai.)",
        privacy: "(Diya gaya data shamil nahi hai.)",
      },
    },
  },
  hi: {
    appName: "फ़्रॉड चेकर",
    byline: "सैयद एंटरप्राइजेज़ द्वारा",
    taglinePrefix: "कोई भी संदिग्ध मैसेज या लिंक यहाँ पेस्ट करें। सेकंडों में जानें कब",
    taglineStop: "रुकना है",
    languageLabel: "भाषा",
    elderMode: "वरिष्ठ मोड",
    elderModeHint: "बड़ा अक्षर, बड़े बटन, आसान शब्द, साफ़ रंग",
    tabs: {
      message: "मैसेज / सोशल",
      website: "वेबसाइट",
      app: "ऐप",
      call: "कॉल",
      upi: "UPI / QR",
      screenshot: "स्क्रीनशॉट",
      privacy: "प्राइवेसी शील्ड",
    },
    comingSoon: "जल्द आ रहा है",
    verdictLabel: { STOP: "रुकें (STOP)", CAUTION: "सावधान", LOOKS_OK: "ठीक लगता है" },
    verdictSub: {
      STOP: "गंभीर ठगी के संकेत हैं। जवाब न दें, पैसे न भेजें, क्लिक या OTP साझा न करें।",
      CAUTION: "चेतावनी के संकेत मिले हैं या जाँच अधूरी है। आगे बढ़ने से पहले खुद जाँचें।",
      LOOKS_OK: "कोई ज्ञात ठगी पैटर्न नहीं मिला। यह गारंटी नहीं है, इसलिए सतर्क रहें।",
    },
    elderVerdictSub: {
      STOP: "पैसे न भेजें, जवाब न दें, कोई कोड न बताएँ। तुरंत परिवार से बात करें।",
      CAUTION: "सावधान रहें। पहले परिवार या बैंक के आधिकारिक नंबर पर पूछें।",
      LOOKS_OK: "अभी बड़ा ख़तरा नहीं दिखा, पर OTP या PIN कभी किसी को न बताएँ।",
    },
    headings: {
      verdict: "निष्कर्ष",
      riskScore: "ख़तरे का स्कोर",
      confidence: "विश्वास स्तर",
      scamType: "ठगी का प्रकार",
      hardRuleStop: "Hard-rule STOP",
      aiExplanation: "AI व्याख्या (Gemini) — निष्कर्ष नियमों द्वारा",
      scammerGoal: "ठग क्या चाहता है",
      nextSteps: "अभी यह करें",
      scoreBreakdown: "स्कोर का विवरण",
      sourcesChecked: "जाँचे गए / न जाँचे गए स्रोत",
      detailsSpotted: "पहचानी गई जानकारी",
      reportAndShare: "रिपोर्ट और शेयर करें",
      tryExample: "एक उदाहरण आज़माएँ",
      trySafeSite: "एक सुरक्षित साइट जाँचें",
    },
    buttons: {
      checkNow: "अभी जाँचें",
      inspectWebsite: "वेबसाइट जाँचें",
      inspecting: "जाँच जारी है…",
      clear: "साफ़ करें",
      copySummary: "सारांश कॉपी करें",
      shareWhatsApp: "WhatsApp पर भेजें",
      call1930: "1930 पर कॉल करें · साइबर हेल्पलाइन",
      reportCybercrime: "cybercrime.gov.in पर रिपोर्ट करें",
      readAloud: "पढ़कर सुनाएँ",
      stopReading: "बोलना बंद करें",
      explainWithAi: "आसान भाषा में समझें (AI)",
      explaining: "व्याख्या तैयार हो रही है…",
      backToTop: "ऊपर वापस जाएँ",
    },
    messages: {
      messageLabel: "मैसेज, सोशल पोस्ट, लिंक या नंबर पेस्ट करें",
      websiteLabel: "जाँचने के लिए वेबसाइट URL या डोमेन पेस्ट करें",
      messagePrivacy:
        "लिंक, फ़ोन नंबर, UPI ID, ईमेल, राशि और समय-सीमा अपने आप पहचानी जाती है। आपका मैसेज इसी डिवाइस पर जाँचा जाता है, अपलोड नहीं होता।",
      websitePrivacy:
        "पेज, रीडायरेक्ट, TLS प्रमाणपत्र, DNS और डोमेन आयु जाँचने के लिए यह URL हमारे सर्वर पर जाता है। हम URL या पेज सहेजते नहीं हैं।",
      footerDisclaimer:
        "फ़्रॉड चेकर (सैयद एंटरप्राइजेज़) नियमों पर आधारित जोखिम आकलन देता है, गारंटी नहीं। शक होने पर हमेशा आधिकारिक माध्यम से जाँच करें।",
      copied: "सारांश कॉपी हो गया।",
      copyFailed: "कॉपी नहीं हुआ। कृपया खुद चुनकर कॉपी करें।",
      shareWithheld: "शेयर किए गए सारांश में केवल निष्कर्ष और संकेत होते हैं, आपका मूल",
      aiUnavailableNoKey:
        "AI व्याख्या उपलब्ध नहीं है (सर्वर पर GEMINI_API_KEY सेट नहीं है)। नीचे नियम-आधारित निष्कर्ष पूरा है।",
      aiUnavailableError:
        "अभी AI व्याख्या उपलब्ध नहीं है। नीचे नियम-आधारित निष्कर्ष और प्रमाण मान्य हैं।",
      readAloudUnavailable: "इस ब्राउज़र में इस भाषा के लिए आवाज़ उपलब्ध नहीं है।",
      noRulesMatched: "कोई ठगी नियम मेल नहीं खाया। स्कोर: 0।",
      elderSimpleStepsNote: "वरिष्ठ मोड में ऊपर सबसे ज़रूरी कदम दिखाए गए हैं।",
    },
    summary: {
      verdict: "निष्कर्ष",
      type: "प्रकार",
      warningSigns: "चेतावनी संकेत",
      whatToDo: "क्या करें",
      noMatch: "कोई ज्ञात ठगी पैटर्न नहीं मिला",
      reportLine: "ठगी की रिपोर्ट करें: 1930 पर कॉल करें या https://cybercrime.gov.in पर जाएँ",
      hardRuleNote: "hard-rule STOP",
      withheldNote: {
        message: "(मूल मैसेज शामिल नहीं है।)",
        website: "(जाँचा गया URL शामिल नहीं है।)",
        app: "(ऐप लिंक/विवरण शामिल नहीं है।)",
        call: "(कॉलर नंबर/नोट शामिल नहीं हैं।)",
        upi: "(UPI ID / QR डेटा शामिल नहीं है।)",
        screenshot: "(स्क्रीनशॉट या टेक्स्ट शामिल नहीं है।)",
        privacy: "(दर्ज डेटा शामिल नहीं है।)",
      },
    },
  },
};

export const I18N: Record<Language, UiStrings> = {
  ...CORE_LOCALES,
  ...EAST_NORTH_LOCALES,
  ...SOUTH_WEST_LOCALES,
};

export function getElderModeClasses(enabled: boolean): {
  wrapper: string;
  bodyText: string;
  touchTarget: string;
  verdictHeading: string;
} {
  if (!enabled) {
    return {
      wrapper: "",
      bodyText: "text-base",
      touchTarget: "min-h-12",
      verdictHeading: "text-3xl sm:text-6xl",
    };
  }
  return {
    wrapper: "elder-mode",
    bodyText: "text-lg leading-relaxed",
    touchTarget: "min-h-14 text-base",
    verdictHeading: "text-4xl sm:text-7xl",
  };
}
