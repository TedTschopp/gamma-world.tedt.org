# Gamma World

[Field guide](https://gamma-world.tedt.org/) · [Bestiary](https://gamma-world.tedt.org/bestiary/) · [Encounters](https://gamma-world.tedt.org/bestiary/encounters/) · [Sources](https://gamma-world.tedt.org/bestiary/sources/)

An unofficial work in progress by Ted Tschopp. Profiles and encounters are being checked against the cited sources. The [original Bestiary](https://tedt.org/category/bestiary/) is still available.

## Build and verify

Use Node.js 26.2.0. No installation, credentials or remote data are needed.

```sh
node build.mjs --publish
node serve.mjs
```

Open http://127.0.0.1:8437/bestiary/. Add `--pilot` to both commands for the six-entry sample on port 8436. Each build checks the package manifest, profile and encounter targets, anchors and links. A successful build writes a static tree and a separate checksum report in `builds/`. Do not serve the repository root.

## Release

Packages under `packages/` are immutable web projections of the editorial catalog. Each lock selects one package by version and manifest checksum. Never edit generated data in place. Keep the sample and the active catalog distinct. A push alone does not publish.

For a reviewed release, run **Publish Gamma World** manually on main, supplying the exact ID in `release.json`. Only the generated site is uploaded. Any mismatch in the rendered-file checksum report stops publication. For recovery, use a reviewed revert on main to the previously validated release, recheck its inputs and dispatch that release explicitly.

The shared header uses the TedT.org Games & Worlds navigation with a direct Bestiary link in this site. The Skywalk City cover is from Ted's Gamma World illustration series. The DotMatrix font is distributed under the accompanying OFL. No creature art is included in this edition.
