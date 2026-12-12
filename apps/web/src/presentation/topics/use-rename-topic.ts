import { inspectTopicName } from "@schedule/application";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";

import { useTopicRenamer } from "../application-context";
import { messages } from "./topic-message";
import { detailKey } from "./use-topic-detail";

type Topic = { id: string; name: string };
export function useRenameTopic(ownerId: string) {
  const rename = useTopicRenamer();
  const cache = useQueryClient();
  const [draft, setDraft] = useState<{ topic: Topic; input: string } | null>(null);
  const [error, setError] = useState("");
  const afterSave = useRef<null | (() => void)>(null);
  const mutation = useMutation({
    networkMode: "always",
    mutationFn: ({ id, name }: Topic) => rename(ownerId, id, name),
  });
  function cancel() {
    setDraft(null);
    setError("");
  }
  function fail(message: string) {
    afterSave.current = null;
    setError(message);
  }
  function finish() {
    const next = afterSave.current;
    afterSave.current = null;
    cancel();
    next?.();
  }
  function save(next?: () => void) {
    if (!draft) {
      next?.();
      return;
    }
    // Blur precedes click. Attach the navigation to the same pending write.
    if (next) {
      afterSave.current = next;
    }
    if (mutation.isPending) {
      return;
    }
    const { name, problem } = inspectTopicName(draft.input);
    if (problem) {
      fail(messages[problem]);
      return;
    }
    if (name === draft.topic.name) {
      finish();
      return;
    }
    setError("");
    mutation.mutate(
      { id: draft.topic.id, name },
      {
        onError: () => fail("無法重新命名，請再試一次。"),
        onSuccess(result) {
          if ("problem" in result) {
            fail(messages.duplicate);
            return;
          }
          const list = ["topics", ownerId];
          const detail = detailKey(ownerId, result.id);
          void cache.cancelQueries({ queryKey: detail });
          void cache.cancelQueries({ queryKey: list });
          cache.setQueryData(detail, result);
          cache.setQueryData<readonly Topic[]>(list, (old) =>
            old?.map((item) => (item.id === result.id ? result : item)),
          );
          finish();
        },
      },
    );
  }
  return {
    draft,
    error,
    save,
    cancel,
    pending: mutation.isPending,
    begin: (topic: Topic) => setDraft({ topic, input: topic.name }),
    change: (input: string) => {
      setError("");
      if (draft) {
        setDraft({ ...draft, input });
      }
    },
  };
}
