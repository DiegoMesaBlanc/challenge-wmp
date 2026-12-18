import { LOAD_STATUS } from '../../../../shared/constants/load-status/load-status';
import { formatPrice } from '../../../../shared/format/format-price/format-price';
import { CHECKOUT_ERROR } from '../../constants/checkout-error/checkout-error';
import { TRANSACTION_STATUS } from '../../constants/transaction-status/transaction-status';
import { useCheckout } from '../../hooks/use-checkout/use-checkout';
import { orderTotal } from '../../services/checkout-form/order-total';
import { toPaymentRequest } from '../../services/checkout-form/to-payment-request';
import { CheckoutForm } from '../checkout-form/checkout-form';
import { OrderSummary } from '../order-summary/order-summary';
import styles from './checkout-modal.module.css';
import type { CheckoutModalProps } from './checkout-modal.types';

export const CheckoutModal = ({ product, onClose }: CheckoutModalProps) => {
  const {
    config,
    configStatus,
    configErrorCode,
    status,
    errorCode,
    transaction,
    loadConfig,
    pay,
    checkAgain,
  } = useCheckout();

  const running = status === LOAD_STATUS.LOADING;
  const stillProcessing = errorCode === CHECKOUT_ERROR.STILL_PROCESSING;
  // A transaction that is neither waiting for its payment nor in the bank's
  // hands has its final answer: the form cannot be sent again. A created but
  // unpaid one (PENDING) can still be paid.
  const settled =
    transaction !== undefined &&
    transaction.status !== TRANSACTION_STATUS.PENDING &&
    transaction.status !== TRANSACTION_STATUS.PROCESSING;
  const locked = running || settled || stillProcessing;

  const submitLabel = (total: number) => {
    if (running) return 'Processing payment…';
    if (errorCode && !stillProcessing) return 'Try again';
    return `Pay ${formatPrice(total, product.currency)}`;
  };

  const body = () => {
    if (configStatus === LOAD_STATUS.FAILED) {
      return (
        <div className={styles.banner} role="alert">
          <p>We could not load the fees.</p>
          <p className={styles.code}>{configErrorCode}</p>
          <button type="button" className={styles.action} onClick={loadConfig}>
            Try again
          </button>
        </div>
      );
    }

    if (!config) return <p className={styles.message}>Loading…</p>;

    return (
      <>
        <OrderSummary product={product} fees={config.fees} />
        {errorCode ? (
          <div className={styles.banner} role="alert">
            {stillProcessing ? (
              <>
                <p>Your payment is still being processed.</p>
                <button
                  type="button"
                  className={styles.action}
                  disabled={running}
                  onClick={() => transaction && checkAgain(transaction.id)}
                >
                  Check again
                </button>
              </>
            ) : (
              <>
                <p>We could not complete the payment.</p>
                <p className={styles.code}>{errorCode}</p>
              </>
            )}
          </div>
        ) : null}
        <CheckoutForm
          disabled={locked}
          submitLabel={submitLabel(orderTotal(product, config.fees))}
          onSubmit={(values) => pay(toPaymentRequest(values, product.id))}
        />
      </>
    );
  };

  return (
    <div className={styles.backdrop}>
      <section className={styles.dialog} role="dialog" aria-label="Checkout">
        <header className={styles.header}>
          <h2 className={styles.title}>Pay with credit card</h2>
          <button
            type="button"
            className={styles.close}
            disabled={running}
            onClick={onClose}
          >
            Close
          </button>
        </header>
        {body()}
      </section>
    </div>
  );
};
