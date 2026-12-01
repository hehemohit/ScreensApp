// The small set of shadcn-shaped primitives this console actually uses.
//
// Same conventions as shadcn/ui -- cva variants, a `cn` merge, components you
// own rather than import -- sized and coloured by the Claude Design redesign
// (docs/ams-redesign, sections 2b and 5a). Every panel can say what it is, how
// many, and offer one action; every state is a dot and a word; every list says
// how much of it you are seeing; and empty, loading and broken each have a way
// to look that is not a bare dash.

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/* ---- button --------------------------------------------------------------

  Five jobs, three sizes, all pills. An ellipsis in a label means a
  confirmation follows; a destructive button never sits next to the primary
  one. `lg` is 56px, for the door, where it is pressed by a
  thumb at arm's length.

  `primary` is the call -- orange, and at most one to a screen. `outline` is
  the careful one: it leads somewhere that matters, such as the release
  review, without being the thing that does it.                              */

// Exported for links that must look like a button, such as a redirect to Google.
export const button = cva(
  'inline-flex items-center justify-center gap-2 rounded-full border font-semibold ' +
  'transition-[background-color,color,border-color] duration-150 ease-out ' +
  'disabled:pointer-events-none disabled:bg-[var(--panel-2)] disabled:text-[var(--ink-3)] disabled:border-[var(--line-strong)] ' +
  'whitespace-nowrap select-none',
  {
    variants: {
      variant: {
        // The one thing on a panel that should be pressed.
        primary: 'border-[var(--call)] bg-[var(--call)] text-[var(--on-call)] font-bold hover:bg-[var(--call-hover)] hover:border-[var(--call-hover)]',
        default: 'border-[var(--line-strong)] bg-[var(--panel)] text-[var(--ink)] hover:border-[var(--ink-3)]',
        outline: 'border-[1.5px] border-[var(--ink)] bg-transparent text-[var(--ink)] font-bold hover:bg-[var(--held-bg)]',
        // Ink on paper, paper on ink: "Scan the next badge". The next step,
        // where a screen has one but it is not the thing to be careful about.
        solid: 'border-[var(--sel)] bg-[var(--sel)] text-[var(--on-sel)] font-bold hover:opacity-90',
        // A link that behaves like a button: "All campaigns".
        quiet: 'border-transparent bg-transparent text-[var(--accent)] hover:text-[var(--accent-hover)]',
        danger: 'border-[color-mix(in_srgb,var(--broken)_25%,transparent)] bg-[var(--broken-bg)] text-[var(--broken)] hover:border-[var(--broken)]',
        // The older subdued text button, kept for the screens not yet redrawn.
        ghost: 'border-transparent bg-transparent font-medium text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--panel-2)]',
      },
      size: {
        sm: 'h-8 px-3 text-[12.5px]',
        md: 'h-[38px] px-[18px] text-[13.5px]',
        lg: 'h-14 px-6 text-[17px] font-bold w-full',
      },
    },
    defaultVariants: { variant: 'default', size: 'md' },
  },
);

export const Button = React.forwardRef<HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof button>>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(button({ variant, size }), className)} {...props} />
  ),
);
Button.displayName = 'Button';

/* ---- panel ---------------------------------------------------------------

  Label, count and one action in the header. Help lives in the header or under
  a field -- never as a paragraph above the controls.                         */

