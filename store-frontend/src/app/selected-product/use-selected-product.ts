import { useCallback, useEffect } from 'react';

import { LOAD_STATUS } from '../../shared/constants/load-status/load-status';
import {
  fetchProducts,
  productSelectionCleared,
  selectProductsStatus,
  selectSelectedProduct,
  selectSelectedProductId,
} from '../../features/catalog';
import {
  checkoutReset,
  selectCheckoutErrorCode,
  selectCheckoutTransactionId,
} from '../../features/checkout';
import { useAppDispatch, useAppSelector } from '../store/store-hooks';

// The product being bought, and how to leave the purchase. Closing it forgets
// the product and the payment; the list is fetched again only when a payment
// was made or failed, because that is when the stock may have changed.
export const useSelectedProduct = () => {
  const dispatch = useAppDispatch();
  const product = useAppSelector(selectSelectedProduct);
  const productId = useAppSelector(selectSelectedProductId);
  const productsStatus = useAppSelector(selectProductsStatus);
  const transactionId = useAppSelector(selectCheckoutTransactionId);
  const errorCode = useAppSelector(selectCheckoutErrorCode);

  const close = useCallback(() => {
    dispatch(productSelectionCleared());
    dispatch(checkoutReset());
    if (transactionId || errorCode) void dispatch(fetchProducts());
  }, [dispatch, errorCode, transactionId]);

  // A product saved from an earlier visit may not exist any more.
  useEffect(() => {
    if (productId && !product && productsStatus === LOAD_STATUS.SUCCEEDED) {
      dispatch(productSelectionCleared());
      dispatch(checkoutReset());
    }
  }, [dispatch, product, productId, productsStatus]);

  return { product, close };
};
