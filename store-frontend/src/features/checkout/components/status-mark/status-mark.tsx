import styles from './status-mark.module.css';
import type { StatusMarkProps } from './status-mark.types';

// The sign of the result, drawn once when it appears: a tick for success and
// a cross for anything that did not go through.
export const StatusMark = ({ tone }: StatusMarkProps) => (
  <span className={`${styles.mark} ${styles[tone]}`}>
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {tone === 'success' ? (
        <path className={styles.stroke} d="M7 14.5l4.5 4.5L21 9.5" />
      ) : (
        <path className={styles.stroke} d="M9 9l10 10M19 9L9 19" />
      )}
    </svg>
  </span>
);
