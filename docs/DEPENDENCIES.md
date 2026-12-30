# Dependencies and how they were audited

Audited 2026-11-22; vite and rolldown raised and re-audited 2026-12-20. Re-run with `npm run audit:deps`.

## What ships to the user

Five packages end up in the built page (four chosen, plus one that react-dom needs):

| Package | Version | Licence | Why |
|---|---|---|---|
| react | 19.3.1 | MIT | UI |
| react-dom | 19.3.1 | MIT | UI |
| scheduler | 0.28.0 | MIT | Internal dependency of react-dom |
| @fontsource/barlow | 5.3.0 | OFL-1.1 | Text typeface (three weights, Latin subset, bundled into the page) |
| @fontsource/barlow-condensed | 5.3.0 | OFL-1.1 | Numeral typeface (one weight) |

There is no chart library, no screenshot library, no analytics and no CSS framework. Charts are
plain HTML and CSS. The results card is drawn with the browser's canvas API.

## Build and test tools (never shipped)

| Package | Version |
|---|---|
| vite | 8.3.8 |
| @vitejs/plugin-react | 6.2.1 |
| typescript | 7.0.2 |
| vitest | 5.1.0 |
| @types/react, @types/react-dom | 19.3.0 |

## Rules applied

1. **Exact pins.** Every direct dependency is pinned to one exact version in `package.json`. The
   lockfile (`package-lock.json`) pins every indirect one with an integrity hash.
2. **14-day cooldown.** No package version younger than 14 days is installed, so a freshly
   compromised release has time to be caught. Direct dependencies were chosen as the newest
   release at least 14 days old. Eight indirect packages resolved to newer releases, so they are
   held back with `overrides` in `package.json` (`rolldown`, `postcss`, `source-map-js`,
   `tinybench`, `csstype`, `@jridgewell/resolve-uri`, `@rolldown/pluginutils`,
   `@tybys/wasm-util`). Youngest package in the tree on the audit date: 17 days.
   Ages for all 90 lockfile entries: `docs/dependency-ages.json`.
   On 2026-12-20 vite went from 8.3.6 to 8.3.8 (38 days old) to leave the range of advisory
   GHSA-p4f5-76q4-ffq7 (8.3.0 to 8.3.6, development server only). The advisory’s suggested fix,
   8.4.4, was 4 days old, so it was not used. vite 8.3.8 needs rolldown 1.2.18 (40 days old), so
   that override moved from 1.2.16.
3. **No install scripts.** No installed package declares a preinstall, install or postinstall
   script (checked with `npm query`). One lockfile entry is flagged as having one: `fsevents`
   2.3.3, an optional macOS-only build tool dependency that is not installed on Windows. Install with `npm ci --ignore-scripts` anyway.
4. **Known vulnerabilities.** `npm audit`: 0 vulnerabilities.
5. **Registry signatures.** `npm audit signatures`: 47 installed packages have verified registry
   signatures, 25 have verified provenance attestations (46 and 24 after the 2026-12-20 change,
   which removed one duplicate copy of `@rolldown/pluginutils`).
6. **Licences.** MIT 51, Apache-2.0 23, MPL-2.0 12, OFL-1.1 2, BSD-3-Clause 1, ISC 1 (all 90
   lockfile entries, including optional platform builds that are not installed on this machine).
   MPL-2.0 is `lightningcss`, a build tool that is not shipped.

## Not done

- No line-by-line source review of any package.
- A `.npmrc` with `save-exact`, `ignore-scripts` and `min-release-age=14` would enforce rules 1
  to 3 automatically. A safety hook on this machine blocks creating files named `.npmrc`, so the
  rules were applied by hand as described above. To add it yourself, create `.npmrc` containing:

  ```ini
  save-exact=true
  ignore-scripts=true
  min-release-age=14
  ```

## Updating later

Raise one pin at a time, wait until the release is 14 days old, run `npm install --ignore-scripts`,
then `npm run audit:deps`, `npm test` and `npm run build`. Remove an override once the pinned
version is older than 14 days and still satisfies its parent.