export function Panel({ title, count, action, help, right, children, className }: {
  title?: React.ReactNode;
  count?: number | string;
  action?: React.ReactNode;
  help?: React.ReactNode;
  /** The older name for `action`. */
  right?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const act = action ?? right;
  return (
    <section className={cn('panel', className)}>
      {(title || act) && (
        // Wraps rather than squeezes: on a phone the action drops under the
        // title instead of crushing it into three lines.
        <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b px-4 py-2.5">
          <div className="flex max-w-full shrink-0 items-baseline gap-2">
            <h2 className="lbl">{title}</h2>
            {count !== undefined && <span className="fig text-[12px] font-medium text-[var(--ink-2)]">{count}</span>}
          </div>
          {act}
        </header>
      )}
      {help && <p className="t-help border-b px-4 py-2">{help}</p>}
      {children}
    </section>
  );
}

/* ---- state ---------------------------------------------------------------

  One component for every place a state is shown, so "sent" looks identical in
  a table, a total and a banner. Always a 6px dot and a word: colour never
  carries a state alone.                                                      */

export type Tone = 'held' | 'moving' | 'through' | 'broken';
/** The outbox's own words, which older screens pass. */
export type State = 'held' | 'approved' | 'sent' | 'failed';

const TONE_OF: Record<Tone | State, Tone> = {
  held: 'held', moving: 'moving', through: 'through', broken: 'broken',
  approved: 'moving', sent: 'through', failed: 'broken',
};
const WORD: Record<State, string> = { held: 'Held', approved: 'Queued', sent: 'Sent', failed: 'Failed' };

export function Pill({ state, children, className }: { state: Tone | State; children?: React.ReactNode; className?: string }) {
  const tone = TONE_OF[state];
  return (
    <span
      className={cn('inline-flex flex-none items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-[1.5]', className)}
      style={{
        color: `var(--${tone})`, background: `var(--${tone}-bg)`,
        borderColor: `color-mix(in srgb, var(--${tone}) 28%, transparent)`,
      }}
    >
      <span aria-hidden className="size-1.5 flex-none rounded-full" style={{ background: `var(--${tone})` }} />
      {children ?? WORD[state as State] ?? state}
    </span>
  );
}

/**
 * A state as a rubber stamp, slightly off level. For a list of people, where
 * the state is a fact about them rather than something moving: booked,
 * checked in, cancelled. Still a word, so it survives without its colour.
 */
export function Stamp({ state, children }: { state: Tone; children: React.ReactNode }) {
  return <span className="stamp" style={{ color: `var(--${state})` }}>{children}</span>;
}

/* ---- figure --------------------------------------------------------------

  A tabular numeral, a label, and one line of what it counts. Only the
  screen's own subject is `lg`.                                               */

export function Figure({ n, label, hint, size = 'sm', state, tone, className }: {
  n: number | string; label: string; hint?: React.ReactNode;
  size?: 'lg' | 'sm'; state?: Tone;
  /** An explicit colour, for the older screens. */
  tone?: string;
  className?: string;
}) {
  const colour = state ? `var(--${state})` : tone ?? 'var(--ink)';
  return (
    <div className={cn('px-4 py-3', className)}>
      <div className={cn('fig leading-none', size === 'lg' ? 'text-[34px]' : 'text-[24px]')} style={{ color: colour }}>{n}</div>
      <div className="lbl mt-2 flex items-center gap-1.5">
        {state && <span aria-hidden className="size-1.5 rounded-full" style={{ background: colour }} />}
        {label}
      </div>
      {hint && <div className="t-help mt-1">{hint}</div>}
    </div>
  );
}

/* ---- inputs --------------------------------------------------------------

  Label above, help below, 40px on a desk and 44px with 17px text on a phone,
  so iOS never zooms into the field.                                          */

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'ams-input h-10 w-full rounded-[var(--r)] border border-[var(--line-strong)] bg-[var(--panel)] px-3 text-[14px] text-[var(--ink)]',
        'placeholder:text-[var(--ink-3)] aria-[invalid=true]:border-[var(--broken)]',
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = 'Input';

export function Field({ label, help, error, children, className }: {
  label: React.ReactNode; help?: React.ReactNode; error?: React.ReactNode;
  children: React.ReactNode; className?: string;
}) {
  return (
    <label className={cn('grid gap-1.5', className)}>
      <span className="lbl">{label}</span>
      {children}
      {error
        ? <span className="flex gap-1.5 text-[12px] leading-[1.5] text-[var(--broken)]">
            <span aria-hidden className="mt-[5px] size-[7px] flex-none rounded-full bg-[var(--broken)]" />{error}
          </span>
        : help && <span className="t-help">{help}</span>}
    </label>
  );
}

/* ---- rows ----------------------------------------------------------------

  One line of identity, one of detail, a code and a state on the right. The
  whole row is the target, not a small link inside it.                        */

export function ListRow({ title, detail, code, end, onClick, current, className }: {
  title: React.ReactNode; detail?: React.ReactNode; code?: React.ReactNode; end?: React.ReactNode;
  onClick?: () => void; current?: boolean; className?: string;
}) {
  const inner = (
    <>
      <span className="min-w-0 flex-1">
        <span className="t-identity block truncate text-[var(--ink)]">{title}</span>
        {detail && <span className="mt-0.5 block truncate text-[12px] leading-[1.5] text-[var(--ink-2)]">{detail}</span>}
      </span>
      {code && <span className="fig hidden flex-none text-[12px] text-[var(--ink-3)] sm:inline">{code}</span>}
      {end}
    </>
  );
  const cls = cn('flex w-full items-center gap-3 border-b px-4 py-3 text-left last:border-b-0', className);
  return onClick
    ? <button type="button" onClick={onClick} className={cn(cls, 'hover:bg-[var(--panel-2)]', current && 'bg-[var(--accent-bg)]')}
        aria-current={current || undefined}>{inner}</button>
    : <div className={cls}>{inner}</div>;
}

/** "Showing 50 of 697", and the way to the next 50. Every list pages. */
export function Pager({ shown, total, onPrev, onNext }: {
  shown: number; total: number; onPrev?: () => void; onNext?: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-t bg-[var(--panel-2)] px-4 py-2">
      <span className="text-[12px] text-[var(--ink-2)]">
        Showing <span className="fig">{shown.toLocaleString()}</span> of <span className="fig">{total.toLocaleString()}</span>
      </span>
      <span className="flex gap-1.5">
        {onPrev && <Button size="sm" onClick={onPrev}>Previous</Button>}
        {onNext && <Button size="sm" onClick={onNext}>Next 50</Button>}
      </span>
    </div>
  );
}

/* ---- empty, loading, broken ----------------------------------------------- */

export function Empty({ title, children, action }: { title: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="px-4 py-6 text-center">
      <p className="t-identity text-[var(--ink)]">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-[360px] text-[12.5px] leading-[1.5] text-[var(--ink-2)]">{children}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

/** The shape of the rows that will replace it. No spinners. */
export function Skeleton({ rows = 3, className }: { rows?: number; className?: string }) {
  const widths = ['35%', '72%', '58%', '64%', '45%'];
  return (
    <div className={cn('panel px-4 py-3.5', className)} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-[11px] rounded bg-[var(--held-bg)]" style={{ width: widths[i % widths.length], marginTop: i ? 9 : 0 }} />
      ))}
    </div>
  );
}

/** What happened, what it means, and the one thing to do next. */
export function ErrorNote({ title, children, action }: { title: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div role="alert" className="flex gap-2.5 rounded-[var(--r)] border px-3.5 py-3"
      style={{ background: 'var(--broken-bg)', borderColor: 'color-mix(in srgb, var(--broken) 25%, transparent)' }}>
      <span aria-hidden className="grid size-[18px] flex-none place-items-center rounded-full bg-[var(--broken)] text-[12px] font-bold text-[var(--panel)]">!</span>
      <div>
        <p className="text-[13.5px] font-semibold leading-[1.4] text-[var(--ink)]">{title}</p>
        {children && <p className="mt-1 text-[12.5px] leading-[1.55] text-[var(--ink)]">{children}</p>}
        {action && <div className="mt-2.5">{action}</div>}
      </div>
    </div>
  );
}
