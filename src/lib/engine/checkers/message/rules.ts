import { anyOf, near } from "../../match";
import type { Evidence, ExtractedEntities, ScamCategory } from "../../types";

export interface MessageRule {
  id: string;
  title: string;
  explanation: string;
  points: number;
  category: ScamCategory;
  forcesStop?: boolean;
  /** Returns snippets from the user's input; empty array = rule did not fire. */
  match: (text: string, entities: ExtractedEntities) => string[];
}

// ---------- shared vocabulary ----------
const REQUEST_VERB =
  /\b(?:share|send|tell|give|forward|provide|enter|type|read\s*out|confirm|say|note\s*down|batao|bata\s*do|bhejo|bhej\s*do|dijiye|de\s*do)\b/i;
const SECRET =
  /\b(?:otp|one[\s-]?time[\s-]?password|upi\s*pin|atm\s*pin|card\s*pin|m-?pin|pin(?!\s*(?:code|location|it|this|point))|cvv|cvc|password|passcode|verification\s+code|security\s+code|\d[\s-]?digit\s+code|code\s+(?:you\s+)?(?:received|got|sent\s+to\s+your)|net\s*banking\s+(?:id|password|details)|login\s+(?:id|details|credentials))\b/i;
const PAY_ASK = /\b(?:pay|send|transfer|deposit)\b.{0,30}(?:₹|\brs\.?|\binr\b|\brupees\b|\b\d{3,}\b)/i;
const REMOTE_APP =
  /\b(?:any\s?desk|team\s?viewer|quick\s?support|rust\s?desk|airdroid|ammyy|ultra\s?viewer|rescue\s?assist|remote\s+(?:access|desktop|control)\s+app)\b/i;
const INSTALL_VERB =
  /\b(?:install|download|open|share|send|tell|give|read|batao|karo|kar\s+lo|accept|allow|click|play\s*store|code|id)\b/i;
const AUTHORITY =
  /\b(?:cbi|police|cyber\s*(?:cell|crime|police)|customs|enforcement\s+directorate|ncb|narcotics|income\s*tax|crime\s+branch|trai|rbi|supreme\s+court|high\s+court|court|interpol)\b|\bED\b/i;
const THREAT =
  /\b(?:arrest(?:ed)?|warrant|case|seized|illegal|drugs?|legal\s+action|fir|investigation|penalty|jail|laundering|suspended|summons|criminal)\b/i;
const COURIER = /\b(?:fedex|dhl|blue\s?dart|india\s+post|delhivery|courier|parcel|package)\b/i;
const CONTRABAND = /\b(?:drugs?|mdma|narcotics|illegal\s+items?|fake\s+passports?|seized|contraband)\b/i;
const BRAND =
  /\b(?:sbi|state\s+bank|hdfc|icici|axis\s+bank|kotak|pnb|punjab\s+national\s+bank|bank\s+of\s+baroda|canara\s+bank|union\s+bank|yes\s+bank|indusind|idfc|rbi|reserve\s+bank|npci|uidai|income\s+tax|epfo|trai|telecom\s+department|customs|fedex|dhl|blue\s?dart|india\s+post|delhivery|airtel|jio|vodafone|bsnl|phonepe|google\s?pay|gpay|paytm|bhim|amazon|flipkart|electricity\s+(?:board|department)|bescom|msedcl|tata\s+power)\b/i;
const CLAIM =
  /\b(?:from|team|customer\s+(?:care|support|service)|officer|department|dept|support|helpdesk|help\s+desk|executive|official|head\s+office|manager|calling|on\s+behalf\s+of|dear\s+customer|account|kyc|card|parcel|courier|delivery|sim|connection|refund|cashback)\b/i;
const OFFER =
  /\b(?:you\s+(?:have\s+)?won|winner|lottery|lucky\s+draw|jackpot|prize|inaam|inam|jeet(?:a|e|i)\s+(?:hai|hain|gaya|gaye)|kbc|gift\s+(?:card|voucher|hamper)|loan\s+(?:is\s+)?(?:approved|sanctioned)|pre-?approved\s+(?:loan|credit\s+card)|instant\s+loan|credit\s+card\s+(?:is\s+)?(?:approved|ready))\b/i;
const ADVANCE_FEE =
  /\b(?:processing|registration|clearance|delivery|insurance|verification|activation|file|handling|release|token|security)\s+(?:fee|fees|charges?|amount|deposit)\b|\b(?:gst|tds|income\s+tax)\b|\b(?:pay|bhejo|jama\s+karo)\b.{0,25}?(?:₹|\brs\.?|\binr\b)?\s?\d[\d,]*/i;
