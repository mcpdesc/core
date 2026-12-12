import {
  supportedProtocolVersions,
  validateDocumentWithResults
} from './semantic.js';

export const specification = '0.9.1-draft.1';
export const snapshotTag = 'v0.9.1-draft.1';
export const schemaSha256 = 'a64e7a5cab13ed695a93bc397b0ace07c6455979b876f4970be8695ac9ef8194';
export { supportedProtocolVersions };

export function validate(document) {
  return validateDocumentWithResults(document);
}
