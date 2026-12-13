# Attestara

**Inspect a release passport in the browser. Verify bytes and signer trust with the local CLI.**

[Try the Passport viewer](https://parsa-emami.github.io/Attestara/#passport) · [Browser field guide](https://parsa-emami.github.io/Attestara/guide/) · [Signed v1.0.0](https://github.com/Parsa-Emami/Attestara/releases/tag/v1.0.0) · [Quick start](docs/release/QUICK_START.md)

<a href="https://parsa-emami.github.io/Attestara/#passport"><img src="docs/media/passport-preview.webp" width="850" alt="Attestara Passport viewer, with a Load example button and separate panels for reported policy, byte integrity and signer trust."></a>

Attestara separates three questions that are easy to confuse: did the evidence satisfy a policy, do the release files match their recorded bytes, and is the signer trusted? It validates release manifests and CycloneDX 1.7 SBOMs, assesses Ed25519 signatures against independently configured trust, and stores immutable local snapshots for restart and restore. The built-in rule, `evidence_present`, is not a security scan.

## Try it in one minute

1. Open the viewer and select **Load example**.
2. **Reported policy** is `pass`. **Byte integrity** and **Signer trust** both say **Not checked**; the viewer's assessment remains **Unverified**.
3. Use the [synthetic CLI walkthrough](docs/release/USER_GUIDE.md#reproduce-the-c30-cli-result-transcript) to compare that display with a real local check. The expected codes are `0` for evaluate, stored verify and signed verify; `2` after changing a referenced synthetic file.

No account or installation is needed for the viewer. Files selected in it stay in the tab. The hosted viewer **does not** check hashes, signatures or signer trust; use the local CLI.

Community walkthrough: [A release policy passed. What did you actually verify?](https://dev.to/parsa_emami/a-release-policy-passed-what-did-you-actually-verify-bck) explains how to distinguish a reported decision from independently checked bytes and signer trust, using the built-in sample.

## Install or build

- **Published:** [v1.0.0 for Linux x86_64](https://github.com/Parsa-Emami/Attestara/releases/tag/v1.0.0). [Verify the signed package before extracting](docs/release/ARTIFACTS.md). Obtain the fingerprint independently. The packaged local web experience uses Node; Go and npm are source-build tools.
- **From source:** Linux x86_64, Git, Node 24.19.0, npm 11.9.0 and Go 1.27.2. See [toolchain setup](docs/engineering/CLONE_TO_RUN.md) and [platform evidence](docs/engineering/BENCHMARK_AND_COMPATIBILITY.md#compatibility).

```sh
git clone https://github.com/Parsa-Emami/Attestara.git
cd Attestara
npm run setup
bash scripts/reproduce-c30-guide.sh
npm start
```

Open `http://127.0.0.1:4173/#passport` for the local application. Ctrl+C stops it. No database, Docker, public domain or paid/cloud account is needed.

## Architecture and trust boundaries

```text
release files + manifest + evidence + independent signing trust
    -> Go CLI: evaluate policy, verify bytes/signature, record local snapshot
    -> portable passport JSON
    -> React / TypeScript viewer: inspect claims, never promote them to trust
```

The CLI is the verification interface; its [command and exit-code reference](docs/engineering/LOCAL_WORKFLOW.md) documents supported operations. The TypeScript/React/Vite browser viewer and local Node launcher do not make the hosted viewer an API. See the [security model](docs/security/THREAT_MODEL.md), [deep dive and tool comparison](docs/engineering/POLICY_BYTES_TRUST.md), and [FAQ](docs/release/FAQ.md).

## Tests and evidence

```sh
npm run check
go test ./...
go vet ./...
npx --no-install playwright install chromium
npm run test:browser
```

[Full test and release checks](docs/engineering/ENGINE_TESTS.md) · [Reproducible benchmark and historical measurements](docs/engineering/BENCHMARK_AND_COMPATIBILITY.md) · [Verified build identity](https://parsa-emami.github.io/Attestara/version.json).

## Release status and roadmap

**Stable published release:** v1.0.0 on the supported one-operator Linux x86_64 profile. **Development:** the viewer build is identified separately, and the development branch can compare selected in-toto/SLSA subject digests with manifest files. It does not verify provenance signatures or builder identity. No v2 release, native macOS/Windows/ARM64 package validation, multi-user authorization, automatic expiry or SLSA compliance claim. Read the [v2 roadmap](docs/roadmap/ATTESTARA_V2.md), [publication gate](docs/release/RELEASING.md) and [versioning guide](docs/release/VERSIONING.md).

## Contribute or get help

Try the fixture and [report an independent walkthrough](https://github.com/Parsa-Emami/Attestara/issues/new?template=independent-evaluation.yml), including an unsuccessful setup. [Contributing](CONTRIBUTING.md) · [Open issues](https://github.com/Parsa-Emami/Attestara/issues) · [Private security reporting](SECURITY.md) · [Apache-2.0](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md).

Maintained by **[Parsa Emami](https://parsaaemm.dev/)**. [Engineering case study](https://parsaaemm.dev/projects/attestara/) · [GitHub profile](https://github.com/Parsa-Emami).
