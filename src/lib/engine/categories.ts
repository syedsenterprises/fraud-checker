import type { ScamCategory } from "./types";

interface CategoryInfo {
  label: string;
  scammerGoal: string;
  steps: string[];
}

export const CATEGORIES: Record<ScamCategory, CategoryInfo> = {
  digital_arrest: {
    label: "Digital arrest / fake police threat",
    scammerGoal:
      "Scare you with a fake case so you stay on a video call and transfer your savings to 'clear your name'. Real police, CBI, ED or customs never arrest anyone over a call.",
    steps: [
      "Disconnect the call now. 'Digital arrest' does not exist in Indian law.",
      "Do not transfer any money or share Aadhaar, bank or OTP details.",
      "Tell a family member immediately, even if told to keep it secret.",
    ],
  },
  otp_fraud: {
    label: "OTP / PIN theft",
    scammerGoal:
      "Get your OTP, PIN, CVV or password so they can log in to your account or approve a payment from it.",
    steps: [
      "Never share OTP, UPI PIN, ATM PIN, CVV or passwords with anyone, including 'bank staff'.",
      "If you already shared it, call your bank's official number to block the account or card.",
    ],
  },
  remote_access: {
    label: "Remote-access / screen-share takeover",
    scammerGoal:
      "Control or watch your phone through an app like AnyDesk or TeamViewer so they can read your OTPs and move your money.",
    steps: [
      "Do not install or open the app they mention. If installed, uninstall it now.",
      "If you gave access, turn on airplane mode and call your bank from another phone.",
    ],
  },
  safe_account: {
    label: "'Safe account' transfer scam",
    scammerGoal:
      "Make you move your own money into an account they control, pretending it is a 'safe' or 'RBI verification' account.",
    steps: [
      "No bank, RBI or police will ever ask you to move money to a 'safe account'.",
      "Do not transfer anything. If you already did, call 1930 immediately.",
    ],
  },
  refund_trap: {
    label: "Refund / cashback PIN trap",
    scammerGoal:
      "Trick you into entering your UPI PIN or scanning a QR code, which sends money OUT of your account instead of receiving it.",
    steps: [
      "You never need a UPI PIN or QR scan to RECEIVE money.",
      "Decline any collect request you did not start.",
    ],
  },
  kyc_fraud: {
    label: "Fake KYC / account-block threat",
    scammerGoal:
      "Panic you into clicking a link or calling a number where they steal your login, card or OTP details.",
    steps: [
      "Do not click links in the message. Open your bank app or visit the branch yourself.",
      "Banks do not block accounts through SMS links or WhatsApp messages.",
    ],
  },
  advance_fee: {
    label: "Prize / loan / card advance-fee scam",
    scammerGoal:
      "Collect a 'processing fee', 'tax' or 'deposit' for a prize, loan or card that does not exist.",
    steps: [
      "Real prizes and loans never require you to pay first.",
      "Do not pay any fee or share documents.",
    ],
  },
  job_scam: {
    label: "Fake job / task scam",
    scammerGoal:
      "Take a 'registration', 'training' or 'deposit' fee, or pull you into paid tasks that never pay out.",
    steps: [
      "Genuine employers never charge you to get a job.",
      "Verify the company on its official website and LinkedIn before replying.",
    ],
  },
  investment_scam: {
    label: "Guaranteed-return investment scam",
    scammerGoal:
      "Lure you with guaranteed or very high returns, show fake profits, then disappear with your deposits.",
    steps: [
      "No legitimate investment guarantees returns. Check SEBI registration before investing.",
      "Do not join trading groups that promise fixed profits.",
    ],
  },
  family_emergency: {
    label: "Family emergency / new-number scam",
    scammerGoal:
      "Pretend to be a relative or friend in trouble so you send money quickly without checking.",
    steps: [
      "Call the person on their OLD, known number before sending anything.",
      "Ask a question only the real person would know.",
    ],
  },
  impersonation: {
    label: "Impersonation of a trusted organisation",
    scammerGoal:
      "Borrow the name of a bank, government body, courier or app to make you trust and act on the message.",
    steps: ["Contact the organisation only through its official app, website or printed number."],
  },
  malicious_link: {
    label: "Suspicious link / malicious app",
    scammerGoal:
      "Get you to open a fake website or install a harmful APK that steals your SMS, OTPs and banking data.",
    steps: [
      "Do not open the link or install any APK file sent over SMS or WhatsApp.",
      "Install apps only from the official Play Store / App Store.",
    ],
  },
  upi_payment: {
    label: "Unverified UPI payment request",
    scammerGoal:
      "If this is unexpected, someone may want you to pay a UPI ID you cannot verify.",
    steps: [
      "Confirm who owns the UPI ID by calling the person on a number you already know.",
      "Check the name shown in your UPI app before paying.",
    ],
  },
  none: {
    label: "No known scam pattern",
    scammerGoal: "No scam intent was detected by our rules.",
    steps: [
      "No known scam patterns were found, but no checker can guarantee safety.",
      "If anything asks for money, OTPs or app installs later, check again.",
    ],
  },
};
