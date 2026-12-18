import { formatPrice } from '../../../../shared/format/format-price/format-price';
import styles from './payment-result.module.css';
import type { PaymentResultProps } from './payment-result.types';

export const PaymentResult = ({
  transaction,
  copy,
  productName,
  onBack,
  onRetry,
}: PaymentResultProps) => (
  <div className={styles.result}>
    <h3 className={`${styles.title} ${styles[copy.tone]}`}>{copy.title}</h3>
    <p className={styles.message}>{copy.message}</p>
    <dl className={styles.details}>
      <div className={styles.row}>
        <dt>Product</dt>
        <dd>{productName}</dd>
      </div>
      <div className={styles.row}>
        <dt>Total</dt>
        <dd>
          {formatPrice(
            transaction.amounts.totalInCents,
            transaction.amounts.currency,
          )}
        </dd>
      </div>
      <div className={styles.row}>
        <dt>Order number</dt>
        <dd>{transaction.id}</dd>
      </div>
    </dl>
    <div className={styles.actions}>
      <button type="button" className={styles.primary} onClick={onBack}>
        Back to products
      </button>
      {copy.canRetry ? (
        <button type="button" className={styles.secondary} onClick={onRetry}>
          Try another card
        </button>
      ) : null}
    </div>
  </div>
);
