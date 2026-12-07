/** Native tooltip on a compact “?” mark. */
export function TokenHint({ title }: { title: string }) {
  return (
    <abbr className="token-hint" title={title}>
      ?
    </abbr>
  );
}

export function reasoningTokenHint(reasoningTokens: number | null | undefined): string | null {
  if (reasoningTokens == null) return null;
  return `${reasoningTokens.toLocaleString()} reasoning tokens (included in output)`;
}
