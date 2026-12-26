# QA: manual checks

Status: live
Updated: 2026-12-03

Checks to run before shipping a page change: the responsive audit for every page, and the
verify page checks below for any change to `/verify` or its verifier.

## Responsive audit

`scripts/responsive-audit.mjs` loads every page at eleven widths (320 to 1440) and reports
horizontal overflow, section gutters that disagree with each other, and tap targets under
40px:

```sh
npm run generate
npx serve dist &        # or any static server
node scripts/responsive-audit.mjs http://localhost:3000
```

Two things it deliberately does *not* flag, both learned by getting them wrong first: an
element that a clipping ancestor makes invisible rather than broken (decorative glows sit
outside their box on purpose), and inline links inside running text, which are not tap
targets in the 40px sense and bury the standalone controls that are. It also uses flat
`*.html` paths, because a local static server hands back a directory listing for
`/cloud` and would silently audit the wrong page.

## Verify page

`npm run test:e2e:local` covers most of this against `dist/`. Repeat it by hand on a deploy
preview, with the browser's network panel open and its log preserved across loads.

Share links for the cases below come from the test vectors:

```sh
node --input-type=module -e "import { shareFragment, vector } from './tests/vector-support.mjs'; console.log('/verify#' + shareFragment(vector('bundles/02-signed-revocation-set').bundle))"
```

Swap in `vector('11-missing-status-list').credential` and so on for a bare credential.

- **Valid.** Load a sample: a green "✓ Valid", "Signed by did:key:…" and "Issuer’s status as
  of May 10, 2026".
- **Not valid.** Open the link for `bundles/02-signed-revocation-set`: "✕ Not valid" and
  "Revoked by its issuer." Alter the sample: "The signature does not match the issuer’s key."
- **Can’t confirm yet.** Paste the credential of `11-missing-status-list`: "? Can’t confirm
  yet", "Status information is missing." and "Ask the holder for a new share link." in the
  caution color, never green and never a tick.
- **Several credentials.** Open the link for `bundles/08-one-bad-list-among-several`: three
  counts (2, 1, 0) above one row per credential, and no overall headline.
- **Provenance lines.** The credential of `24-device-custody-self-issued`: a green "Valid"
  with "Self-reported. Nothing outside the holder’s device checked these figures." in the
  caution color. The credential of `20-organisation-backing-verified` names `org.example`,
  which publishes no record: "… Vector Organisation does not list this key, so it does not
  stand behind this credential." Block `cloudflare-dns.com` in the browser's request blocking
  and open it again: "… It names Vector Organisation; that could not be checked." The verdict
  stays "Valid" in both. "Issued by {name} ({domain})" needs a credential whose organization
  lists its key; the browser suite checks it with the resolver stubbed.
- **Cleared address.** After opening any share link the address bar reads `/verify` with no
  `#` and no data, and reloading shows an empty page.
- **No third-party requests.** Every request goes to the site itself, except one to
  `cloudflare-dns.com` when a credential names an organization, whose address carries only
  `name=_alexandria.<domain>&type=TXT`. No request goes to `plausible.io`, and no request
  address or body contains the `v1.` data. The `/verify` response carries exactly one
  `Content-Security-Policy` header.
- **No answer.** In the browser's request blocking, block `/verifier/alexandria_verify_wasm_bg.wasm` and load the sample: no verdict, the line "This page could not load its checker, so it gives no answer." and three ways forward. "Use the verifier file you keep" and "Use the Alexandria app" open the matching sections of the verify guarantees doc. Unblock and reload: the sample checks again.
- **Layout.** Light, dark and a 320px-wide window, with Details open: nothing scrolls
  sideways and a long `did:key` wraps.
