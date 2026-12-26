import { LANGUAGE_OPTIONS, type Language } from "./i18n";

export const PREF_KEYS = {
  language: "fc_lang",
  elderMode: "fc_elder",
} as const;

export const PREF_CHANGE_EVENT = "fc-prefs-change";

let memoryFallbackLang: Language = "en";
let memoryFallbackElder = false;

function notifyPreferenceListeners(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PREF_CHANGE_EVENT));
  }
}

export interface StoredPrefItem {
  key: string;
  value: string;
}

export interface ClearDataResult {
  clearedKeys: string[];
  remainingKeys: string[];
  cachesCleared: boolean;
}

const VALID_LANG_IDS = new Set<string>(LANGUAGE_OPTIONS.map((l) => l.id));

function getSafeLocalStorage(custom?: Storage | null): Storage | null {
  if (custom !== undefined) return custom;
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readLocalPreferences(custom?: Storage | null): {
  language: Language;
  elderMode: boolean;
} {
  const store = getSafeLocalStorage(custom);
  if (!store) {
    return custom === undefined
      ? { language: memoryFallbackLang, elderMode: memoryFallbackElder }
      : { language: "en", elderMode: false };
  }
  try {
    const rawLang = store.getItem(PREF_KEYS.language) ?? "";
    const language: Language = VALID_LANG_IDS.has(rawLang) ? (rawLang as Language) : "en";
    const elderMode = store.getItem(PREF_KEYS.elderMode) === "1";
    return { language, elderMode };
  } catch {
    return custom === undefined
      ? { language: memoryFallbackLang, elderMode: memoryFallbackElder }
      : { language: "en", elderMode: false };
  }
}

export function writeLocalLanguage(lang: Language, custom?: Storage | null): void {
  if (custom === undefined) memoryFallbackLang = lang;
  const store = getSafeLocalStorage(custom);
  if (store) {
    try {
      if (lang === "en") {
        store.removeItem(PREF_KEYS.language);
      } else {
        store.setItem(PREF_KEYS.language, lang);
      }
    } catch {
      // Ignore storage quota / private mode errors; memoryFallbackLang holds session value
    }
  }
  if (custom === undefined) notifyPreferenceListeners();
}

export function writeLocalElderMode(enabled: boolean, custom?: Storage | null): void {
  if (custom === undefined) memoryFallbackElder = enabled;
  const store = getSafeLocalStorage(custom);
  if (store) {
    try {
      if (!enabled) {
        store.removeItem(PREF_KEYS.elderMode);
      } else {
        store.setItem(PREF_KEYS.elderMode, "1");
      }
    } catch {
      // Ignore storage quota / private mode errors; memoryFallbackElder holds session value
    }
  }
  if (custom === undefined) notifyPreferenceListeners();
}

export function listStoredLocalData(custom?: Storage | null): StoredPrefItem[] {
  const store = getSafeLocalStorage(custom);
  if (!store) return [];
  const items: StoredPrefItem[] = [];
  try {
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (key && key.startsWith("fc_")) {
        items.push({ key, value: store.getItem(key) ?? "" });
      }
    }
  } catch {
    return [];
  }
  return items.sort((a, b) => a.key.localeCompare(b.key));
}

export async function clearAllLocalData(custom?: Storage | null): Promise<ClearDataResult> {
  const store = getSafeLocalStorage(custom);
  const clearedKeys: string[] = [];

  if (store) {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < store.length; i++) {
        const key = store.key(i);
        if (key && key.startsWith("fc_")) keysToRemove.push(key);
      }
      for (const k of keysToRemove) {
        store.removeItem(k);
        clearedKeys.push(k);
      }
    } catch {
      // Ignore storage access errors
    }
  }

  if (custom === undefined && typeof window !== "undefined") {
    try {
      window.sessionStorage?.clear();
    } catch {
      // Ignore
    }
  }

  let cachesCleared = false;
  if (custom === undefined && typeof window !== "undefined" && "caches" in window) {
    try {
      const names = await window.caches.keys();
      const targets = names.filter((n) => n.startsWith("fraud-checker-"));
      await Promise.all(targets.map((n) => window.caches.delete(n)));
      cachesCleared = targets.length > 0;
    } catch {
      cachesCleared = false;
    }
  }

  if (custom === undefined) {
    memoryFallbackLang = "en";
    memoryFallbackElder = false;
    notifyPreferenceListeners();
  }

  const remainingKeys = listStoredLocalData(custom).map((i) => i.key);
  return { clearedKeys, remainingKeys, cachesCleared };
}

export function subscribePreferences(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(PREF_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(PREF_CHANGE_EVENT, onStoreChange);
  };
}

export function getClientLanguageSnapshot(): Language {
  return readLocalPreferences().language;
}

export function getServerLanguageSnapshot(): Language {
  return "en";
}

export function getClientElderSnapshot(): boolean {
  return readLocalPreferences().elderMode;
}

export function getServerElderSnapshot(): boolean {
  return false;
}

export interface PrivacySummaryCopy {
  summary: string;
  privacyLabel: string;
  dataRightsLabel: string;
}

