# A release can pass policy and still fail verification

When a release changes hands, three questions are easy to collapse into one. Did it satisfy the selected evidence rule? Do the files on disk still match the recorded digest? Do I trust the signer? A green answer to the first question says nothing about the other two.

The [example](https://parsa-emami.github.io/Attestara/#passport) is designed to make that mistake obvious. The browser displays a reported policy result of `pass`, but the two verification panels remain **Not checked**. An inspector cannot turn a JSON file into a trust anchor. In the [C30 CLI exercise](../release/USER_GUIDE.md#reproduce-the-c30-cli-result-transcript), the local verifier checks the actual files and an Ed25519 signature using separately configured trust. Changing a referenced file turns the verification into an exit-2 rejection even though the evidence-presence claim is unchanged.

## Why two execution surfaces?

| Surface | Input and responsibility | What it cannot establish |
| --- | --- | --- |
| Static Passport viewer | Inspect the bundled example or a JSON snapshot in the browser. | Local file integrity, signature validation, trusted origin, freshness or current-release authority. |
| Local CLI | Evaluate a manifest, evidence and operator-supplied freshness; compare bytes and check signatures against independent trust inputs; retain immutable local snapshots. | The correctness of every SBOM claim, whether a scan really ran, who built the release unless separately established, or a stronger policy than the configured rule. |

The public viewer does not need a server-side store. The supported native profile is a single local operator on Linux x86_64. Stored snapshots make restart and backup/restore explicit, but don't magically make the local store protected from another actor with equivalent OS access. See the [threat model](../security/THREAT_MODEL.md) and [local CLI contract](LOCAL_WORKFLOW.md).

## Choosing a tool for the verification you need

- **Attestara:** use for local evidence evaluation, byte verification and a portable passport with separate policy, integrity and trust assessments. Its local Ed25519 trust policy is separate from upstream cryptographic trust systems.
- **[Cosign](https://docs.sigstore.dev/cosign/verifying/verify/):** use when the artifact or container image was signed with a Sigstore workflow and its signature/bundle, identity or key is the evidence you need to verify. Attestara's passport is not a replacement for Cosign's signature-verification path.
- **[GitHub artifact attestations](https://cli.github.com/manual/gh_attestation_verify):** use the GitHub CLI to verify attestations for an artifact and enforce the relevant repository/owner/workflow constraints. An Attestara viewer inspection is not equivalent to verifying an artifact attestation. These tools can be complementary; this is a scope comparison, not a claim of integration or comparative speed.

The development branch can bind selected in-toto/SLSA subject digests to validated manifest files and check the file bytes. It does not establish provenance signatures or builder trust. See [the binding scope](SLSA_STATEMENT_BINDING.md) and [the v2 roadmap](../roadmap/ATTESTARA_V2.md). A documentation deployment and a release-candidate version proposal do not change the signed v1.0.0 release.

[Quick start](../release/QUICK_START.md) · [Benchmark and compatibility](BENCHMARK_AND_COMPATIBILITY.md) · [Report your own walkthrough](https://github.com/Parsa-Emami/Attestara/issues/new?template=independent-evaluation.yml)
