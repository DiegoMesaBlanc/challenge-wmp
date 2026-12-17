import { useCallback, useEffect } from 'react';

import {
  useAppDispatch,
  useAppSelector,
} from '../../../../app/store/store-hooks';
import { LOAD_STATUS } from '../../../../shared/constants/load-status/load-status';
import {
  fetchProducts,
  productSelected,
} from '../../state/products/products.actions';
import {
  selectProducts,
  selectProductsErrorCode,
  selectProductsStatus,
} from '../../state/products/products.selectors';

// Loads the products once, when the screen first shows, and hands the screen
// what it needs to draw them, to try again and to pick one.
export const useProducts = () => {
  const dispatch = useAppDispatch();
  const products = useAppSelector(selectProducts);
  const status = useAppSelector(selectProductsStatus);
  const errorCode = useAppSelector(selectProductsErrorCode);

  const load = useCallback(() => {
    void dispatch(fetchProducts());
  }, [dispatch]);

  const select = useCallback(
    (productId: string) => {
      dispatch(productSelected(productId));
    },
    [dispatch],
  );

  useEffect(() => {
    if (status === LOAD_STATUS.IDLE) load();
  }, [status, load]);

  return { products, status, errorCode, load, select };
};
