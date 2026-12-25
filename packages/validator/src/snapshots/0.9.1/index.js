import {
  supportedProtocolVersions,
  validateDocumentWithResults
} from './semantic.js';

export const specification = '0.9.1';
export const snapshotTag = 'v0.9.1';
export const schemaSha256 = '2cc96aa41575f907d9b881b5e7a913b6a4804082ac798a5689f3b3ba0fedd272';
export { supportedProtocolVersions };

export function validate(document) {
  return validateDocumentWithResults(document);
}
