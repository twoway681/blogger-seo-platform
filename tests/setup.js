'use strict';
// Loaded before every test file by `npm test` (node --require, which the test runner passes on
// to each file's process). Two things it guarantees:
//
// 1. config.js can tell it is a test run even where no runner marker reaches it (BLOGSMITH_TEST).
// 2. A storage or provider setting exported in the shell does not reach the suite. A box with
//    the deployment's environment loaded reproduces, from the shell, exactly the failures a
//    `.env` used to cause: every storage test talking to a real store, and 51 red for a reason
//    that has nothing to do with the change under test.
//
// The suite sets every one of these itself, per file, and so does every test that wants a
// store. Anything it does not set is meant to be the default.
const OWNED = [
  'BLOB_READ_WRITE_TOKEN', 'BLOB_ACCESS', 'BLOB_STORE_ID', 'VERCEL_OIDC_TOKEN',
  'DRAFTS_BLOB_READ_WRITE_TOKEN', 'DRAFTS_BLOB_STORE_ID', 'DRAFTS_BLOB_ACCESS',
  'LEDGER_BLOB_READ_WRITE_TOKEN', 'LEDGER_BLOB_ACCESS',
  'MEASURE_BLOB_READ_WRITE_TOKEN', 'MEASURE_BLOB_ACCESS',
  'DRAFTS_STORAGE', 'IMAGE_STORAGE', 'PROVIDER', 'PUBLISH_MODE',
];

const cleared = OWNED.filter((key) => process.env[key] !== undefined);
for (const key of cleared) delete process.env[key];
process.env.BLOGSMITH_TEST = '1';
if (cleared.length) {
  console.log(`[test] the suite owns its environment; ignoring ${cleared.join(', ')}`);
}
