import { ProductList } from '../features/catalog';
import styles from './app.module.css';

export const App = () => (
  <main className={styles.shell}>
    <h1 className={styles.title}>Store</h1>
    <ProductList />
  </main>
);
