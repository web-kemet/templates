# Local cold restore and preservation-upgrade rehearsal

## Result and scope

A repeatable **disposable local** cold backup/restore drill now passes using the existing migrated native Medusa 2.23.2/PostgreSQL harness. It closes a concrete local evidence gap without touching the VPS, reading an existing environment file, adding a parallel backup service or spending money.

This does **not** close F02 operational acceptance. Docker/Compose, real target volume permissions, off-host encrypted backups, production image compatibility, Redis/scheduled-worker recovery, in-flight payments/emails and disaster-recovery timing remain unverified. No progress-score increase is claimed.

## Run locally

From the repository directory in the development workspace, with existing dependencies installed:

```sh
pnpm test:restore-local
```

The command builds the backend, runs three integrity/path-safety checks, then creates a new private scratch cluster below ignored `.local/`. It does not accept an external database URL or a target installation path. It uses generated synthetic secrets and fixture data only. It cleans its scratch cluster, backup and restored copy on completion/failure; ignored phase logs contain execution evidence, not a retained merchant backup. This command is **not** a VPS restore instruction.

Maintained implementation:

- `scripts/test-checkout-native-schema.mjs`: existing native migration harness, with `CHECKOUT_RESTORE_DRILL=true` as an explicit opt-in mode.
- `scripts/lib/local-restore-drill.mjs`: test-only cold snapshot, integrity verification and independent restored-cluster restart orchestration.
- `scripts/fixtures/native-preserved-merchant.cjs`: shared native preservation data used by both the existing upgrade tests and this restored-copy check.
- `scripts/fixtures/native-restored-upgrade.cjs`: seed/restored/upgraded/restarted assertions, using the existing production credential and guard-installation code.
- `tests/local-restore-drill.test.mjs`: corruption, omission/addition, symbolic-link refusal and disposable-path guard tests.

## What is actually exercised

1. Migrate a fresh native schema, then create a customer and owned unpaid cart/address, draft product, one shipping point, inventory item with **17 stocked units**, merchant store/custom text and an encrypted Moyasar test credential draft. No orders/payments/provider selection or notifications are created.
2. Record exact native business/draft/version snapshots outside the database for comparison. Generate a small valid WebP media file and an owner-only synthetic private configuration/keyring file.
3. Wait for application exec processes to exit and cleanly stop PostgreSQL. Only then copy its complete data directory, media and private configuration to a separate private backup tree. An active database directory is never copied.
4. Build an integrity manifest of file sizes and established SHA-256 digests, without putting file contents in it. Refuse symbolic links and nonregular files. Deliberately corrupt the media backup and verify that the integrity check fails before any restore starts; repair only the synthetic fixture and verify again.
5. Restore to another directory, compare the full manifest, then **delete the original scratch database/media/private configuration**. That deletion is restricted to the harness-created `.local/checkout-native-schema-XXXXXX` directory. It is never an operator command and must not be generalized to a target.
6. Load configuration from the restored copy; verify private directory/file permissions and that restored media decodes as WebP. Start the restored cluster with the same PostgreSQL binary, without initializing or reseeding it.
7. Rerun native migrations, verify exact preserved rows, and decrypt the existing credential version using the restored original namespace/keyring. Refuse a wrong namespace or missing keyring instead of silently replacing credentials.
8. Apply the explicit offline payment-off preservation upgrade on the restored copy. Verify exact business/stock/draft preservation and installed guards. Run another independent app exec against it, then cold-stop/start PostgreSQL and verify again.
9. Check throughout the explicit fixture executions that order/payment/session/capture/refund/provider-selection/notification tables remain empty, stocked values remain identical and no provider/mail fetch is invoked. Confirm the original backup tree remains unchanged after upgrade/restart.

## Important limitations

- This is a **cold physical same-binary PostgreSQL restore**, not `pg_dump`/`pg_restore`, point-in-time/WAL recovery, cross-major upgrade, cross-architecture restore or an online filesystem copy. The embedded PostgreSQL 17 runtime is not proof of compatibility with every PostgreSQL 17 image/build/extension. Use matching reviewed target binaries and a separately accepted target procedure.
- The backup and restored copy are on the **same disposable local filesystem**. This proves neither off-host durability nor encrypted backup storage. The manifest detects accidental corruption/loss; it is not a trusted signature, access-control mechanism or encryption.
- Synthetic configuration includes a test vault keyring and must remain private even though it is not a merchant credential. Real backup key custody, encryption, retention/deletion policy and independent access recovery require their own operator acceptance. Do not publish keys/backups/manifests with private filenames in chat or Git.
- The fixture is **payment-off with no in-flight commands**. Empty effect tables and exact stock snapshots prove no unintended effects in these explicit migration/exec/upgrade/restart steps only. The app exec fixture does not start production Redis, schedulers or a worker fleet. It does not demonstrate exactly-once recovery or replay safety for pending remote money/email actions.
- The restored media bytes are decoded locally, not read through the actual container file provider, public HTTPS, S3 or a target media volume. Target ownership/mount/recreation checks remain required.
- The shared upgrade still refuses existing order/payment history, partial installations and reinstalls. A passing local restore must never be used to justify deleting merchant data to fit that boundary.

## Next acceptance gate

Use the [reviewed upgrade/rollout plan](CONVENTIONAL-CHECKOUT-UPGRADE.md). Actual Compose resolution/image build/runtime needs a Docker-capable environment. The standing no-redeployment/no-staging-data-change boundary remains in effect. Before an authorized target window, rehearse a **real project-scoped snapshot** on a disposable compatible restore, assess the actual target baseline and verify unrelated VPS sites remain intact. Never restore a pre-payment database blindly after remote effects; retain original evidence and follow [CHECKOUT-RECOVERY-RUNBOOK.md](CHECKOUT-RECOVERY-RUNBOOK.md).
