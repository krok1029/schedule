import type { TopicReader } from "@schedule/application";
import { useQuery } from "@tanstack/react-query";

export function TopicList({ ownerId, read }: { ownerId: string; read: TopicReader }) {
  const query = useQuery({
    queryKey: ["topics", ownerId],
    queryFn: () => read(ownerId),
    networkMode: "always",
  });
  return (
    <div className="mt-5 grid min-h-72 overflow-hidden rounded-xl border border-stone-200 md:grid-cols-[18rem_1fr]">
      <aside aria-label="主題清單" className="bg-stone-50 p-5">
        <h3 className="mb-4 font-semibold text-emerald-900">主題</h3>
        {query.isError ? (
          <div>
            <p role="alert">無法載入主題</p>
            <button
              type="button"
              className="mt-3 rounded-lg bg-emerald-800 px-4 py-2 text-white"
              disabled={query.isFetching}
              onClick={() => {
                void query.refetch();
              }}
            >
              重試
            </button>
          </div>
        ) : query.isPending ? (
          <p role="status">正在載入主題…</p>
        ) : query.data.length ? (
          <ul className="divide-y divide-stone-200">
            {query.data.map((topic) => (
              <li className="py-3 break-all" key={topic.id}>
                {topic.name}
              </li>
            ))}
          </ul>
        ) : (
          <p>尚無主題</p>
        )}
      </aside>
      <div className="grid place-items-center p-8 text-center text-stone-600">
        {query.isSuccess && !query.data.length && <p>從建立第一個主題開始，整理你想記錄的內容。</p>}
      </div>
    </div>
  );
}
