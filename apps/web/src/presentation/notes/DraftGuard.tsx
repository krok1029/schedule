import type { ReactNode } from "react";

import { DraftContext, useGuardedSignOut } from "./use-guarded-sign-out";

export function DraftGuard({
  ownerId,
  signOut,
  children,
}: {
  ownerId: string;
  signOut: () => Promise<void>;
  children: ReactNode;
}) {
  const { drafts, dialog, request, retry, discard, pending, failed } = useGuardedSignOut(
    ownerId,
    signOut,
  );
  return (
    <DraftContext.Provider value={drafts}>
      {children}
      <button
        type="button"
        className="mt-6 rounded-lg border border-stone-400 px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2"
        onClick={request}
      >
        登出
      </button>
      <dialog
        aria-label="登出前確認"
        className="m-auto max-w-md rounded-xl p-6 backdrop:bg-black/35"
        ref={dialog}
        onCancel={(event) => {
          if (pending) {
            event.preventDefault();
          }
        }}
      >
        <h2 className="text-lg font-semibold">還有未儲存的筆記</h2>
        <p className="my-3">要重試儲存所有主題的草稿，還是捨棄草稿並登出？</p>
        {failed && (
          <p role="alert" className="mb-3 text-red-700">
            仍有筆記未儲存。請確認連線或回到主題處理版本衝突。
          </p>
        )}
        <div className="flex flex-wrap gap-3 [&_button]:rounded-lg [&_button]:border [&_button]:px-3 [&_button]:py-2">
          <button type="button" disabled={pending} onClick={() => void retry()}>
            {pending ? "儲存中…" : "重試並登出"}
          </button>
          <button type="button" disabled={pending} onClick={discard}>
            捨棄並登出
          </button>
          <button type="button" disabled={pending} onClick={() => dialog.current?.close()}>
            取消登出
          </button>
        </div>
      </dialog>
    </DraftContext.Provider>
  );
}
