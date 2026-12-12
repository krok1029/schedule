import type { AuthSession, TopicReader } from "@schedule/application";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";

import { TopicList } from "../TopicList";
import { authMessage } from "./auth-message";

export function AuthScreen({ session, topics }: { topics: TopicReader; session: AuthSession }) {
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  useEffect(() => session.start(), [session]);
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === "visible") {
        void session.check();
      }
    };
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [session]);
  function submit(event: FormEvent) {
    event.preventDefault();
    const secret = password;
    setPassword("");
    void session.signIn(email, secret);
  }
  return (
    <main
      className={`mx-auto flex min-h-dvh flex-col px-6 py-12 ${state.status === "signed-in" ? "max-w-6xl" : "max-w-md justify-center"}`}
    >
      <p className="text-sm font-semibold tracking-widest text-emerald-800">SCHEDULE</p>
      <h1 className="mt-4 text-3xl font-semibold">
        {state.status === "signed-in" ? "你的 Schedule" : "登入 Schedule"}
      </h1>
      <section className="mt-8 rounded-2xl border border-stone-300 bg-white p-6">
        {state.status === "signed-in" ? (
          <>
            <p className="break-all text-stone-600">{state.user.email}</p>
            <h2 className="mt-6 text-xl font-semibold">主題工作區</h2>
            <TopicList ownerId={state.user.id} read={topics} />
            <button
              type="button"
              className="mt-6 rounded-lg border border-stone-400 px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2"
              onClick={() => {
                void session.signOut();
              }}
            >
              登出
            </button>
          </>
        ) : (
          <>
            {state.status === "checking" ? (
              <p role="status">正在確認登入狀態…</p>
            ) : (
              <>
                {state.failure && (
                  <p role="alert" className="mb-5 text-red-700">
                    {authMessage(state.failure)}
                  </p>
                )}
                {state.status === "error" && (
                  <button
                    type="button"
                    className="mb-6 underline"
                    onClick={() => {
                      void session.check();
                    }}
                  >
                    重試連線
                  </button>
                )}
                <form onSubmit={submit} className="flex flex-col gap-3">
                  <label htmlFor="email">Email</label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="rounded-lg border border-stone-400 p-3"
                  />
                  <label htmlFor="password" className="mt-3">
                    密碼
                  </label>
                  <input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="rounded-lg border border-stone-400 p-3"
                  />
                  <button
                    type="submit"
                    className="mt-4 rounded-lg bg-emerald-800 px-4 py-3 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    登入
                  </button>
                </form>
                <p className="mt-6 text-sm leading-relaxed text-stone-500">
                  僅供已建立的帳號使用。帳號或密碼需要協助時，請聯絡管理者。
                </p>
              </>
            )}
          </>
        )}
      </section>
    </main>
  );
}
