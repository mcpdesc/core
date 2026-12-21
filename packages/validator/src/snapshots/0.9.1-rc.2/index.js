import {
  supportedProtocolVersions,
  validateDocumentWithResults
} from './semantic.js';

export const specification = '0.9.1-rc.2';
export const snapshotTag = 'v0.9.1-rc.2';
export const schemaSha256 = 'ad622318e49b3b01969f7a5ee4464a8de446b354fe38448be0dbff635f1c19d3';
export { supportedProtocolVersions };

export function validate(document) {
  return validateDocumentWithResults(document);
}
