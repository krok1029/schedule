import { useState } from "react";
import { validatePreviewName } from "@schedule/shared-input";

export function App() {
  const [name, setName] = useState("");
  const result = validatePreviewName(name);
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center px-6 py-16">
      <p className="text-sm font-semibold tracking-widest text-emerald-800">SCHEDULE</p>
      <h1 className="mt-4 text-4xl leading-tight font-semibold sm:text-5xl">
        安排好時間，接著往前。
      </h1>
      <p className="mt-6 max-w-xl text-lg leading-relaxed text-stone-600">
        把每週的安排、上次的進度與下一步放在一起。
      </p>
      <section
        aria-labelledby="preview-title"
        className="mt-10 rounded-2xl border border-stone-300 bg-white p-6"
      >
        <h2 id="preview-title" className="text-xl font-semibold">
          開發預覽
        </h2>
        <p className="mt-3 leading-relaxed text-stone-600">
          目前是應用程式的起始畫面，項目建立與保存功能尚未開放。
        </p>
      </section>
      <section
        aria-labelledby="validation-title"
        className="mt-6 rounded-2xl border border-stone-300 bg-white p-6"
      >
        <h2 id="validation-title" className="text-xl font-semibold">
          共用輸入規則預覽
        </h2>
        <p className="mt-3 text-stone-600">輸入測試名稱，確認網頁與手機得到相同結果。</p>
        <label htmlFor="preview-name" className="mt-4 block">
          測試名稱
        </label>
        <input
          id="preview-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="mt-2 w-full rounded-lg border border-stone-400 p-3"
        />
        <p role="status" className={`mt-3 ${result.ok ? "text-emerald-700" : "text-red-700"}`}>
          {result.ok ? `有效：${result.value}` : result.message}
        </p>
        <p className="mt-3 text-sm text-stone-500">這是開發驗證畫面，不會儲存資料。</p>
      </section>
    </main>
  );
}
