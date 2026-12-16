import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { candidateApi, type PublicJobPost } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { isCandidateRole } from "@/lib/roles";

export const FAVORITE_JOBS_QUERY_KEY = ["candidate", "favorites"] as const;

export const useFavoriteJobs = () => {
  const { user, token } = useAuth();
  const queryClient = useQueryClient();
  const enabled = Boolean(token && isCandidateRole(user?.role));

  const query = useQuery<PublicJobPost[]>({
    queryKey: [...FAVORITE_JOBS_QUERY_KEY, user?.id ?? "guest"],
    queryFn: () => candidateApi.listFavoriteJobs(token!),
    enabled,
    staleTime: 60_000,
  });

  const favoriteJobIds = useMemo(
    () => new Set((query.data ?? []).map((job) => String(job.id))),
    [query.data],
  );

  const isJobFavorited = useCallback(
    (jobId: string | number) => favoriteJobIds.has(String(jobId)),
    [favoriteJobIds],
  );

  const syncFavoriteInCache = useCallback(
    (updatedJob: PublicJobPost, isFavorited: boolean) => {
      queryClient.setQueryData<PublicJobPost[]>(
        [...FAVORITE_JOBS_QUERY_KEY, user?.id ?? "guest"],
        (current = []) => {
          const filtered = current.filter((item) => String(item.id) !== String(updatedJob.id));
          return isFavorited ? [updatedJob, ...filtered] : filtered;
        },
      );
    },
    [queryClient, user?.id],
  );

  return {
    favoriteJobs: query.data ?? [],
    favoriteJobIds,
    isJobFavorited,
    syncFavoriteInCache,
    isLoading: query.isLoading,
  };
};
