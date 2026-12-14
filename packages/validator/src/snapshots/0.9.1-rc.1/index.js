import {
  supportedProtocolVersions,
  validateDocumentWithResults
} from './semantic.js';

export const specification = '0.9.1-rc.1';
export const snapshotTag = 'v0.9.1-rc.1';
export const schemaSha256 = 'c468052961c3385aa17b7013066b86422ca0452288c5fa1e984b0cecfb6fa981';
export { supportedProtocolVersions };

export function validate(document) {
  return validateDocumentWithResults(document);
}
