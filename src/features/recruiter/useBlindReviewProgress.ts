import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { recruiterApi } from "@/api/recruiter";

export function useBlindReviewProgress(
  open: boolean,
  token: string,
  jobId: string | number | null,
  applicationId: string | number | null,
  alreadyViewed: boolean,
  onComplete: (jobId: string | number, applicationId: string | number) => void,
) {
  const [tabs, setTabs] = useState(0);
  const pending = useRef(new Set<number>());
  const generation = useRef(0);

  useEffect(() => {
    generation.current += 1;
    const requestGeneration = generation.current;
    pending.current.clear();
    setTabs(alreadyViewed ? 7 : 0);
    if (open && token && jobId && applicationId && !alreadyViewed) {
      void recruiterApi.getBlindReviewProgress(token, jobId, applicationId).then((result) => {
        if (generation.current !== requestGeneration) return;
        setTabs((previous) => previous | result);
        if (result === 7) onComplete(jobId, applicationId);
      }).catch(() => { /* Individual tab saves still report errors. */ });
    }
  }, [open, token, jobId, applicationId, alreadyViewed, onComplete]);

  const record = useCallback(async (tab: number) => {
    if (!open || !jobId || !applicationId || alreadyViewed || (tabs & (1 << (tab - 1))) || pending.current.has(tab)) return;
    const requestGeneration = generation.current;
    pending.current.add(tab);
    try {
      const result = await recruiterApi.markBlindReviewViewed(token, jobId, applicationId, tab);
      if (requestGeneration !== generation.current) return;
      setTabs((previous) => previous | result);
      if (result === 7) onComplete(jobId, applicationId);
    } catch (error) {
      if (requestGeneration === generation.current) toast.error(error instanceof Error ? error.message : "Unable to save review progress");
    } finally {
      if (requestGeneration === generation.current) pending.current.delete(tab);
    }
  }, [open, token, jobId, applicationId, alreadyViewed, tabs, onComplete]);

  return { tabs, complete: alreadyViewed || tabs === 7, record };
}

