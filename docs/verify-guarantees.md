# What the verify page guarantees

Status: live
Updated: 2026-12-03

The verify page (`/verify`) checks an Alexandria credential in the browser. This page says what you can rely on when it gives an answer, what it cannot promise, and how to check a credential without this website.

## What it guarantees

- **The reference verifier.** The page runs `alexandria-verify`, the same library the Alexandria app and its command-line tool use, compiled to WebAssembly. The same file gets the same answer everywhere. Nothing you check is uploaded.
- **A check before running.** The page carries the SHA-256 of the verifier module and its trust inputs, recorded from the pinned release when the page was built. Before running, it hashes the files it fetched and compares. If one differs or fails to load, the page gives no answer and points to the ways below. This catches a half-finished or stale deployment.
- **Watched from outside the host.** Every five minutes, two watchers that share no account with the host, or with each other, fetch every file the verifier's address serves and its headers, and compare them with the signed list of the current release taken from GitHub. A difference that lasts two checks alerts the project.
- **The build, shown.** Under a verdict's Details, "Checked by" names the verifier version, the site's commit and the first characters of the SHA-256 of `/build-files.json`, the build's list of files and their hashes ("Show full" gives the whole value). Compare them with the published build. Local and preview builds serve no list, so the hash is left out.

## What it cannot

- **No web page is stronger than the host that serves it.** The page, its check and the hashes it compares with all come from the same address. Whoever controls what that address serves controls the answer, so the check before running guards against deployment mistakes, not against the host. The watchers shorten a change and make it visible, but a host that serves a changed page only to chosen visitors can evade any watcher.
- **Who holds the credential.** The page confirms who signed a credential and whether they still stand behind it. Confirm the person by your own means.
- **Chain anchors.** The page does not query a blockchain to confirm an anchor.

When the answer matters, use one of the ways below. They do not depend on this website.

## Check without this website

### The verifier file you keep

One HTML file holding the verify page, the verifier and its trust inputs. Download it once, check it against its release, and open it from your own computer or an internal server from then on. How to download, check and open it is added here with the first release that carries it.

### The Alexandria app

The [Alexandria app](https://github.com/ifftu-dev/alexandria/releases) runs the same verifier on your own device. Its command-line tool checks a share file with no network service:

```sh
alexandria credentials verify share-file.json
```