export const PRIVACY_SUMMARY_BY_LANG: Record<Language, PrivacySummaryCopy> = {
  en: {
    summary: "No tracking cookies or stored inputs. Only optional UI preferences stay on this device.",
    privacyLabel: "Privacy Notice",
    dataRightsLabel: "Manage / Clear Data",
  },
  hinglish: {
    summary: "Koi tracking cookie ya input store nahi hota. Sirf UI preferences is device par rehte hain.",
    privacyLabel: "Privacy Notice",
    dataRightsLabel: "Data Clear Karein",
  },
  hi: {
    summary: "कोई ट्रैकिंग कुकी या इनपुट सेव नहीं होता। केवल भाषा/Elder Mode सेटिंग आपके डिवाइस पर रहती है।",
    privacyLabel: "प्राइवेसी नोटिस",
    dataRightsLabel: "डेटा मिटाएं",
  },
  bn: {
    summary: "কোনো ট্র্যাকিং কুকি বা ইনপুট সংরক্ষণ করা হয় না। শুধু UI পছন্দ এই ডিভাইসে থাকে।",
    privacyLabel: "প্রাইভেসি নোটিশ",
    dataRightsLabel: "ডেটা মুছুন",
  },
  te: {
    summary: "ట్రాకింగ్ కుకీలు లేవు, మీ ఇన్‌పుట్ నిల్వ చేయబడదు. UI ఎంపికలు మాత్రమే ఈ పరికరంలో ఉంటాయి.",
    privacyLabel: "గోప్యతా నోటీసు",
    dataRightsLabel: "డేటా తొలగించండి",
  },
  mr: {
    summary: "कोणतीही ट्रॅकिंग कुकी किंवा इनपुट साठवले जात नाही. फक्त UI पसंती या डिव्हाइसवर राहतात.",
    privacyLabel: "गोपनीयता सूचना",
    dataRightsLabel: "डेटा हटवा",
  },
  ta: {
    summary: "டிராக்கிங் குக்கீகளோ உள்ளீட்டு சேமிப்போ இல்லை. UI விருப்பங்கள் மட்டுமே உங்கள் சாதனத்தில் இருக்கும்.",
    privacyLabel: "தனியுரிமை அறிவிப்பு",
    dataRightsLabel: "தரவை அழி",
  },
  ur: {
    summary: "کوئی ٹریکنگ کوکی یا اِن پٹ محفوظ نہیں ہوتا۔ صرف زبان اور ایلڈر موڈ کی ترتیبات اس ڈیوائس پر رہتی ہیں۔",
    privacyLabel: "پرائیویسی نوٹس",
    dataRightsLabel: "ڈیٹا صاف کریں",
  },
  gu: {
    summary: "કોઈ ટ્રેકિંગ કૂકી કે ઇનપુટ સંગ્રહિત થતું નથી. ફક્ત UI પસંદગીઓ આ ડિવાઇસ પર રહે છે.",
    privacyLabel: "પ્રાઇવસી નોટિસ",
    dataRightsLabel: "ડેટા ભૂંસો",
  },
  kn: {
    summary: "ಯಾವುದೇ ಟ್ರ್ಯಾಕಿಂಗ್ ಕುಕೀ ಅಥವಾ ಇನ್‌ಪುಟ್ ಸಂಗ್ರಹಿಸುವುದಿಲ್ಲ. UI ಆಯ್ಕೆಗಳು ಮಾತ್ರ ಈ ಸಾಧನದಲ್ಲಿ ಇರುತ್ತವೆ.",
    privacyLabel: "ಗೌಪ್ಯತಾ ಸೂಚನೆ",
    dataRightsLabel: "ಡೇಟಾ ಅಳಿಸಿ",
  },
  ml: {
    summary: "ട്രാക്കിംഗ് കുക്കികളോ ഇൻപുട്ട് സംഭരണമോ ഇല്ല. UI ക്രമീകരണങ്ങൾ മാത്രമേ ഈ ഉപകരണത്തിൽ സൂക്ഷിക്കൂ.",
    privacyLabel: "സ്വകാര്യതാ അറിയിപ്പ്",
    dataRightsLabel: "ഡാറ്റ മായ്ക്കുക",
  },
  pa: {
    summary: "ਕੋਈ ਟਰੈਕਿੰਗ ਕੁਕੀ ਜਾਂ ਇਨਪੁੱਟ ਸਟੋਰ ਨਹੀਂ ਹੁੰਦਾ। ਸਿਰਫ਼ UI ਪਸੰਦਾਂ ਇਸ ਡਿਵਾਈਸ 'ਤੇ ਰਹਿੰਦੀਆਂ ਹਨ।",
    privacyLabel: "ਪ੍ਰਾਈਵੇਸੀ ਨੋਟਿਸ",
    dataRightsLabel: "ਡੇਟਾ ਸਾਫ਼ ਕਰੋ",
  },
  or: {
    summary: "କୌଣସି ଟ୍ରାକିଂ କୁକି କିମ୍ବା ଇନପୁଟ୍ ସଂରକ୍ଷଣ ହୁଏ ନାହିଁ। କେବଳ UI ପସନ୍ଦ ଏହି ଡିଭାଇସ୍‌ରେ ରହେ।",
    privacyLabel: "ଗୋପନୀୟତା ନୋଟିସ୍",
    dataRightsLabel: "ଡାଟା ସଫା କରନ୍ତୁ",
  },
  as: {
    summary: "কোনো ট্ৰেকিং কুকি বা ইনপুট সংৰক্ষণ কৰা নহয়। কেৱল UI পছন্দসমূহ এই ডিভাইচত থাকে।",
    privacyLabel: "গোপনীয়তা জাননী",
    dataRightsLabel: "ডাটা মচক",
  },
};
