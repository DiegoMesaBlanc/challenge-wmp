import { productSelected } from '../../features/catalog';
import { CHECKOUT_SETTINGS, restoreCheckout } from '../../features/checkout';
import { loadSnapshot, persistOnChange } from '../persistence/persistence';
import type { KeyValueStorage } from '../persistence/persistence.types';
import type { AppStore } from '../store/store.types';
import {
  isCheckoutProgress,
  selectCheckoutProgress,
} from './checkout-progress';

// Keeps the progress of the purchase in the browser from now on, and picks up
// the one a refresh interrupted. The promise ends when that purchase has been
// asked about again; with nothing saved it ends at once.
export const startCheckoutProgress = async (
  store: AppStore,
  storage: KeyValueStorage,
): Promise<void> => {
  const saved = loadSnapshot(
    storage,
    CHECKOUT_SETTINGS.STORAGE_KEY,
    isCheckoutProgress,
  );
  persistOnChange(store, {
    storage,
    key: CHECKOUT_SETTINGS.STORAGE_KEY,
    select: selectCheckoutProgress,
  });

  if (saved?.productId !== undefined) {
    store.dispatch(productSelected(saved.productId));
  }
  if (saved?.transactionId !== undefined) {
    await store.dispatch(restoreCheckout(saved.transactionId));
  }
};
