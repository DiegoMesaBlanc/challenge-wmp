import styles from './app-header.module.css';

export const AppHeader = () => (
  <header className={styles.header}>
    <div className={styles.bar}>
      <h1 className={styles.brand}>Store</h1>
      <p className={styles.mode}>
        <span className={styles.lamp} aria-hidden="true" />
        Test mode
      </p>
    </div>
  </header>
);
