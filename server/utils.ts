export function annotateError(annotation: string, raw: unknown): Error {
  // If it's already an Error, just mutate the message...
  // (preserves class & prototype)
  if (raw instanceof Error) {
    raw.message = `${annotation}: ${raw?.message ?? ""}`;
    return raw;
  }

  // Alternative version, using .cause even for instanceof Error
  // if (raw instanceof Error)
  //   return new Error(`${annotation}: ${raw.message}`, { cause: raw });

  // Not an Error — coerce to string and use as cause (Node 16+)
  return new Error(`${annotation}: ${String(raw)}`, { cause: raw });
}
