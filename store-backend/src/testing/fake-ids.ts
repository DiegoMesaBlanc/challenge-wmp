import type { IdGenerator } from '../domain/ports/id-generator.js';

export const createFakeIds = (): IdGenerator => {
  let counter = 0;
  return {
    generate: (): string => {
      counter += 1;
      return `id-${counter}`;
    },
  };
};
