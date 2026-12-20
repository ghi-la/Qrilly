/** bcrypt silently ignores everything past 72 bytes, so longer passwords are refused rather than truncated. */
export function passwordProblem(password: string): string | null {
  if (password.length < 8) return 'Passwords need at least 8 characters.';
  if (Buffer.byteLength(password) > 72) return 'Passwords can be at most 72 characters long.';
  return null;
}
