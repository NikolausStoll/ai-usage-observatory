import type { ReactNode } from "react";

/** Native tooltip on hover; help cursor like ModelLabel. */
export function TokenHint({ title, children }: { title: string; children: ReactNode }) {
  return (
    <span className="token-hint" title={title}>
      {children}
    </span>
  );
}

export function cacheWriteTokenHint(cacheWriteTokens: number | null | undefined): string | null {
  if (cacheWriteTokens == null) return null;
  return `${cacheWriteTokens.toLocaleString()} cache write tokens (included in input)`;
}

export function reasoningTokenHint(reasoningTokens: number | null | undefined): string | null {
  if (reasoningTokens == null) return null;
  return `${reasoningTokens.toLocaleString()} reasoning tokens (included in output)`;
}

export function cachedTokenHint(cachedInputTokens: number | null | undefined): string | null {
  if (cachedInputTokens == null) return null;
  return `${cachedInputTokens.toLocaleString()} cached tokens`;
}

export function outputTokenHint(
  reasoningTokens: number | null | undefined,
  cachedInputTokens: number | null | undefined
): string | null {
  const parts = [reasoningTokenHint(reasoningTokens), cachedTokenHint(cachedInputTokens)].filter(
    (p): p is string => p != null
  );
  return parts.length ? parts.join(" · ") : null;
}
