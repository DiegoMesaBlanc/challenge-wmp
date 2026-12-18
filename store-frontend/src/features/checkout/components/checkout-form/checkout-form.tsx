import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';

import { CARD_BRAND } from '../../constants/card-brand/card-brand';
import { detectCardBrand } from '../../services/card-brand/detect-card-brand';
import { validateCheckoutForm } from '../../services/checkout-validation/validate-checkout-form';
import {
  formatCardNumber,
  formatExpiry,
} from '../../services/checkout-form/format-card-input';
import { trimFormValues } from '../../services/checkout-form/to-payment-request';
import type { CardBrand } from '../../types/card-brand.types';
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

const INSTALLMENT_OPTIONS = [1, 3, 6, 12, 24, 36];

const BRAND_LOGO: Record<CardBrand, { src: string; name: string }> = {
  [CARD_BRAND.VISA]: { src: '/images/cards/visa.svg', name: 'Visa' },
  [CARD_BRAND.MASTERCARD]: {
    src: '/images/cards/mastercard.svg',
    name: 'Mastercard',
  },
};

const EMPTY_FORM: CheckoutFormValues = {
  cardNumber: '',
  expiry: '',
  cvc: '',
  cardHolder: '',
  installments: 1,
  fullName: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  region: '',
};

export const CheckoutForm = ({
  disabled,
  submitLabel,
  onSubmit,
}: CheckoutFormProps) => {
  const [values, setValues] = useState<CheckoutFormValues>(EMPTY_FORM);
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
              src={BRAND_LOGO[brand].src}
              alt={BRAND_LOGO[brand].name}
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

      <button className={styles.submit} type="submit" disabled={disabled}>
        {submitLabel}
      </button>
    </form>
  );
};
