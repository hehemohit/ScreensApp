import { useEffect, useState } from 'react';

/** What a departure board says: 04:59, or 1:05:00 past the hour; never negative. */
export function countdownText(ms: number): string {
  if (ms <= 0) return '00:00';
  const s = Math.ceil(ms / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

/** An instant on the 24-hour clock in Gandhinagar, as the site prints times. */
export const clockText = (iso: string): string =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));

/** AMS's time, ticking: this machine's clock moved by the offset the last view brought. */
export function useServerNow(offset: number, everyMs = 1000): number {
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    setNow(Date.now() + offset);
    const t = setInterval(() => setNow(Date.now() + offset), everyMs);
    return () => clearInterval(t);
  }, [offset, everyMs]);
  return now;
}

/** Whether it is still before `end` (a server-clock time), re-rendering the moment it is not. */
export function useBefore(end: number | null, offset: number): boolean {
  const [, tick] = useState(0);
  const left = end === null ? 0 : end - (Date.now() + offset);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => tick((n) => n + 1), left + 20);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [end, offset, left > 0]);
  return left > 0;
}
