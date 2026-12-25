# Project-only source package

Run `pnpm package:source` from a clean, committed application checkout. This is an
**offline export**, not a deployment command or a production-release approval.
Unrelated design previews outside the application boundary do not enter the export.

The command writes a compressed source archive, `RELEASE.json` and `SHA256SUMS`
under `.local/releases/<full-commit>/`. The manifest pins the source commit/tree,
archive digest and file count. Existing output is never overwritten. Verify with
`sha256sum -c SHA256SUMS` from that directory before transferring/extracting it.
Extract into a **new empty directory**, never over a running merchant's files.

Included: the three applications, shared packages, locked dependencies/patches,
existing tools, operator and verification scripts, deployment recipes, product
media source assets, documentation and third-party notices. The held agent
connector's existing source is retained only; packaging does not enable it.

Excluded: unrelated templates, Git history, design previews, old bundles,
node_modules/build outputs, private env files and runtime database/upload storage.
Unsafe tracked env/runtime/key/archive paths and source links/submodules cause
refusal. This is a path/content boundary, **not a secret-scanning certificate**;
source review and any commercial license/right-to-redistribute review still apply.

No merchant data, provider keys or original vault keyring are bundled. An upgrade
requires the merchant's separate matching backups and private configuration; the
archive is not a database/media restore. Preserve the exact old image/source and
restorable data/configuration snapshot before a reviewed upgrade. Never reseed,
remove volumes or treat source rollback as financial/stock/email rollback.

The package intentionally retains the existing source gates: supported checkout
paths are test-only, live-money activation is unaccepted, and the fiscal scaffold
is not compliant invoice issuance. Putting production keys into this candidate
is not a supported way to bypass those gates. See the existing deployment and
provider-specific documents for their actual boundaries.
