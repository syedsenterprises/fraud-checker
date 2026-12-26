/** One-click sample cases. They run through the real engine — nothing is pre-scored. */
export interface SampleCase {
  id: string;
  label: string;
  text: string;
}

export const SAMPLE_CASES: SampleCase[] = [
  {
    id: "digital-arrest",
    label: "Digital arrest",
    text: "This is Inspector Rajesh Sharma from Mumbai Cyber Crime. A parcel in your name with illegal drugs was seized by customs. An FIR has been registered against you for money laundering and you are under digital arrest. Stay on the video call and do not tell anyone, including your family. Transfer your savings to the RBI verification account within 30 minutes to clear your name.",
  },
  {
    id: "fake-kyc",
    label: "Fake KYC",
    text: "Dear Customer, your SBI account will be blocked today due to pending KYC. Update your KYC immediately at http://sbi-kyc-update.xyz/verify to avoid suspension. -SBI Team",
  },
  {
    id: "otp-request",
    label: "OTP request",
    text: "Hello sir, I am calling from HDFC Bank customer care. Your credit card reward points of Rs 5,000 will expire tonight. To redeem, please share the OTP you received on your mobile right now.",
  },
  {
    id: "anydesk",
    label: "AnyDesk install",
    text: "Sir, your Paytm KYC is incomplete and your wallet will be suspended. For help from our support executive please download AnyDesk from Play Store and share the 9-digit code with me.",
  },
  {
    id: "upi-refund",
    label: "UPI refund trap",
    text: "Your refund of ₹2,499 from Flipkart is ready. To receive the refund, open GPay, approve the request and enter your UPI PIN. Refund ID: FKR8891. Contact 9876543210 for help.",
  },
  {
    id: "job-fee",
    label: "Fake job fee",
    text: "Congratulations! You have been selected for an Amazon work from home part-time job. Earn ₹3,000 daily by liking YouTube videos. Pay a refundable registration fee of ₹1,499 to hrdesk@okaxis to receive your offer letter.",
  },
  {
    id: "prize-fee",
    label: "Prize fee",
    text: "KBC Lucky Draw: You have won ₹25,00,000! To claim your prize pay a processing fee of Rs 12,500 within 24 hours. WhatsApp +91 98123 45678 with your Aadhaar copy.",
  },
  {
    id: "normal",
    label: "Normal message",
    text: "Hi Mom, I reached the hostel safely. Dinner was good. I'll call you tomorrow evening after class. Love you!",
  },
];

export const WEBSITE_SAMPLES: SampleCase[] = [
  { id: "example", label: "example.com", text: "https://example.com" },
  { id: "cybercrime", label: "cybercrime.gov.in", text: "https://cybercrime.gov.in" },
  { id: "rbi", label: "rbi.org.in", text: "https://www.rbi.org.in" },
];
