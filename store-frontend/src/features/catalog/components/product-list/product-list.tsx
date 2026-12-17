import { LOAD_STATUS } from '../../../../shared/constants/load-status/load-status';
import { useProducts } from '../../hooks/use-products/use-products';
import { ProductCard } from '../product-card/product-card';
import styles from './product-list.module.css';

export const ProductList = () => {
  const { products, status, errorCode, load, select } = useProducts();

  if (status === LOAD_STATUS.FAILED) {
    return (
      <section className={styles.message} role="alert">
        <p>We could not load the products.</p>
        <p className={styles.code}>{errorCode}</p>
        <button className={styles.retry} type="button" onClick={load}>
          Try again
        </button>
      </section>
    );
  }

  if (status !== LOAD_STATUS.SUCCEEDED) {
    return <p className={styles.message}>Loading products…</p>;
  }

  if (products.length === 0) {
    return <p className={styles.message}>There are no products yet.</p>;
  }

  return (
    <ul className={styles.grid}>
      {products.map((product) => (
        <li key={product.id} className={styles.item}>
          <ProductCard product={product} onPay={select} />
        </li>
      ))}
    </ul>
  );
};
