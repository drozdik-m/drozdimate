/** Why sign-in failed; the server sends one of these codes (research R-09) */
export type SignInFailureReason = 'cancelled' | 'provider-error' | 'provider-unreachable' | 'email-missing' | 'email-taken';

export const signInFailureTexts: Record<SignInFailureReason, string> = {
  cancelled: 'Sign-in was cancelled.',
  'provider-error': 'The sign-in service returned an error.',
  'provider-unreachable': 'The sign-in service cannot be reached right now.',
  'email-missing': 'Your account has no valid e-mail address. Ask an administrator to add one.',
  'email-taken':
    'Your e-mail address already belongs to another Drozdimate account. Sign out and use that account, or ask an administrator.',
};

/** Reads the `reason` query value; anything unknown counts as a provider error */
export function toSignInFailureReason(value: unknown): SignInFailureReason {
  return typeof value === 'string' && value in signInFailureTexts ? (value as SignInFailureReason) : 'provider-error';
}
