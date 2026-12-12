import { useState } from "react";

import { CreateTopicDialog } from "./CreateTopicDialog";
import { useTopicDetail } from "./use-topic-detail";
import { useTopicList } from "./use-topic-list";

export function TopicList({ ownerId }: { ownerId: string }) {
  const { topics, loading, failed, retrying, retry, empty } = useTopicList(ownerId);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  return (
    <div className="mt-5 grid min-h-72 overflow-hidden rounded-xl border border-stone-200 md:grid-cols-[18rem_1fr]">
      <aside aria-label="主題清單" className="bg-stone-50 p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-semibold text-emerald-900">主題</h3>
          <button
            type="button"
            className="rounded-lg bg-emerald-800 px-3 py-2 text-white"
            onClick={() => setOpen(true)}
          >
            新增主題
          </button>
        </div>
        {open && (
          <CreateTopicDialog
            ownerId={ownerId}
            onClose={() => setOpen(false)}
            onCreated={(id) => {
              setActive(id);
              setOpen(false);
            }}
          />
        )}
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
          <ul className="max-h-[60vh] divide-y divide-stone-200 overflow-y-auto">
            {topics.map((topic) => (
              <li key={topic.id}>
                <button
                  type="button"
                  className="w-full rounded-lg px-3 py-3 text-left break-all hover:bg-stone-100 aria-current:bg-emerald-100 aria-current:text-emerald-950"
                  aria-current={active === topic.id ? "true" : undefined}
                  onClick={() => setActive(topic.id)}
                >
                  {topic.name}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>尚無主題</p>
        )}
      </aside>
      <div className="grid place-items-center p-8 text-center text-stone-600">
        {active ? (
          <TopicDetail
            ownerId={ownerId}
            id={active}
            name={topics.find((topic) => topic.id === active)?.name}
          />
        ) : (
          empty && (
            <div>
              <p>從建立第一個主題開始，整理你想記錄的內容。</p>
              <button
                className="mt-4 text-emerald-800 underline"
                type="button"
                onClick={() => setOpen(true)}
              >
                建立第一個主題
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
}

function TopicDetail({
  ownerId,
  id,
  name,
}: {
  ownerId: string;
  id: string;
  name: string | undefined;
}) {
  const { topic, failed, retry, retrying } = useTopicDetail(ownerId, id);
  if (failed) {
    return (
      <div>
        <p role="alert">無法載入{name ? "「" + name + "」" : "此主題"}</p>
        <button
          type="button"
          className="mt-3 rounded-lg bg-emerald-800 px-4 py-2 text-white"
          disabled={retrying}
          onClick={retry}
        >
          重試
        </button>
      </div>
    );
  }
  if (!topic) {
    return <p role="status">正在載入主題內容…</p>;
  }
  return <h2 className="text-xl font-semibold break-all">{topic.name}</h2>;
}
