export type Identity = { id: string; email: string; expiresAt: number };
export interface AuthGateway {
  current(): Promise<Identity | null>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  subscribe(callback: (signedOut: boolean) => void): () => void;
}
export type AuthState = {
  status: "checking" | "signed-out" | "signed-in" | "error";
  user: Identity | null;
  message: string;
};

// Owns access state and drops stale requests; the gateway owns Supabase access.
export class AuthStore {
  private state: AuthState = { status: "checking", user: null, message: "" };
  private listeners = new Set<() => void>();
  private generation = 0;
  private intent = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private unsubscribe: (() => void) | undefined;
  private signingOut = false;
  private disposed = false;
  private accountId: string | null = null;

  constructor(
    private gateway: AuthGateway,
    private clearCache: () => void,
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
  private hide(status: AuthState["status"], message = "") {
    clearTimeout(this.timer);
    this.clearCache();
    this.publish({ status, message, user: null });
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
        queueMicrotask(() => {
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
      clearTimeout(this.timer);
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
      if (user.expiresAt * 1000 <= Date.now()) {
        throw new Error("登入已失效，請重新登入。");
      }
      if (this.accountId !== user.id) {
        this.clearCache();
      }
      this.accountId = user.id;
      this.publish({ status: "signed-in", user, message: "" });
      // Revalidate at expiration even if the SDK's background refresh fails.
      this.timer = setTimeout(
        () => {
          void this.check();
        },
        Math.min(user.expiresAt * 1000 - Date.now(), 2_147_483_647),
      );
    } catch (error) {
      if (generation === this.generation && !this.disposed) {
        this.hide("error", message(error));
      }
    }
  };
  signIn = async (email: string, password: string) => {
    const generation = ++this.generation;
    const intent = ++this.intent;
    this.hide("checking");
    try {
      await this.gateway.signIn(email, password);
      if (intent === this.intent && !this.signingOut && !this.disposed) {
        await this.check();
      }
    } catch (error) {
      if (generation === this.generation && !this.disposed) {
        this.hide("signed-out", message(error));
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
        this.hide("signed-out", message(error));
      }
    } finally {
      this.signingOut = false;
    }
  };
}
function message(error: unknown) {
  return error instanceof Error ? error.message : "目前無法連線，請稍後重試。";
}
