// Normalized shape produced by GoogleStrategy#validate — never the raw passport-google-oauth20
// Profile object, so the rest of the app doesn't depend on that library's types.
export interface GoogleProfile {
  googleId: string;
  email: string;
  emailVerified: boolean;
}
