// SPEC-036 FR-WEB-008. The message for each sign-in problem code api-service sends to
// /sign-in-problem?code=. No em dash (CLAUDE.md 5h).

const MESSAGES: Record<string, string> = {
  NOT_INVITED: "Your Microsoft account has no AiQMate invitation. Ask your administrator to invite you.",
  INVITE_EXPIRED: "Your invitation has expired. Ask your administrator to send a new one.",
  INVALID_TOKEN: "Microsoft sign-in could not be verified. Try again.",
  SIGN_IN_EXPIRED: "The sign-in took too long or was interrupted. Try again.",
  MICROSOFT_ERROR: "Microsoft could not complete the sign-in. Try again.",
  SESSION_NOT_KEPT:
    "You signed in, but the portal could not keep you signed in. Allow cookies for this site, then try again. If it happens again, contact your administrator.",
  USER_NOT_FOUND: "Your account is not registered in this application. Please contact your administrator.",
  USER_NOT_ACTIVE: "Your account is not active. Please contact your administrator.",
  NO_ROLE: "Your account has no assigned role. Please contact your administrator.",
  SSO_NOT_CONFIGURED: "Microsoft SSO is not configured. Contact the system administrator.",
  TOKEN_EXCHANGE_FAILED: "Microsoft authentication could not be completed. Try again.",
  NO_ID_TOKEN: "Microsoft did not return identity information. Try again.",
  INVALID_ID_TOKEN: "The identity token from Microsoft could not be read. Try again.",
  NO_CODE: "Microsoft did not return an authorization code. Try again.",
  access_denied: "Access was denied. You may have cancelled the sign-in.",
};

export const SIGN_IN_FALLBACK = "Sign-in failed. Try again.";

export function signInProblemMessage(code: string | null | undefined): string {
  return (code && MESSAGES[code]) || SIGN_IN_FALLBACK;
}
