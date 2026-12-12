import { useTopicList } from "./use-topic-list";
export function TopicList({ ownerId }: { ownerId: string }) {
  const { topics, loading, failed, retrying, retry, empty } = useTopicList(ownerId);
  return (
    <div className="mt-5 grid min-h-72 overflow-hidden rounded-xl border border-stone-200 md:grid-cols-[18rem_1fr]">
      <aside aria-label="主題清單" className="bg-stone-50 p-5">
        <h3 className="mb-4 font-semibold text-emerald-900">主題</h3>
        {failed ? (
          <div>
            <p role="alert">無法載入主題</p>
            <button
              type="button"
              className="mt-3 rounded-lg bg-emerald-800 px-4 py-2 text-white"
              disabled={retrying}
              onClick={retry}
            >
              重試
            </button>
          </div>
        ) : loading ? (
          <p role="status">正在載入主題…</p>
        ) : topics.length ? (
          <ul className="divide-y divide-stone-200">
            {topics.map((topic) => (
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
        {empty && <p>從建立第一個主題開始，整理你想記錄的內容。</p>}
      </div>
    </div>
  );
}
