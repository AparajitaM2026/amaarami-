import { adapter } from "@/api/adapter";

/**
 * The visitor's session, as business operations. Components never talk to the
 * auth backend directly — and never see an SDK user shape.
 */
export const authService = {
  /** The signed-in user, or null for an anonymous visitor. */
  async getCurrentUser() {
    try {
      return await adapter.auth.me();
    } catch (error) {
      if (error?.code === "unauthenticated") return null;
      throw error;
    }
  },

  /** Resolves to true when a session exists. */
  isSignedIn() {
    return adapter.auth.isAuthenticated();
  },

  /** Starts sign-in and returns to `nextUrl` afterwards. */
  signIn(nextUrl) {
    return adapter.auth.login(nextUrl);
  },

  signOut(nextUrl) {
    return adapter.auth.logout(nextUrl);
  },

  /** Persists fields on the current user's record. */
  updateMyPreferences(data) {
    return adapter.auth.updateMe(data);
  },

  /** Creates an unverified account; the six-digit code follows in verifySignup. */
  register({ email, password }) {
    return adapter.auth.register({ email, password });
  },

  verifySignup({ email, otpCode }) {
    return adapter.auth.verifyOtp({ email, otpCode });
  },

  resendSignupCode(email) {
    return adapter.auth.resendOtp(email);
  },

  /** Always resolves the same way, so the UI never reveals whether an account exists. */
  async requestPasswordReset(email) {
    try {
      await adapter.auth.requestPasswordReset(email);
    } catch {
      // Same outcome either way.
    }
  },

  resetPassword({ resetToken, newPassword }) {
    return adapter.auth.resetPassword({ resetToken, newPassword });
  },

  /** Keeps the token a successful verification returns. */
  acceptSession(token) {
    return token ? adapter.auth.setToken(token) : Promise.resolve();
  },
};

export default authService;