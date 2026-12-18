import { useState } from 'react';

import { describeError } from '../../../../shared/api/describe-error/describe-error';
import { LOAD_STATUS } from '../../../../shared/constants/load-status/load-status';
import { formatPrice } from '../../../../shared/format/format-price/format-price';
import { CHECKOUT_ERROR } from '../../constants/checkout-error/checkout-error';
import { PAYMENT_RESULT_COPY } from '../../constants/payment-result/payment-result';
import { UNCERTAIN_OUTCOME_CODES } from '../../constants/uncertain-outcome/uncertain-outcome';
import { TRANSACTION_STATUS } from '../../constants/transaction-status/transaction-status';
import { useCheckout } from '../../hooks/use-checkout/use-checkout';
import { orderTotal } from '../../services/checkout-form/order-total';
import { toPaymentRequest } from '../../services/checkout-form/to-payment-request';
import type { CheckoutFormValues } from '../../types/checkout-form.types';
import { CheckoutForm } from '../checkout-form/checkout-form';
import { CloseIcon } from '../close-icon/close-icon';
import { OrderConfirmation } from '../order-confirmation/order-confirmation';
import { OrderSummary } from '../order-summary/order-summary';
import { PaymentResult } from '../payment-result/payment-result';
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
    transactionId,
    loadConfig,
    pay,
    checkAgain,
    startOver,
  } = useCheckout();

  const [leaving, setLeaving] = useState(false);
  // What the form accepted, kept in memory only so the customer can review it
  // and come back to edit it. It is dropped when a purchase starts over.
  const [values, setValues] = useState<CheckoutFormValues>();
  const [reviewing, setReviewing] = useState(false);

  const running = status === LOAD_STATUS.LOADING;
  const stillProcessing = errorCode === CHECKOUT_ERROR.STILL_PROCESSING;
  // Once the payment has its final answer the result replaces the form. A
  // transaction that was created but not paid (PENDING) has no answer yet and
  // can still be paid.
  const copy = transaction
    ? PAYMENT_RESULT_COPY[transaction.status]
    : undefined;
  const locked = running || stillProcessing;
  // After a refresh the id comes back first and the transaction with the first
  // answer: until then the form must not flash in front of a finished purchase.
  const restoring =
    running && transactionId !== undefined && transaction === undefined;

  const description = describeError(errorCode);
  // A payment the bank has not answered yet may still be charged, and closing
  // forgets its order number, so the customer is told before leaving. The same
  // goes for a pay call whose answer was lost when the transaction could not be
  // asked for either: nobody knows whether the card was charged.
  const waitingForBank =
    transaction?.status === TRANSACTION_STATUS.PROCESSING && !running;
  const answerLost =
    !running &&
    errorCode !== undefined &&
    UNCERTAIN_OUTCOME_CODES.has(errorCode) &&
    (transaction === undefined ||
      transaction.status === TRANSACTION_STATUS.PENDING);
  const unansweredOrder = waitingForBank
    ? transaction?.id
    : answerLost
      ? transactionId
      : undefined;
  const handleClose = () => {
    if (unansweredOrder && !leaving) {
      setLeaving(true);
      return;
    }
    onClose();
  };

  const startAgain = () => {
    setValues(undefined);
    setReviewing(false);
    startOver();
  };

  const payLabel = (total: number) => {
    if (running) return 'Processing payment…';
    if (errorCode && !stillProcessing) return 'Try again';
    return `Pay ${formatPrice(total, product.currency)}`;
  };

  const body = () => {
    if (transaction && copy) {
      return (
        <PaymentResult
          transaction={transaction}
          copy={copy}
          productName={product.name}
          onBack={onClose}
          onRetry={startAgain}
        />
      );
    }

    if (restoring) return <p className={styles.message}>Loading…</p>;

    if (configStatus === LOAD_STATUS.FAILED) {
      return (
        <div className={`${styles.banner} ${styles.failed}`} role="alert">
          <p>We could not load the fees.</p>
          <p className={styles.detail}>
            {describeError(configErrorCode).message}
          </p>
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
        {leaving && unansweredOrder ? (
          <div className={`${styles.banner} ${styles.waiting}`} role="alert">
            <p>
              If you leave now, you will not see the result of this payment
              here.
            </p>
            <p className={styles.detail}>Order number: {unansweredOrder}</p>
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.action}
                onClick={() => setLeaving(false)}
              >
                Stay
              </button>
              <button type="button" className={styles.action} onClick={onClose}>
                Leave anyway
              </button>
            </div>
          </div>
        ) : errorCode ? (
          <div
            className={`${styles.banner} ${stillProcessing ? styles.waiting : styles.failed}`}
            role="alert"
          >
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
                <p className={styles.detail}>{description.message}</p>
                {description.retryable ? null : (
                  <button
                    type="button"
                    className={styles.action}
                    onClick={onClose}
                  >
                    Back to products
                  </button>
                )}
              </>
            )}
          </div>
        ) : null}
        {description.retryable || !errorCode ? (
          reviewing && values ? (
            <OrderConfirmation
              values={values}
              payLabel={payLabel(orderTotal(product, config.fees))}
              disabled={locked}
              onEdit={() => setReviewing(false)}
              onPay={() => pay(toPaymentRequest(values, product.id))}
            />
          ) : (
            <CheckoutForm
              disabled={locked}
              submitLabel="Review order"
              initialValues={values}
              onSubmit={(accepted) => {
                setValues(accepted);
                setReviewing(true);
              }}
            />
          )
        ) : null}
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
            aria-label="Close"
            onClick={handleClose}
          >
            <CloseIcon />
          </button>
        </header>
        <div className={styles.content}>{body()}</div>
      </section>
    </div>
  );
};
