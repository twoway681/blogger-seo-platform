# The test suite and a working .env

`npm test` is green on a clean checkout and red on a checkout that has a real `.env`
sitting next to it. That is not flakiness and it is not a code defect: the suite builds
its own environment per file, and a developer `.env` overrides it.

## What happens

Every test file sets its own `DATA_DIR` and `PROVIDER`, but `dotenv` loads `.env` into the
process first, and dotenv does not overwrite a variable that is already set - so anything
in `.env` that the suite does not set itself wins. The variables that matter:

- `BLOB_READ_WRITE_TOKEN`, `DRAFTS_BLOB_READ_WRITE_TOKEN`, `DRAFTS_BLOB_STORE_ID`,
  `DRAFTS_BLOB_ACCESS`: with these present, `config.objectStore` resolves to `blob`, so
  every test that expects the local object store gets the Blob driver instead. Writes then
  fail with "Access denied, please provide a valid token" - the token in a developer `.env`
  is usually not valid for the store the test tries to reach - or succeed against a real
  store, which is worse.
- `IMAGE_STORAGE`, `MEASURE`, `PUBLISH_MODE`, `PROVIDER`: same mechanism, different tests.

The failures are therefore environment-dependent: 296+ pass and 0 fail with `.env` moved
aside; roughly 20 to 34 fail with it in place, all of them storage- or publish-shaped, and
none of them caused by the change under test.

## How to run it

```
mv .env .env.local.bak && npm test; mv .env.local.bak .env
```

Or run a single file the same way. Do not "fix" the failing tests: they are correct, and
the code they exercise is correct. The suite's contract is that it owns its environment.

## The other, more common cause

A checkout with no `node_modules` fails everything with `MODULE_NOT_FOUND` for express,
sharp, dotenv or `@vercel/blob` - 17 or so failures that look like broken tests and are a
missing `npm install`. `npm test` now runs a pretest guard that stops with one sentence
telling you to install first, so that case no longer presents as red tests.

## Why this is written down

The games desk reported pre-existing failures on a clean tree that nobody had explained,
and an unexplained red suite is how a real regression gets ignored. If the count changes,
check the shape of the failures: storage and publish failures with a `.env` present are
this known cause; anything else is new.
