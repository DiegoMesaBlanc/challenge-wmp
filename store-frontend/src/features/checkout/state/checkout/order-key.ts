import type { OrderDraft } from '../../types/order.types';

// Tells two orders apart, so an unpaid one is only reused for the same order.
export const orderKeyOf = ({ productId, customer, delivery }: OrderDraft) =>
  JSON.stringify([
    productId,
    customer.fullName,
    customer.email,
    customer.phone,
    delivery.address,
    delivery.city,
    delivery.region,
  ]);
