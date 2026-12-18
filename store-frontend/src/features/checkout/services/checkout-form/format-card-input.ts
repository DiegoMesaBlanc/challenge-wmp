const MAX_CARD_DIGITS = 19;
const MAX_EXPIRY_DIGITS = 4;

const digitsOf = (typed: string, max: number) =>
  typed.replace(/\D/g, '').slice(0, max);

// Groups of four, as printed on the card: 4242 4242 4242 4242.
export const formatCardNumber = (typed: string): string =>
  digitsOf(typed, MAX_CARD_DIGITS).replace(/(\d{4})(?=\d)/g, '$1 ');

// Month and year with the slash put in while the customer types: 08/30.
export const formatExpiry = (typed: string): string => {
  const digits = digitsOf(typed, MAX_EXPIRY_DIGITS);
  return digits.length > 2
    ? `${digits.slice(0, 2)}/${digits.slice(2)}`
    : digits;
};
