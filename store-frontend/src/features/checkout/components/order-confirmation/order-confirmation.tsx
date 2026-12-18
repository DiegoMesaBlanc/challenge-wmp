import type { FormEvent } from 'react';

import { CARD_BRAND_LOGO } from '../../constants/card-brand-logo/card-brand-logo';
import { detectCardBrand } from '../../services/card-brand/detect-card-brand';
import styles from './order-confirmation.module.css';
import type { OrderConfirmationProps } from './order-confirmation.types';

// The last step before paying: what was typed, read back once more. The
// security code is never shown, and only the last four digits of the card.
export const OrderConfirmation = ({
  values,
  payLabel,
  disabled,
  onEdit,
  onPay,
}: OrderConfirmationProps) => {
  const brand = detectCardBrand(values.cardNumber);
  const lastFour = values.cardNumber.replace(/\D/g, '').slice(-4);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onPay();
  };

  return (
    <form className={styles.confirmation} onSubmit={handleSubmit}>
      <h3 className={styles.title}>Review your order</h3>
      <dl className={styles.details}>
        <div className={styles.row}>
          <dt>Card</dt>
          <dd className={styles.card}>
            {brand ? (
              <img
                src={CARD_BRAND_LOGO[brand].src}
                alt=""
                width={36}
                height={24}
              />
            ) : null}
            <span>
              {brand ? CARD_BRAND_LOGO[brand].name : 'Card'} ending in{' '}
              {lastFour}
            </span>
          </dd>
        </div>
        <div className={styles.row}>
          <dt>Installments</dt>
          <dd>{values.installments}</dd>
        </div>
        <div className={styles.row}>
          <dt>Contact</dt>
          <dd>
            {values.fullName}
            <br />
            {values.email}
            <br />
            {values.phone}
          </dd>
        </div>
        <div className={styles.row}>
          <dt>Deliver to</dt>
          <dd>
            {values.address}
            <br />
            {values.city}, {values.region}
          </dd>
        </div>
      </dl>
      <div className={styles.footer}>
        <button
          className={styles.edit}
          type="button"
          disabled={disabled}
          onClick={onEdit}
        >
          Edit details
        </button>
        <button className={styles.pay} type="submit" disabled={disabled}>
          {payLabel}
        </button>
      </div>
    </form>
  );
};
