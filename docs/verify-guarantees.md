# What the verify page guarantees

Status: live
Updated: 2026-12-03

The verify page (`/verify`) checks an Alexandria credential in the browser. This page says what you can rely on when it gives an answer, what it cannot promise, and how to check a credential without this website.

## What it guarantees

- **The reference verifier.** The page runs `alexandria-verify`, the same library the Alexandria app and its command-line tool use, compiled to WebAssembly. The same file gets the same answer everywhere. Nothing you check is uploaded.
- **A check before running.** The page carries the SHA-256 of the verifier module and its trust inputs, recorded from the pinned release when the page was built. Before running, it hashes the files it fetched and compares. If one differs or fails to load, the page gives no answer and points to the ways below. This catches a half-finished or stale deployment.
- **Watched from outside the host.** Every five minutes, two watchers that share no account with the host, or with each other, fetch every file the verifier's address serves and its headers, and compare them with the signed list of the current release taken from GitHub. A difference that lasts two checks alerts the project.
- **The build, shown.** Under a verdict's Details, "Checked by" names the verifier version, the site's commit and the first characters of the SHA-256 of `/build-files.json`, the build's list of files and their hashes ("Show full" gives the whole value). Compare them with the published build. Every build of the verifier site writes a list; only the marketing site's own build of the page has none, and there the hash is left out.

## What it cannot

- **No web page is stronger than the host that serves it.** The page, its check and the hashes it compares with all come from the same address. Whoever controls what that address serves controls the answer, so the check before running guards against deployment mistakes, not against the host. The watchers shorten a change and make it visible, but a host that serves a changed page only to chosen visitors can evade any watcher.
- **Who holds the credential.** The page confirms who signed a credential and whether they still stand behind it. Confirm the person by your own means.
- **Chain anchors.** The page does not query a blockchain to confirm an anchor.

When the answer matters, use one of the ways below. They do not depend on this website.

## Check without this website

### The verifier file you keep

One HTML file, `alexandria-verifier.html`, holding the verify page, the verifier and its trust inputs. Download it once, check it against its release, and open it from your own computer or an internal server from then on. Checking a share file, a share link or a pasted credential makes no request.

**Download.** Each verifier release (`verify-v*` tags on [the website repository's releases](https://github.com/ifftu-dev/alexandria-website/releases)) carries three files: `alexandria-verifier.html`, its checksum `alexandria-verifier.html.sha256`, and its Sigstore bundle `alexandria-verifier.html.sigstore.json`. Take the newest release whose tag starts with `verify-v`.

```sh
TAG=verify-v1.0.0
gh release download "$TAG" --repo ifftu-dev/alexandria-website --pattern 'alexandria-verifier.html*'
```

**Check the checksum.** It shows the file arrived intact:

```sh
sha256sum -c alexandria-verifier.html.sha256            # Linux
shasum -a 256 -c alexandria-verifier.html.sha256        # macOS
```

**Check the signature.** It shows the release workflow built the file from that tag, and that the signature is recorded in Sigstore's public transparency log. With [cosign](https://docs.sigstore.dev/cosign/system_config/installation/) 2.4 or later:

```sh
cosign verify-blob alexandria-verifier.html \
  --bundle alexandria-verifier.html.sigstore.json \
  --certificate-identity "https://github.com/ifftu-dev/alexandria-website/.github/workflows/verifier-publish.yml@refs/tags/$TAG" \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com
```

A file that fails either check is not a published verifier: delete it and download again.

**Open it.** Double-click the file, or open it from your browser's File menu. It runs from disk in current Chrome, Edge, Firefox and Safari, and works the same served from an internal web server. Keep the checked copy and open that one each time; a newer release is a new download and a new check.

**Without a network.** The file checks signatures and status lists with no connection. An organisation's backing needs a DNS lookup, so offline the result says the organisation could not be checked and shows the signing key; it never shows the organisation as standing behind the credential. "Checked by" under Details names the verifier version, the commit and the file list of the release the file came from.

### The Alexandria app

The [Alexandria app](https://github.com/ifftu-dev/alexandria/releases) runs the same verifier on your own device. Its command-line tool checks a share file with no network service:

```sh
alexandria credentials verify share-file.json
```
