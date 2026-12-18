import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { Provider } from 'react-redux';

import { createStore } from '../src/app/store/store';
import type { StoreServices } from '../src/app/store/store.types';
import type { CatalogApi } from '../src/features/catalog';

const unexpected = (name: string) => () => {
  throw new Error(`${name} was not expected to be called in this test`);
};

// A screen that does not pay never touches these.
const checkoutServices: Omit<StoreServices, 'catalogApi'> = {
  checkoutApi: {
    getConfig: unexpected('checkoutApi.getConfig'),
    createTransaction: unexpected('checkoutApi.createTransaction'),
    pay: unexpected('checkoutApi.pay'),
    getTransaction: unexpected('checkoutApi.getTransaction'),
  },
  createGatewayApi: unexpected('createGatewayApi'),
  newId: unexpected('newId'),
  wait: unexpected('wait'),
};

// Draws a component inside a real store whose catalog client is the one given.
export const renderWithStore = (
  ui: ReactElement,
  catalogApi: CatalogApi,
  checkout: Partial<Omit<StoreServices, 'catalogApi'>> = {},
) => {
  const store = createStore({ ...checkoutServices, ...checkout, catalogApi });
  return { store, ...render(<Provider store={store}>{ui}</Provider>) };
};
