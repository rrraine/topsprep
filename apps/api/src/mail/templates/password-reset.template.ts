interface PasswordResetEmailContent {
  subject: string;
  html: string;
  text: string;
}

/**
 * @description Builds the forgot-password email body. Kept as a plain string template (no
 * rendering engine/MJML) — this is the only transactional email TOPSPREP sends today; revisit if
 * a second template shows up.
 * @param resetLink - Full `${FRONTEND_URL}/reset-password?token=...` URL.
 * @param expiryMinutes - How long the link is valid, surfaced to the reader.
 */
export function buildPasswordResetEmail(
  resetLink: string,
  expiryMinutes: number,
): PasswordResetEmailContent {
  const subject = 'Reset your TOPSPREP password';
  const text = [
    'We received a request to reset your TOPSPREP password.',
    '',
    `Reset it here: ${resetLink}`,
    '',
    `This link expires in ${expiryMinutes} minutes and can only be used once.`,
    "If you didn't request this, you can safely ignore this email.",
  ].join('\n');
  const html = `
    <p>We received a request to reset your TOPSPREP password.</p>
    <p><a href="${resetLink}">Reset your password</a></p>
    <p>This link expires in ${expiryMinutes} minutes and can only be used once.</p>
    <p>If you didn't request this, you can safely ignore this email.</p>
  `.trim();

  return { subject, html, text };
}
