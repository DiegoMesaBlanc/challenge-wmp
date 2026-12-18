import { formatPrice } from '../../../../shared/format/format-price/format-price';
import { STOCK_LEVEL } from '../../constants/stock-level/stock-level';
import { stockLevel } from '../../services/stock-level/stock-level';
import styles from './product-card.module.css';
import type { ProductCardProps } from './product-card.types';

export const ProductCard = ({ product, onPay }: ProductCardProps) => {
  const level = stockLevel(product.stock);
  const soldOut = level === STOCK_LEVEL.OUT;

  return (
    <article className={styles.card}>
      <div className={styles.stage}>
        <img
          className={styles.image}
          src={product.imageUrl}
          alt={product.name}
        />
      </div>
      <div className={styles.body}>
        <div className={styles.text}>
          <h2 className={styles.name}>{product.name}</h2>
          <p className={styles.description}>{product.description}</p>
        </div>
        <div className={styles.facts}>
          <p className={styles.price}>
            {formatPrice(product.priceInCents, product.currency)}
          </p>
          <p className={styles.stock}>
            <span
              className={`${styles.lamp} ${styles[level]}`}
              aria-hidden="true"
            />
            {soldOut ? 'Out of stock' : `${product.stock} in stock`}
          </p>
        </div>
        <button
          className={styles.pay}
          type="button"
          disabled={soldOut}
          onClick={() => onPay(product.id)}
        >
          Pay with credit card
        </button>
      </div>
    </article>
  );
};
