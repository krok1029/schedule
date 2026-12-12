import { inspectTopicName } from "@schedule/application";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useTopicCreator } from "../application-context";
import { messages } from "./topic-message";
import { detailKey } from "./use-topic-detail";
export function useCreateTopic(ownerId: string, onCreated: (id: string) => void) {
  const create = useTopicCreator();
  const cache = useQueryClient();
  const [input, setInput] = useState("");
  const [touched, setTouched] = useState(false);
  const { name, count, problem } = inspectTopicName(input);
  const mutation = useMutation({
    networkMode: "always",
    mutationFn: () => create(ownerId, name),
  });
  const duplicate = mutation.data && "problem" in mutation.data;
  function submit() {
    setTouched(true);
    if (problem || mutation.isPending) {
      return;
    }
    mutation.mutate(undefined, {
      onSuccess(result) {
        if ("problem" in result) {
          return;
        }
        void cache.invalidateQueries({ queryKey: ["topics", ownerId] });
        cache.setQueryData(detailKey(ownerId, result.id), result);
        onCreated(result.id);
      },
    });
  }
  return {
    input,
    count,
    submit,
    pending: mutation.isPending,
    failed: mutation.isError,
    fieldError: touched && problem ? messages[problem] : duplicate ? messages.duplicate : null,
    blur: () => setTouched(true),
    change: (value: string) => {
      mutation.reset();
      setInput(value);
    },
  };
}
