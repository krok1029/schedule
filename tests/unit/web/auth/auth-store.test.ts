import { afterEach, expect, it, vi } from "vitest";

import {
  AuthStore,
  type AuthGateway,
  type Identity,
} from "../../../../apps/web/src/auth/auth-store";
const user: Identity = { id: "a", email: "a@example.invalid", expiresAt: 4_000_000_000 };
const cleanups: Array<() => void> = [];
afterEach(() => {
  cleanups.splice(0).forEach((fn) => fn());
  vi.useRealTimers();
});
function setup() {
  let event: (signedOut: boolean) => void = () => {};
  const gateway: AuthGateway = {
    current: vi.fn(async () => user),
    signIn: vi.fn(async () => {}),
    signOut: vi.fn(async () => {}),
    subscribe: vi.fn((callback) => {
      event = callback;
      return () => {};
    }),
  };
  const clear = vi.fn();
  const store = new AuthStore(gateway, clear);
  cleanups.push(store.start());
  return { gateway, store, clear, event: (out: boolean) => event(out) };
}
const tick = async () => {
  await new Promise<void>((resolve) => queueMicrotask(resolve));
};

it("should gate stored credentials until remote verification and clear cache on logout", async () => {
  const { store, gateway, clear } = setup();
  expect(store.getSnapshot().user).toBeNull();
  await tick();
  expect(store.getSnapshot().status).toBe("signed-in");
  let finish: () => void = () => {};
  vi.mocked(gateway.signOut).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const loggingOut = store.signOut();
  expect(store.getSnapshot().user).toBeNull();
  expect(clear).toHaveBeenCalled();
  finish();
  await loggingOut;
  expect(store.getSnapshot().status).toBe("signed-out");
});
it("should not restore a stale in-flight verification after logout", async () => {
  const { store, gateway } = setup();
  await tick();
  let resolve: (value: Identity) => void = () => {};
  vi.mocked(gateway.current).mockImplementation(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  const check = store.check();
  await store.signOut();
  resolve(user);
  await check;
  expect(store.getSnapshot().status).toBe("signed-out");
});
it("should hide protected data on network failure and recover only after verification", async () => {
  const { store, gateway } = setup();
  await tick();
  vi.mocked(gateway.current).mockRejectedValueOnce(new Error("network unavailable"));
  await store.check();
  expect(store.getSnapshot()).toMatchObject({ status: "error", user: null });
  await store.check();
  expect(store.getSnapshot().status).toBe("signed-in");
});
it("should discard cached account data on auth change and invalidate expired credentials", async () => {
  const { store, gateway, clear, event } = setup();
  await tick();
  clear.mockClear();
  vi.mocked(gateway.current).mockResolvedValue({ ...user, id: "b" });
  event(false);
  await tick();
  await tick();
  expect(store.getSnapshot().user?.id).toBe("b");
  expect(clear).toHaveBeenCalled();
  vi.mocked(gateway.current).mockResolvedValue({ ...user, expiresAt: 1 });
  await store.check();
  expect(store.getSnapshot()).toMatchObject({ status: "error", user: null });
  event(true);
  expect(store.getSnapshot().status).toBe("signed-out");
});
it("should check again at token expiry rather than leave protected UI open", async () => {
  vi.useFakeTimers();
  const { store, gateway } = setup();
  vi.mocked(gateway.current).mockResolvedValue({
    ...user,
    expiresAt: Math.floor(Date.now() / 1000) + 2,
  });
  await store.check();
  vi.mocked(gateway.current).mockResolvedValue(null);
  await vi.advanceTimersByTimeAsync(2100);
  expect(store.getSnapshot().status).toBe("signed-out");
});
it("should report failed login and never show a success state", async () => {
  const { store, gateway } = setup();
  await tick();
  vi.mocked(gateway.signIn).mockRejectedValue(new Error("invalid credentials"));
  await store.signIn("a@example.invalid", "wrong");
  expect(store.getSnapshot()).toMatchObject({
    status: "signed-out",
    user: null,
    message: "invalid credentials",
  });
});
