import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { Provider } from 'react-redux';

import { createStore } from '../src/app/store/store';
import type { CatalogApi } from '../src/features/catalog';

// Draws a component inside a real store whose catalog client is the one given.
export const renderWithStore = (ui: ReactElement, catalogApi: CatalogApi) => {
  const store = createStore({ catalogApi });
  return { store, ...render(<Provider store={store}>{ui}</Provider>) };
};
