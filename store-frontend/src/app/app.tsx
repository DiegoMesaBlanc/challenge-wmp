import { ProductList } from '../features/catalog';
import { CheckoutModal } from '../features/checkout';
import { AppHeader } from './app-header/app-header';
import styles from './app.module.css';
import { useSelectedProduct } from './selected-product/use-selected-product';

export const App = () => {
  const { product, close } = useSelectedProduct();

  return (
    <>
      <AppHeader />
      <main className={styles.shell}>
        <ProductList />
        {product ? <CheckoutModal product={product} onClose={close} /> : null}
      </main>
    </>
  );
};
