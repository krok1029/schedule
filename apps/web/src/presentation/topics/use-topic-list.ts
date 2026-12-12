import { useQuery } from "@tanstack/react-query";

import { useTopicReader } from "../application-context";

export function useTopicList(ownerId: string) {
  const read = useTopicReader();
  const query = useQuery({
    queryKey: ["topics", ownerId],
    queryFn: () => read(ownerId),
    networkMode: "always",
  });
  return {
    topics: query.data ?? [],
    loading: query.isPending,
    failed: query.isError,
    retrying: query.isFetching,
    retry: () => {
      void query.refetch();
    },
    empty: query.isSuccess && !query.data.length,
  };
}
