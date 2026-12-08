import { useCallback, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export type TokenHintRow = {
  label: string;
  amount: number | null;
};

function fmtAmount(n: number | null): string {
  if (n === null) return "—";
  return n.toLocaleString();
}

/** Hover/focus popover with a small label/amount table. */
export function TokenHint({ rows, children }: { rows: TokenHintRow[]; children: ReactNode }) {
  const triggerRef = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const popoverId = useId();

  const place = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const estimatedHeight = 12 + rows.length * 22;
    const spaceBelow = window.innerHeight - r.bottom;
    const top =
      spaceBelow < estimatedHeight + 8 ? Math.max(8, r.top - estimatedHeight - 4) : r.bottom + 4;
    const left = Math.min(r.left, Math.max(8, window.innerWidth - 180));
    setPos({ top, left });
  }, [rows.length]);

  const show = useCallback(() => {
    place();
    setOpen(true);
  }, [place]);

  const hide = useCallback(() => setOpen(false), []);

  if (rows.length === 0) return <>{children}</>;

  return (
    <span
      ref={triggerRef}
      className="token-hint"
      tabIndex={0}
      aria-describedby={open ? popoverId : undefined}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {children}
      {open
        ? createPortal(
            <div
              id={popoverId}
              className="token-hint-popover"
              role="tooltip"
              style={{ top: pos.top, left: pos.left }}
            >
              <table className="token-hint-popover__table">
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.label}>
                      <th scope="row">{row.label}</th>
                      <td className="mono num">{fmtAmount(row.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>,
            document.body
          )
        : null}
    </span>
  );
}

export function inputTokenHintRows(
  inputTokens: number | null | undefined,
  cacheWriteTokens: number | null | undefined,
  cachedInputTokens: number | null | undefined
): TokenHintRow[] | null {
  const detail: TokenHintRow[] = [];
  if (cacheWriteTokens != null) detail.push({ label: "Cache write", amount: cacheWriteTokens });
  if (cachedInputTokens != null) detail.push({ label: "Cached", amount: cachedInputTokens });
  if (detail.length === 0) return null;
  return [{ label: "Input", amount: inputTokens ?? null }, ...detail];
}

export function outputTokenHintRows(
  outputTokens: number | null | undefined,
  reasoningTokens: number | null | undefined
): TokenHintRow[] | null {
  if (reasoningTokens == null) return null;
  return [
    { label: "Output", amount: outputTokens ?? null },
    { label: "Reasoning", amount: reasoningTokens },
  ];
}
