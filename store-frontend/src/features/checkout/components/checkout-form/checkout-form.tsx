import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';

import { CARD_BRAND_LOGO } from '../../constants/card-brand-logo/card-brand-logo';
import {
  EMPTY_CHECKOUT_FORM,
  INSTALLMENT_OPTIONS,
} from '../../constants/checkout-form/checkout-form';
import { detectCardBrand } from '../../services/card-brand/detect-card-brand';
import { validateCheckoutForm } from '../../services/checkout-validation/validate-checkout-form';
import {
  formatCardNumber,
  formatExpiry,
} from '../../services/checkout-form/format-card-input';
import { trimFormValues } from '../../services/checkout-form/to-payment-request';
import type {
  CheckoutFormErrors,
  CheckoutFormValues,
} from '../../types/checkout-form.types';
import styles from './checkout-form.module.css';
import type {
  CheckoutFormProps,
  TextField,
  TextFieldOptions,
} from './checkout-form.types';

export const CheckoutForm = ({
  disabled,
  submitLabel,
  initialValues = EMPTY_CHECKOUT_FORM,
  onSubmit,
}: CheckoutFormProps) => {
  const [values, setValues] = useState<CheckoutFormValues>(initialValues);
  const [errors, setErrors] = useState<CheckoutFormErrors>({});
  const brand = detectCardBrand(values.cardNumber);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = trimFormValues(values);
    const found = validateCheckoutForm(clean, new Date());
    setErrors(found);
    if (Object.keys(found).length === 0) onSubmit(clean);
  };

  // One text box with its label and, under it, what is wrong with it.
  const field = (
    name: TextField,
    label: string,
    { type = 'text', clean, ...attributes }: TextFieldOptions = {},
  ) => (
    <div className={styles.field}>
      <label htmlFor={`checkout-${name}`}>{label}</label>
      <input
        id={`checkout-${name}`}
        name={name}
        type={type}
        value={values[name]}
        className={errors[name] ? styles.invalid : undefined}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          const typed = event.target.value;
          setValues((current) => ({
            ...current,
            [name]: clean ? clean(typed) : typed,
          }));
        }}
        {...attributes}
      />
      {errors[name] ? <p className={styles.error}>{errors[name]}</p> : null}
    </div>
  );

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <fieldset className={styles.group} disabled={disabled}>
        <legend>Card</legend>
        <div className={styles.cardNumber}>
          {field('cardNumber', 'Card number', {
            inputMode: 'numeric',
            autoComplete: 'cc-number',
            clean: formatCardNumber,
          })}
          {brand ? (
            <img
              className={styles.brand}
              src={CARD_BRAND_LOGO[brand].src}
              alt={CARD_BRAND_LOGO[brand].name}
              width={48}
              height={32}
            />
          ) : null}
        </div>
        <div className={styles.pair}>
          {field('expiry', 'Expiry (MM/YY)', {
            inputMode: 'numeric',
            autoComplete: 'cc-exp',
            clean: formatExpiry,
          })}
          {field('cvc', 'Security code', {
            inputMode: 'numeric',
            autoComplete: 'cc-csc',
            maxLength: 4,
            clean: (typed) => typed.replace(/\D/g, ''),
          })}
        </div>
        {field('cardHolder', 'Name on the card', { autoComplete: 'cc-name' })}
        <div className={styles.field}>
          <label htmlFor="checkout-installments">Installments</label>
          <select
            id="checkout-installments"
            name="installments"
            value={values.installments}
            onChange={(event) => {
              const picked = Number(event.target.value);
              setValues((current) => ({ ...current, installments: picked }));
            }}
          >
            {INSTALLMENT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          {errors.installments ? (
            <p className={styles.error}>{errors.installments}</p>
          ) : null}
        </div>
      </fieldset>

      <fieldset className={styles.group} disabled={disabled}>
        <legend>Contact</legend>
        {field('fullName', 'Full name', { autoComplete: 'name' })}
        {field('email', 'Email', {
          type: 'email',
          inputMode: 'email',
          autoComplete: 'email',
        })}
        {field('phone', 'Phone', {
          type: 'tel',
          inputMode: 'tel',
          autoComplete: 'tel',
        })}
      </fieldset>

      <fieldset className={styles.group} disabled={disabled}>
        <legend>Delivery</legend>
        {field('address', 'Address', { autoComplete: 'street-address' })}
        <div className={styles.pair}>
          {field('city', 'City', { autoComplete: 'address-level2' })}
          {field('region', 'Region', { autoComplete: 'address-level1' })}
        </div>
      </fieldset>

      <div className={styles.footer}>
        <button className={styles.submit} type="submit" disabled={disabled}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
};
