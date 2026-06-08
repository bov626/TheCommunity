import { useCallback, useRef } from "react";
import { mergeApplicationDraft } from "@/lib/application-draft";

type UseApplicationTimerOptions = {
  initialStartedAt?: number | null;
};

/** Timer + JD-copy flags for the apply wizard. Kept in one hook so callbacks stay grouped. */
export function useApplicationTimer(
  clientId: string | null | undefined,
  options?: UseApplicationTimerOptions,
) {
  const filterStartTime = useRef<number | null>(
    options?.initialStartedAt ?? null,
  );
  const jdCopiedRef = useRef(false);

  const resetApplicationTimer = useCallback(() => {
    filterStartTime.current = null;
    jdCopiedRef.current = false;
  }, []);

  const startApplicationTimer = useCallback(
    (persistDraft = true) => {
      filterStartTime.current = Date.now();
      if (clientId && persistDraft) {
        mergeApplicationDraft(clientId, {
          filterStartedAt: filterStartTime.current,
        });
      }
    },
    [clientId],
  );

  return {
    filterStartTime,
    jdCopiedRef,
    resetApplicationTimer,
    startApplicationTimer,
  };
}
