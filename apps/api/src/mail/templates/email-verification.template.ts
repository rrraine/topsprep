interface EmailVerificationEmailContent {
  subject: string;
  html: string;
  text: string;
}

/**
 * @description Builds the email-verification email body. Same plain-string-template approach as
 * `buildPasswordResetEmail` — no rendering engine/MJML.
 * @param verifyLink - Full `${FRONTEND_URL}/verify-email?token=...` URL.
 * @param expiryMinutes - How long the link is valid, surfaced to the reader.
 */
export function buildEmailVerificationEmail(
  verifyLink: string,
  expiryMinutes: number,
): EmailVerificationEmailContent {
  const subject = 'Verify your TOPSPREP email address';
  const expiryHours = Math.round(expiryMinutes / 60);
  const text = [
    'Welcome to TOPSPREP! Please verify your email address to finish setting up your account.',
    '',
    `Verify it here: ${verifyLink}`,
    '',
    `This link expires in ${expiryHours} hours and can only be used once.`,
    "If you didn't create this account, you can safely ignore this email.",
  ].join('\n');
  const html = `
    <p>Welcome to TOPSPREP! Please verify your email address to finish setting up your account.</p>
    <p><a href="${verifyLink}">Verify your email</a></p>
    <p>This link expires in ${expiryHours} hours and can only be used once.</p>
    <p>If you didn't create this account, you can safely ignore this email.</p>
  `.trim();

  return { subject, html, text };
}
