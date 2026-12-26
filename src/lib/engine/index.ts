/**
 * Public entry point of the analysis engine. UI code imports only from here.
 */
import { appChecker } from "./checkers/app";
import { callChecker } from "./checkers/call";
import { messageChecker } from "./checkers/message";
import { privacyChecker } from "./checkers/privacy";
import { screenshotChecker } from "./checkers/screenshot";
import { upiChecker } from "./checkers/upi";
import { websiteChecker } from "./checkers/website";
import { registerChecker } from "./registry";

registerChecker(messageChecker);
registerChecker(websiteChecker);
registerChecker(appChecker);
registerChecker(callChecker);
registerChecker(upiChecker);
registerChecker(screenshotChecker);
registerChecker(privacyChecker);

export { analyze, isCheckerAvailable } from "./registry";
export { extractEntities } from "./extract";
export { detectInputKind } from "./detect";
export { APP_PERMISSIONS, analyzeApp, parseStoreLink, type AppCheckInput, type AppPermission, type ParsedStoreLink } from "./checkers/app";
export { analyzeCall, analyzePhoneFormat, type CallCheckInput, type ClaimedAuthority, type PhoneFormatInfo } from "./checkers/call";
export {
  UPI_PIN_WARNING,
  analyzeUpi,
  classifyQrPayload,
  parseUpiIntent,
  type QrPayloadClassification,
  type UpiCheckInput,
  type UpiContext,
  type UpiIntentFields,
} from "./checkers/upi";
export { analyzeScreenshotText } from "./checkers/screenshot";
export { ALLOWED_SCREENSHOT_TYPES, MAX_SCREENSHOT_BYTES } from "./checkers/screenshot/vision";
export {
  DISPOSABLE_EMAIL_DOMAINS,
  EMAIL_SAFETY_GUIDANCE,
  GOV_ID_GUIDES,
  INCIDENT_PLANS,
  PHONE_GUIDANCE_CARDS,
  SOCIAL_PRIVACY_GUIDES,
  buildFootprintLinks,
  checkEmailDomain,
  checkPasswordKAnonymity,
  evaluatePasswordStrength,
  isValidEmailFormat,
  sha1HexUpper,
  type FootprintLink,
  type GovIdGuide,
  type GovIdType,
  type HibpBreach,
  type HibpResult,
  type IncidentPlan,
  type IncidentType,
  type PasswordPwnedResult,
  type PasswordStrengthResult,
} from "./checkers/privacy";
export * from "./types";
