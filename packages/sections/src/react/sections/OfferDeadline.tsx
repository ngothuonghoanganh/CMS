'use client';

import { type ReactNode, useSyncExternalStore } from 'react';
import { formatDeadline, offerEndsAt } from '../../schema/sections/offer.js';
import styles from './Offer.module.css';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** "Còn 3 ngày 04:05:06", or without days in the last one. */
export function remainingText(ms: number): string {
  const days = Math.floor(ms / DAY);
  const clock = `${pad(Math.floor((ms % DAY) / HOUR))}:${pad(Math.floor((ms % HOUR) / MINUTE))}:${pad(Math.floor((ms % MINUTE) / SECOND))}`;
  return days > 0 ? `Còn ${days} ngày ${clock}` : `Còn ${clock}`;
}

export function endedText(deadline: string): string {
  return `Ưu đãi đã kết thúc ngày ${formatDeadline(deadline)}`;
}

/** Ticks once a second while a countdown is on the page. */
function subscribeToSeconds(onTick: () => void): () => void {
  const timer = window.setInterval(onTick, SECOND);
  return () => {
    window.clearInterval(timer);
  };
}

/** Now, to the second: the same value between ticks, as `useSyncExternalStore` needs. */
function currentSecond(): number {
  return Math.floor(Date.now() / SECOND) * SECOND;
}

function noTimeOnServer(): null {
  return null;
}

export interface OfferDeadlineProps {
  deadline: string;
  /** Whether the offer had ended when the page was rendered (ADR-038). */
  expiredAtRender: boolean;
  /** The offer's button, hidden once the offer ends. */
  children: ReactNode;
}

/**
 * The deadline of an offer on a live page. The server draws "Hạn chót: dd/mm/yyyy", or the ended
 * notice when the offer was already over; a live page stays cached until the next publish, so the
 * browser checks again, counts down every second and hides the button once the offer ends.
 */
export function OfferDeadline({ deadline, expiredAtRender, children }: OfferDeadlineProps) {
  const endsAt = offerEndsAt(deadline);
  // Null on the server and while hydrating, so the first render matches the server's.
  const now = useSyncExternalStore(subscribeToSeconds, currentSecond, noTimeOnServer);
  const expired = now === null || endsAt === null ? expiredAtRender : now >= endsAt;
  if (expired) {
    return (
      <p className={styles.ended} data-offer-state="ended">
        {endedText(deadline)}
      </p>
    );
  }
  return (
    <>
      <p className={styles.deadline} data-offer-state={now === null ? 'static' : 'counting'}>
        {now !== null && endsAt !== null ? (
          <span className={styles.countdown} role="timer">
            {remainingText(endsAt - now)}
          </span>
        ) : null}
        <span className={styles.deadlineDate}>Hạn chót: {formatDeadline(deadline)}</span>
      </p>
      {children}
    </>
  );
}
