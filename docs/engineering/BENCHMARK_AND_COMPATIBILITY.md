# Benchmark and platform evidence

## Reproduce the local CLI benchmark

Use a clean Linux x86_64 checkout, the [pinned toolchain](RESOURCE_LOCK.md), GNU `/usr/bin/time`, and writable temporary storage. Populate the pinned Go module cache using the documented setup first. The harness records tool versions, fixture hashes, source identity, wall/CPU time, maximum RSS, and observed cgroup/filesystem limits. Only `target_profile_verified: true` establishes the specified 2-vCPU, 2-GiB, 10-GiB temporary storage profile; a run on different resources is not directly comparable.

```sh
mkdir -p dist/benchmarks
GOTOOLCHAIN=local node scripts/benchmark-local.mjs > dist/benchmarks/c28.json
```

Use the repo-authored [synthetic workload](../../tests/scenarios/target-workload.json). The harness builds the CLI, evaluates the same 100 MiB synthetic local input twice, verifies a generated small passport, exports a separate small fixture and compares output hashes. The benchmark also checks the documented input-size limit, interruption handling and two concurrent local evaluations. Digest-only verification does not establish signer trust. The engine-runtime workflow retains an exact-SHA benchmark artifact for each passing run; a default GitHub runner is not the constrained profile. Nonzero exit means the run cannot be accepted; don't publish a partial report as success.

## Historical baseline (not measured on current main)

[2026-10-18 C28 report](https://github.com/Parsa-Emami/Attestara/blob/cc1e3e42e9e79078fb85926c8a3aaec49e379637/docs/evidence/performance.json); report SHA-256 `e0792af894b135db22525890d62ae0fb078250f6582aed222cee544533f2a749`.

| Synthetic operation | Recorded wall time | Scope |
| --- | ---: | --- |
| 100 MiB evaluate | 387.246 ms and 382.334 ms | Maximum RSS 258,880 KiB each |
| Digest-only verify | 8.735 ms and 7.993 ms | Small generated passport, not 100 MiB |
| Export | 9.778 ms and 9.051 ms | Separate fixture; identical ZIP bytes |
| Two concurrent evaluations | 495.797 ms total | Both produced the expected passport |

Observed cgroup peak for the two concurrent evaluations: 902,098,944 bytes. These are historical observations, not percentiles, SLAs, current-main timing, browser timings, or external provider performance. Don't attach real evidence bundles or secrets to a public report.

## Compatibility

| Surface | Verified scope |
| --- | --- |
| Linux x86_64 | Supported native CLI and single-operator local snapshots; [signed v1.0.0 installed-release CI](https://github.com/Parsa-Emami/Attestara/actions/runs/39539895713/job/119027480650) from source `8979fe5a7319d34f358c4b0fb32a8e09b1838384`. |
| Public Passport viewer | Static browser preview; the Pages workflow verifies the repository subpath in Chromium. It does not run the engine or prove package support on a device OS. |
| Linux ARM64, macOS, Windows | Native packages and clean install/backup/restore have not been verified. WSL is not native Windows acceptance. |

Before advertising another native target, verify the appropriate signed package and expected source on the actual OS and architecture, then exercise clean install, the CLI, restart, restore and compatible rollback. See [the installed-release validation](../release/RELEASING.md#installed-validation).
