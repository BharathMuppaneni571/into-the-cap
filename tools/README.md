# Tools

## capire change watch

`.github/workflows/capire-watch.yml` runs every Monday (and on demand from the Actions tab). It clones capire's source, compares its non-Java pages and headings with `capire-snapshot.json`, and opens a GitHub issue named "capire changed since the last check" when anything is new, removed or renamed. A later run adds a comment to the open issue instead of opening another one.

After the site has been brought up to date with what the issue lists, save a new snapshot and close the issue:

```
git clone --depth 1 https://github.com/cap-js/docs.git /tmp/capire
node tools/capire-watch.mjs /tmp/capire --update
```

## Offline list

`build-offline.mjs` writes `offline-files.json`, the list of files the service worker (`sw.js`) saves for offline use. Run it after adding or removing pages:

```
node tools/build-offline.mjs
```
