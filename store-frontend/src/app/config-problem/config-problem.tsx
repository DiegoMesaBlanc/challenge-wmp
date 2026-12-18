import styles from './config-problem.module.css';
import type { ConfigProblemProps } from './config-problem.types';

// Shown instead of a blank page when a setting of the build is wrong. The
// message only names the setting, never its value.
export const ConfigProblem = ({ message }: ConfigProblemProps) => (
  <div className={styles.problem} role="alert">
    <h1 className={styles.title}>This page is not set up correctly</h1>
    <p className={styles.message}>
      It cannot start until its settings are fixed.
    </p>
    <p className={styles.detail}>{message}</p>
  </div>
);
