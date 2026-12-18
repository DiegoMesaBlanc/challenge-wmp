import { formatPrice } from '../../../../shared/format/format-price/format-price';
import { orderTotal } from '../../services/checkout-form/order-total';
import styles from './order-summary.module.css';
import type { OrderSummaryProps } from './order-summary.types';

export const OrderSummary = ({ product, fees }: OrderSummaryProps) => {
  const { currency } = product;
  const total = orderTotal(product, fees);

  return (
    <dl className={styles.summary}>
      <div className={styles.row}>
        <dt>{product.name}</dt>
        <dd>{formatPrice(product.priceInCents, currency)}</dd>
      </div>
      <div className={styles.row}>
        <dt>Base fee</dt>
        <dd>{formatPrice(fees.baseFeeInCents, currency)}</dd>
      </div>
      <div className={styles.row}>
        <dt>Delivery fee</dt>
        <dd>{formatPrice(fees.deliveryFeeInCents, currency)}</dd>
      </div>
      <div className={`${styles.row} ${styles.total}`}>
        <dt>Total</dt>
        <dd>{formatPrice(total, currency)}</dd>
      </div>
    </dl>
  );
};
