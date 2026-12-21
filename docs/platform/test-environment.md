# The test suite and a working .env

`npm test` is green with a `.env` beside the checkout and green without one. The suite owns
its environment: every test file sets its own `DATA_DIR`, `PROVIDER` and storage mode, and
nothing from a developer's or the deployment's `.env` reaches it.

## What used to happen

Until 21 December, `server/config.js` called `dotenv` unconditionally. Dotenv does not
overwrite a variable that is already set, so anything in `.env` that a test file did not set
itself won - and the variables that mattered were the storage ones:

- `BLOB_READ_WRITE_TOKEN`, `DRAFTS_BLOB_READ_WRITE_TOKEN`, `DRAFTS_BLOB_STORE_ID`,
  `DRAFTS_BLOB_ACCESS`: with these present, `config.objectStore` resolves to `blob`, so every
  test that expects the local object store got the Blob driver instead and failed with
  "Access denied, please provide a valid token" or "This store does not exist".
- `IMAGE_STORAGE`, `MEASURE`, `PUBLISH_MODE`, `PROVIDER`: the same mechanism, different tests.

For most of December that was 20 to 34 failures on a checkout that had a real `.env`. On
20 December Vercel suspended the Blob account for exceeding its allowance, and the same
`.env` then produced 51 failures, every one of them reading like a storage outage rather than
a test problem. One more failure - a ledger test whose assertion predated the attempt-first
publish row - made 52, and 52 red tests every day is how a real regression gets ignored.

## What the suite does now

- `server/config.js` loads `.env` for the app and never for a test run. It recognises one
  from `NODE_TEST_CONTEXT` (which `node --test` sets in every test file's process), from
  `BLOGSMITH_TEST`, or from the process having been started on a `tests/*.test.js` file.
- `tests/setup.js` runs before each test file (`npm test` passes it with `--require`) and
  deletes any storage or provider setting inherited from the shell, so a box with the
  deployment's environment exported cannot reproduce the same failures from the other side.
  It prints one line naming what it ignored, so the cause is visible when it happens.
- `tests/env-isolation.test.js` pins both halves: a test run ignores `.env`, and the app
  still reads it.

A test that wants a Blob store still gets one: it sets the token itself, as
`tests/blobstorage.test.js` and the mirroring test in `tests/ledger.test.js` do.

## How to run it

```
npm test
```

With or without `.env`. There is no longer any need to move it aside. The old recipe
(`mv .env .env.local.bak && npm test; mv .env.local.bak .env`) still works and is no longer
needed.

## The other, more common cause

A checkout with no `node_modules` fails everything with `MODULE_NOT_FOUND` for express,
sharp, dotenv or `@vercel/blob` - 17 or so failures that look like broken tests and are a
missing `npm install`. `npm test` runs a pretest guard that stops with one sentence telling
you to install first, so that case no longer presents as red tests.

## Why this is written down

The games desk reported pre-existing failures on a clean tree that nobody had explained, and
an unexplained red suite is how a real regression gets ignored. If the count changes now,
check the shape of the failures: storage and publish failures with a `.env` present are no
longer possible; anything red is the change under test.
