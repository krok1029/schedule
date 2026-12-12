import { isIdentityExpired } from "@schedule/domain";

import { AuthFailure, authFailureCode } from "./auth-failure";
import type { AuthFailureCode } from "./auth-failure";
import type { AuthGateway, AuthClock, AuthState } from "./ports";
import { parseSignInInput } from "./sign-in-input";

// Owns access state and drops stale requests; the gateway owns Supabase access.
export class AuthSession {
  private state: AuthState = { status: "checking", user: null, failure: null };
  private listeners = new Set<() => void>();
  private generation = 0;
  private intent = 0;
  private cancelExpiry: (() => void) | undefined;
  private unsubscribe: (() => void) | undefined;
  private signingOut = false;
  private disposed = false;
  private accountId: string | null = null;

  constructor(
    private gateway: AuthGateway,
    private clearCache: () => void,
    private clock: AuthClock,
  ) {}

  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private publish(state: AuthState) {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }
  private hide(
    status: "checking" | "signed-out" | "error",
    failure: AuthFailureCode | null = null,
  ) {
    this.cancelExpiry?.();
    this.clearCache();
    if (status === "error") {
      this.publish({ status, failure: failure ?? "unavailable", user: null });
    } else if (status === "checking") {
      this.publish({ status, failure: null, user: null });
    } else {
      this.publish({ status, failure, user: null });
    }
  }
  start() {
    this.disposed = false;
    this.unsubscribe = this.gateway.subscribe((signedOut) => {
      if (signedOut) {
        this.generation++;
        this.accountId = null;
        this.hide("signed-out");
      } else if (!this.signingOut) {
        // Never await another auth call inside Supabase's auth event callback.
        this.clock.defer(() => {
          if (!this.disposed) {
            void this.check();
          }
        });
      }
    });
    void this.check();
    return () => {
      this.disposed = true;
      this.intent++;
      this.generation++;
      this.cancelExpiry?.();
      this.unsubscribe?.();
    };
  }
  check = async () => {
    if (this.disposed || this.signingOut) {
      return;
    }
    const generation = ++this.generation;
    this.hide("checking");
    try {
      const user = await this.gateway.current();
      if (generation !== this.generation || this.disposed) {
        return;
      }
      if (!user) {
        this.accountId = null;
        this.hide("signed-out");
        return;
      }
      if (isIdentityExpired(user, this.clock.nowMs())) {
        throw new AuthFailure("session-expired");
      }
      if (this.accountId !== user.id) {
        this.clearCache();
      }
      this.accountId = user.id;
      this.publish({ status: "signed-in", user, failure: null });
      // Revalidate at expiration even if the SDK's background refresh fails.
      this.cancelExpiry = this.clock.after(
        Math.min(user.expiresAt * 1000 - this.clock.nowMs(), 2_147_483_647),
        () => {
          void this.check();
        },
      );
    } catch (error) {
      if (generation === this.generation && !this.disposed) {
        this.hide("error", authFailureCode(error));
      }
    }
  };
  signIn = async (email: string, password: string) => {
    const generation = ++this.generation;
    const intent = ++this.intent;
    this.hide("checking");
    try {
      await this.gateway.signIn(parseSignInInput(email, password));
      if (intent === this.intent && !this.signingOut && !this.disposed) {
        await this.check();
      }
    } catch (error) {
      if (generation === this.generation && !this.disposed) {
        this.hide("signed-out", authFailureCode(error));
      }
    }
  };
  signOut = async () => {
    this.signingOut = true;
    this.intent++;
    this.generation++;
    this.accountId = null;
    this.hide("checking");
    try {
      await this.gateway.signOut();
      if (!this.disposed) {
        this.hide("signed-out");
      }
    } catch (error) {
      if (!this.disposed) {
        this.hide("signed-out", authFailureCode(error));
      }
    } finally {
      this.signingOut = false;
    }
  };
}
