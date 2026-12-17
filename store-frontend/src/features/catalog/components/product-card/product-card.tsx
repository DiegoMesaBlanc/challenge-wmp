import { formatPrice } from '../../../../shared/format/format-price/format-price';
import styles from './product-card.module.css';
import type { ProductCardProps } from './product-card.types';

export const ProductCard = ({ product, onPay }: ProductCardProps) => {
  const soldOut = product.stock <= 0;

  return (
    <article className={styles.card}>
      <img className={styles.image} src={product.imageUrl} alt={product.name} />
      <div className={styles.body}>
        <h2 className={styles.name}>{product.name}</h2>
        <p className={styles.description}>{product.description}</p>
        <p className={styles.price}>
          {formatPrice(product.priceInCents, product.currency)}
        </p>
        <p className={soldOut ? styles.soldOut : styles.stock}>
          {soldOut ? 'Out of stock' : `${product.stock} in stock`}
        </p>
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
