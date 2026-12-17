const HIDDEN = '***';

// Keeps the first and last characters asked for; a short value is hidden whole.
const maskEnds = (value: string, start: number, end: number): string =>
  value.length <= start + end
    ? HIDDEN
    : `${value.slice(0, start)}${HIDDEN}${end ? value.slice(-end) : ''}`;

export const maskName = (fullName: string): string =>
  fullName
    .split(' ')
    .filter(Boolean)
    .map((word) => maskEnds(word, 1, 0))
    .join(' ');

export const maskEmail = (email: string): string => {
  const at = email.lastIndexOf('@');
  return at < 1
    ? HIDDEN
    : `${maskEnds(email.slice(0, at), 1, 0)}${email.slice(at)}`;
};

export const maskPhone = (phone: string): string => maskEnds(phone, 0, 4);

export const maskAddress = (address: string): string => maskEnds(address, 3, 0);
