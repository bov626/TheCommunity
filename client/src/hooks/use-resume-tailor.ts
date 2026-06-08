import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  tailorResumeSections,
  type ResumeTailorSectionsResponse,
} from "@/lib/api";
import {
  TOUR_MOCK_TAILOR_RESULT,
  TOUR_TAILOR_DURATION_MS,
} from "@/lib/hub-tour-mock-jd";

export function resumeTailorQueryKey(jobDescription: string) {
  return ["resume-tailor-sections", jobDescription.trim()] as const;
}

const TOUR_TAILOR_QUERY_KEY = ["resume-tailor-sections-tour-preview"] as const;

export function useResumeTailor(
  jobDescription: string,
  options?: { tourPreview?: boolean },
) {
  const jd = jobDescription.trim();
  const tourPreview = options?.tourPreview ?? false;

  return useQuery({
    queryKey: tourPreview ? TOUR_TAILOR_QUERY_KEY : resumeTailorQueryKey(jd),
    queryFn: async (): Promise<ResumeTailorSectionsResponse> => {
      if (tourPreview) {
        await new Promise((resolve) =>
          window.setTimeout(resolve, TOUR_TAILOR_DURATION_MS),
        );
        return TOUR_MOCK_TAILOR_RESULT;
      }
      return tailorResumeSections(jd);
    },
    enabled: tourPreview || !!jd,
    staleTime: 10 * 60 * 1000,
    retry: tourPreview ? 0 : 1,
  });
}

export function prefetchResumeTailor(
  queryClient: ReturnType<typeof useQueryClient>,
  jobDescription: string,
): Promise<void> {
  const jd = jobDescription.trim();
  if (!jd) return Promise.resolve();

  return queryClient
    .prefetchQuery({
      queryKey: resumeTailorQueryKey(jd),
      queryFn: () => tailorResumeSections(jd),
      staleTime: 10 * 60 * 1000,
    })
    .then(() => undefined);
}

export type { ResumeTailorSectionsResponse };
