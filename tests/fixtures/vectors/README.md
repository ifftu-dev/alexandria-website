# Conformance vectors

A copy of the shared verification vectors from the app repository,
`crates/alexandria-verify/tests/vectors/` in `ifftu-dev/alexandria`: the
numbered credential vectors, `bundles/` and `attestation/`. Copied unchanged.

`tests/verifier-vectors.test.mjs` runs the browser build of the reference
verifier over them. To check this copy against the app repository's own files,
point the test there:

```sh
ALEXANDRIA_VERIFY_VECTORS=../alexandria/crates/alexandria-verify/tests/vectors npm test
```

Refresh the copy when the app's vectors change. The keys in them are published
on purpose and secure nothing.
