import base from './jest.config.js';

// Needs DynamoDB Local at DYNAMODB_ENDPOINT.
export default {
  ...base,
  roots: ['<rootDir>/test/integration'],
  testRegex: '.*(\\.|-)spec\\.ts$',
};
