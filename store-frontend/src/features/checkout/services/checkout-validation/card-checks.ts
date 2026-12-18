const EXPIRY = /^(\d{2})\/(\d{2})$/;

// Catches a mistyped number before the gateway has to say so.
export const passesLuhn = (digits: string): boolean => {
  let sum = 0;
  for (let index = 0; index < digits.length; index += 1) {
    let digit = Number(digits[digits.length - 1 - index]);
    if (index % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
};

// True when the card ended before this month. A text that is not a real MM/YY
// is not "expired": the format check reports it.
export const isExpired = (expiry: string, now: Date): boolean => {
  const match = EXPIRY.exec(expiry);
  if (!match) return false;
  const month = Number(match[1]);
  if (month < 1 || month > 12) return false;
  const year = 2000 + Number(match[2]);
  // The card works until the end of its last month.
  return (
    year < now.getFullYear() ||
    (year === now.getFullYear() && month < now.getMonth() + 1)
  );
};
