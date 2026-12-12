import { AuthScreen } from "./auth/AuthScreen";

export function App() {
  return <AuthScreen />;
}

export function ServiceUnavailable() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
      <h1 className="text-3xl font-semibold">Schedule 暫時無法使用</h1>
      <p role="alert" className="mt-4 text-stone-600">
        登入服務尚未就緒，請稍後再試或聯絡管理者。
      </p>
    </main>
  );
}
