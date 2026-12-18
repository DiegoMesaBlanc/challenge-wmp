import { ProductList } from '../features/catalog';
import { CheckoutModal } from '../features/checkout';
import styles from './app.module.css';
import { useSelectedProduct } from './selected-product/use-selected-product';

export const App = () => {
  const { product, close } = useSelectedProduct();

  return (
    <main className={styles.shell}>
      <h1 className={styles.title}>Store</h1>
      <ProductList />
      {product ? <CheckoutModal product={product} onClose={close} /> : null}
    </main>
  );
};
