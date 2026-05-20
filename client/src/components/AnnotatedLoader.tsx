import type { ReactNode } from "react";

/** Default props for LDRS spinner elements used inside AnnotatedLoader */
export const ldrsAnimDefaults = {
  size: 36,
  color: "var(--color-primary)",
  bgOpacity: 0.09,
  stroke: 3,
  strokeLength: 0.25,
} as const;

interface AnnotatedLoaderProps {
  text: string;
  children: ReactNode;
}

export function AnnotatedLoader({ text, children }: AnnotatedLoaderProps) {
  return (
    <div className="flex flex-col items-center gap-3">
      {children}
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
  );
}
