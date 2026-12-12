import { useQuery } from "@tanstack/react-query";

import { useTopicDetailReader } from "../application-context";

export function detailKey(ownerId: string, id: string) {
  return ["topic", ownerId, id] as const;
}

export function useTopicDetail(ownerId: string, id: string) {
  const read = useTopicDetailReader();
  const query = useQuery({
    queryKey: detailKey(ownerId, id),
    queryFn: () => read(ownerId, id),
    networkMode: "always",
  });
  return {
    topic: query.data,
    failed: query.isError,
    retrying: query.isFetching,
    retry: () => {
      void query.refetch();
    },
  };
}