const JOB =
  /\b(?:job|naukri|work\s+from\s+home|hiring|offer\s+letter|selected|vacancy|recruitment|position|interview|joining|salary|tasks?)\b/i;
const JOB_FEE =
  /\b(?:registration|joining|training|security|kit|onboarding|uniform|documentation|document|verification|id\s+card|laptop)\s+(?:fee|fees|charges?|deposit|amount)\b|\brefundable\s+deposit\b|\bpehle\s+(?:fee|fees|paisa|paise|charges?|deposit)\b|\bfees?\s+(?:jama|bharo|bhare|bhejo)\b|\b(?:pay|deposit)\b.{0,25}?(?:₹|\brs\.?|\binr\b)?\s?\d[\d,]*/i;
const RELATION =
  /\b(?:mom|mummy|mumma|maa|papa|dad|beta|beti|bhai|bro|didi|son|daughter|it'?s\s+me|my\s+new\s+number|new\s+number)\b/i;
const EMERGENCY =
  /\b(?:accident|hospital|emergency|arrested|police\s+station|stuck|lost\s+my\s+(?:phone|wallet)|new\s+number|in\s+trouble)\b/i;
const FAMILY_MONEY =
  /\b(?:send|transfer|pay|need)\b.{0,30}(?:money|₹|\brs\.?|\binr\b|\d{3,}|amount)|\bgpay\s+me\b|\burgent(?:ly)?\s+need\b/i;
const RISKY_HOST_WORD =
  /(?:kyc|verify|update|refund|reward|challan|rto|bank|sbi|hdfc|icici|paytm|phonepe|aadhaar|aadhar|pan-?card|login|secure|gift|prize|lottery|cashback|customs|parcel|electricity)/i;
const SHORTENERS = /^(?:bit\.ly|tinyurl\.com|cutt\.ly|rb\.gy|t\.ly|is\.gd|goo\.gl|ow\.ly|shorturl\.at|tiny\.cc|s\.id)$/i;
const RISKY_TLD = /\.(?:xyz|top|click|icu|buzz|live|online|site|shop|vip|win|loan|tk|ml|ga|cf|gd|cc)$/i;
const OFFICIAL_TLD = /\.(?:gov\.in|nic\.in|bank\.in)$/i;

function hostOf(url: string): string {
  const withScheme = /^https?:\/\//i.test(url) ? url : `http://${url}`;
  try {
    return new URL(withScheme).hostname.toLowerCase();
  } catch {
    return "";
  }
}

export function linkReason(url: string): string | null {
  const host = hostOf(url);
  if (!host) return null;
  if (OFFICIAL_TLD.test(host)) return null;
  if (SHORTENERS.test(host)) return "short link hides the real destination";
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return "uses a raw IP address instead of a name";
  if (host.includes("xn--")) return "uses look-alike (punycode) characters";
  if (RISKY_TLD.test(host)) return "uses a domain ending often abused by scammers";
  if (RISKY_HOST_WORD.test(host)) return "domain borrows bank/KYC/reward words but is not an official site";
  return null;
}

// ---------- rules ----------
export const MESSAGE_RULES: MessageRule[] = [
  {
    id: "otp_request",
    title: "Asks for OTP, PIN, CVV or password",
    explanation:
      "The message asks you to share or enter a secret code. Banks, UPI apps and government agencies never ask for these. Anyone with your OTP or PIN can empty your account.",
    points: 60,
    category: "otp_fraud",
    forcesStop: true,
    match: (t) => near(t, REQUEST_VERB, SECRET, 45, true),
  },
  {
    id: "digital_arrest",
    title: "Digital arrest / arrest threat",
    explanation:
      "Threatens arrest, a warrant or a registered case over a call or message. 'Digital arrest' is not a legal procedure in India; police never arrest or settle cases over video calls.",
    points: 60,
    category: "digital_arrest",
    forcesStop: true,
    match: (t) =>
      anyOf(t, [
        /\bdigital(?:ly)?\s+arrest(?:ed)?\b/i,
        /\b(?:you|your\s+\w+)\s+(?:will|shall|are\s+going\s+to|can)\s+be\s+arrested\b/i,
        /\barrest\s+warrant\b/i,
        /\bnon[\s-]?bailable\b/i,
        /\b(?:fir|case|complaint)\s+(?:has\s+been\s+|is\s+|was\s+)?(?:registered|filed|lodged)\s+(?:against|on)\s+(?:you|your)\b/i,
        /\bunder\s+(?:digital\s+)?(?:arrest|surveillance)\b/i,
      ]),
  },
  {
    id: "remote_access_install",
    title: "Asks you to install a remote-access app",
    explanation:
      "Apps like AnyDesk, TeamViewer, QuickSupport or RustDesk let a stranger see and control your phone, including your OTPs and banking apps.",
    points: 60,
    category: "remote_access",
    forcesStop: true,
    match: (t) => near(t, INSTALL_VERB, REMOTE_APP, 50, true),
  },
  {
    id: "safe_account_transfer",
    title: "'Safe account' or verification transfer",
    explanation:
      "Asks you to move money to a 'safe', 'secure', 'RBI' or 'verification' account. This account belongs to the scammer. No bank or agency ever asks for this.",
    points: 60,
    category: "safe_account",
    forcesStop: true,
    match: (t) =>
      anyOf(t, [
        /\b(?:safe|secure|safety|verification|rbi|government|escrow|suspense)\s+(?:bank\s+)?account\b/i,
        /\b(?:transfer|move|shift)\b.{0,40}\b(?:to\s+keep\s+(?:it|your\s+money)\s+safe|for\s+(?:fund\s+)?verification|to\s+verify\s+(?:your\s+)?(?:funds|money))\b/i,
      ]),
  },
  {
    id: "refund_pin_trap",
    title: "Refund / cashback that needs your PIN or a QR scan",
    explanation:
      "You never need to enter a UPI PIN, scan a QR code or approve a request to RECEIVE money. Doing so sends money out of your account.",
    points: 55,
    category: "refund_trap",
    forcesStop: true,
    match: (t) =>
      near(
        t,
        /\b(?:refund|cash\s?back|receive|reward|credited|get\s+(?:the\s+)?money|winning\s+amount|claim)\b/i,
        /\b(?:upi\s+pin|enter\s+(?:your\s+)?pin|m-?pin|scan\s+(?:the\s+|this\s+)?(?:qr|code)|qr\s+code|approve\s+(?:the\s+)?(?:request|payment)|accept\s+(?:the\s+)?(?:collect|payment)\s+request|collect\s+request)\b/i,
        80,
      ),
  },
  {
    id: "authority_threat",
    title: "Police / CBI / customs pressure",
    explanation:
      "Uses the name of police, CBI, customs, ED, NCB or a court together with a threat. Agencies send written notices; they do not threaten people on calls or chats.",
    points: 35,
    category: "digital_arrest",
    match: (t) => [...near(t, AUTHORITY, THREAT, 80), ...near(t, COURIER, CONTRABAND, 80)],
  },
  {
    id: "screen_share_request",
    title: "Asks you to share your screen",
    explanation: "Screen sharing lets the caller read OTPs and bank details as they appear on your phone.",
    points: 45,
    category: "remote_access",
    match: (t) =>
      anyOf(
        t,
        [/\b(?:share\s+(?:your\s+)?(?:mobile\s+|phone\s+)?screen|screen[\s-]?shar(?:e|ing)|start\s+screen\s+share)\b/i],
        true,
      ),
  },
  {
    id: "apk_install",
    title: "Asks you to install an app file (APK) from a link",
    explanation:
      "APK files sent over SMS or WhatsApp (fake RTO challan, bank or KYC apps) can secretly read your SMS and OTPs.",
    points: 45,
    category: "malicious_link",
    match: (t) =>
      anyOf(t, [/\S+\.apk\b/i, /\bapk\s+(?:file|download|link)\b/i, /\binstall\b.{0,30}\bapk\b/i], true),
  },
  {
    id: "upfront_fee_offer",
    title: "Prize, loan or card that needs a fee first",
    explanation:
      "Promises a prize, lottery, loan or card but asks you to pay a fee, tax or deposit first. Real winnings and loans are never released after an upfront payment.",
    points: 45,
    category: "advance_fee",
    match: (t) => near(t, ADVANCE_FEE, OFFER, 150),
  },
  {
    id: "job_fee",
    title: "Job offer that asks you to pay",
    explanation:
      "Asks for a registration, training, kit or security fee for a job. Genuine employers never charge candidates.",
    points: 50,
    category: "job_scam",
    match: (t) => near(t, JOB_FEE, JOB, 150),
  },
  {
    id: "guaranteed_returns",
    title: "Guaranteed or unrealistic investment returns",
    explanation:
      "No real investment can guarantee profit. 'Guaranteed', 'double your money' or fixed daily returns are classic investment-fraud hooks.",
    points: 45,
    category: "investment_scam",
    match: (t) =>
      anyOf(t, [
        /\b(?:guaranteed|assured|fixed|risk[\s-]?free|100\s?%)\s+(?:returns?|profits?|income|gains?)\b/i,
        /\bdouble\s+(?:your\s+)?(?:money|investment)\b/i,
        /\b\d{1,3}\s?%\s+(?:daily|weekly|per\s+(?:day|week))\s*(?:returns?|profits?)?/i,
        /\b(?:returns?|profits?)\s+of\s+\d{1,3}\s?%\s+(?:daily|weekly|per\s+(?:day|week|month))\b/i,
        /\bno\s+risk\b.{0,30}\b(?:profit|returns?|invest)/i,
      ]),
  },
  {
    id: "family_emergency_money",
    title: "Family / friend emergency asking for money",
    explanation:
      "Claims to be a relative or friend in trouble (accident, hospital, new number) and asks for money. Scammers copy names and photos from social media.",
    points: 40,
    category: "family_emergency",
    match: (t) => {
      const emergency = near(t, RELATION, EMERGENCY, 120);
      const money = anyOf(t, [FAMILY_MONEY]);
      return emergency.length && money.length ? [...emergency, ...money] : [];
    },
  },
  {
    id: "employer_impersonation",
    title: "Boss / employer asking for urgent payment or gift cards",
    explanation:
      "Pretends to be your CEO, manager or HR and asks for gift cards or urgent transfers, often from a 'new number'.",
    points: 35,
    category: "impersonation",
    match: (t) =>
      near(
        t,
        /\b(?:ceo|boss|manager|director|md|hr)\b/i,
        /\b(?:gift\s+cards?|google\s+play\s+(?:cards?|codes?)|amazon\s+(?:vouchers?|gift)|urgent(?:ly)?\s+(?:transfer|payment|need)|buy\s+.{0,20}cards?|new\s+number)\b/i,
        100,
      ),
  },
  {
    id: "account_block_kyc",
    title: "Account block or KYC threat",
    explanation:
      "Threatens that your account, card, SIM or electricity will be blocked or that KYC is pending. This panic is used to push you to a fake link or caller.",
    points: 35,
    category: "kyc_fraud",
    match: (t) =>
      anyOf(t, [
        /\b(?:account|a\/c|khata|card|sim|wallet|kyc|pan|connection|electricity|bijli|net\s?banking|upi)\b.{0,40}\b(?:band|blocked|block|suspended|suspend|deactivated|deactivate|frozen|freeze|closed|disconnected|terminated|barred)\b/i,
        /\b(?:update|complete|verify|re-?verify)\s+(?:your\s+)?(?:kyc|e-?kyc|pan|aadhaa?r)\b/i,
        /\b(?:kyc|e-?kyc|pan|aadhaa?r)\b.{0,20}\b(?:karo|kar\s*(?:lo|le|do|wa\s*lo)|karein|kare|update\s+karo|poora\s+karo|pura\s+karo|complete\s+karo)\b/i,
        /\b(?:kyc|e-?kyc)\s+(?:update\s+|verification\s+|is\s+)?(?:pending|expired|incomplete|required|suspended|not\s+updated)\b/i,
      ]),
  },
  {
    id: "secrecy_pressure",
    title: "Asks you to keep it secret or stay on the call",
    explanation:
      "Scammers isolate victims so no one can warn them. A real bank or officer never tells you to hide something from your family.",
    points: 20,
    category: "digital_arrest",
    match: (t) =>
      anyOf(t, [
        /\b(?:don'?t|do\s+not|never)\s+(?:tell|inform|discuss|disclose|mention|reveal)\b.{0,30}\b(?:anyone|anybody|family|relatives|friends|bank|police|others|parents|husband|wife)\b/i,
        /\bkeep\s+(?:this|it|the\s+matter)\s+(?:a\s+)?(?:secret|confidential|private|between\s+us)\b/i,
        /\b(?:stay|remain)\s+on\s+(?:the\s+)?(?:video\s+)?call\b/i,
        /\b(?:do\s+not|don'?t)\s+(?:disconnect|cut|end)\s+(?:the\s+|this\s+)?call\b/i,
        /\bkisi\s+ko\s+(?:mat|na)\s+(?:batana|bataye|batao)\b/i,
        /\bconfidential\s+(?:investigation|matter|case)\b/i,
      ]),
  },
  {
    id: "urgency_pressure",
    title: "Urgency / deadline pressure",
    explanation: "Short deadlines are designed to stop you from thinking or checking with someone.",
    points: 15,
    category: "none",
    match: (t) =>
      anyOf(t, [
        /\b(?:urgent(?:ly)?|immediately|right\s+now|asap|last\s+chance|final\s+(?:notice|warning|reminder)|act\s+now|today\s+itself|before\s+midnight|turant|jaldi)\b/i,
        /\bexpires?\s+(?:today|tonight|soon)\b/i,
        /\bwithin\s+\d+\s*(?:minutes?|mins?|hours?|hrs?)\b/i,
        /\bin\s+(?:the\s+)?next\s+\d+\s*(?:minutes?|mins?|hours?|hrs?)\b/i,
      ]),
  },
  {
    id: "too_good_offer",
    title: "Prize, lottery or instant-loan bait",
    explanation: "Unexpected winnings, lucky draws and pre-approved loans are common scam openers.",
    points: 15,
    category: "advance_fee",
    match: (t) => anyOf(t, [OFFER]),
  },
  {
    id: "job_bait",
    title: "Easy-money job or task offer",
    explanation: "Work-from-home, 'like videos' or daily-payout task offers are a common route into job scams.",
    points: 20,
    category: "job_scam",
    match: (t) =>
      anyOf(t, [
        /\b(?:work\s+from\s+home|part[\s-]?time\s+(?:job|work)|daily\s+(?:income|earning|payout)|like\s+(?:youtube\s+)?videos|rate\s+(?:hotels|products)|telegram\s+task|prepaid\s+task|data\s+entry\s+job)\b/i,
        /\bearn\s+(?:₹|rs\.?|inr)?\s?\d[\d,]*\s*(?:\/-)?\s*(?:per|a|daily|every)\s*(?:day|hour|week)?\b/i,
      ]),
  },
  {
    id: "investment_pitch",
    title: "Crypto / trading tips pitch",
    explanation: "Unsolicited trading groups, crypto schemes and 'stock tips' are a common investment-scam funnel.",
    points: 15,
    category: "investment_scam",
    match: (t) =>
      anyOf(t, [/\b(?:crypto|bitcoin|usdt|forex|stock\s+tips|trading\s+(?:group|platform|app)|vip\s+group|ipo\s+allotment)\b/i]),
  },
  {
    id: "brand_impersonation",
    title: "Claims to be a bank, government body, courier, telecom or UPI app",
    explanation:
      "Uses a trusted organisation's name. On its own this is not proof, but scammers rely on borrowed trust. Verify only through the official app or number.",
    points: 15,
    category: "impersonation",
    match: (t) => near(t, BRAND, CLAIM, 40),
  },
  {
    id: "suspicious_link",
    title: "Suspicious link",
    explanation: "The link has features commonly used by phishing sites.",
    points: 25,
    category: "malicious_link",
    match: (_t, e) => e.urls.flatMap((u) => {
      const reason = linkReason(u);
      return reason ? [`${u} (${reason})`] : [];
    }),
  },
  {
    id: "upi_id_present",
    title: "Contains a UPI ID",
    explanation:
      "A UPI ID can receive money. This alone is not proof of a scam. Verify who owns it on a number you already know before paying.",
    points: 25,
    category: "upi_payment",
    match: (_t, e) => e.upiIds,
  },
  {
    id: "upi_payment_request",
    title: "Asks you to pay a UPI ID",
    explanation: "Requests a payment to a UPI ID. Payments made by UPI are hard to reverse.",
    points: 20,
    category: "upi_payment",
    match: (t, e) => (e.upiIds.length ? anyOf(t, [PAY_ASK]) : []),
  },
];

export function runMessageRules(text: string, entities: ExtractedEntities): Evidence[] {
  const evidence: Evidence[] = [];
  for (const rule of MESSAGE_RULES) {
    const matchedText = rule.match(text, entities);
    if (matchedText.length === 0) continue;
    evidence.push({
      id: rule.id,
      title: rule.title,
      explanation: rule.explanation,
      points: rule.points,
      matchedText,
      category: rule.category === "none" ? undefined : rule.category,
      forcesStop: rule.forcesStop,
    });
  }
  return evidence;
}
