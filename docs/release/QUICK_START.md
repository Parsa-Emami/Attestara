# Quick start: pick the trust level you need

## One minute, no install

Use the [public Passport viewer](https://parsa-emami.github.io/Attestara/#passport) and choose **Load example**. The reported policy is `pass`, but byte integrity and signer trust both say **Not checked**. The viewer is an inspector, not an independent verifier. It does not run the CLI or upload the file you open. Use synthetic files when reporting or sharing a walkthrough.

## Install the published Linux x86_64 release

The [v1.0.0 release](https://github.com/Parsa-Emami/Attestara/releases/tag/v1.0.0) is the signed runtime. Use the [verification and installation steps](ARTIFACTS.md) to obtain the runtime, the checksum manifest and its signature, then validate them before extracting. Establish the release key fingerprint independently and supply the expected source revision. Node is needed for the packaged local web experience; cloning and building from source is optional. Do not disable verification to get past an installation failure. See the [platform matrix](../engineering/BENCHMARK_AND_COMPATIBILITY.md).

## Run the current source on Linux x86_64

Use Git, Node 24.19.0, npm 11.9.0 and Go 1.27.2 on PATH. See the [toolchain setup](../engineering/CLONE_TO_RUN.md) if you need the pinned build tools. No database, Docker, paid account or external scanning service is required.

```sh
git clone https://github.com/Parsa-Emami/Attestara.git
cd Attestara
npm run setup
bash scripts/reproduce-c30-guide.sh
```

Expected *per-operation* exit codes from the synthetic fixture:

```text
evaluate:       0
stored_verify:  0
signed_verify:  0
tampered_bytes: 2
```

The walkthrough exits successfully only when all expected codes match. It uses a disposable copy and does not change the original fixtures. The sample trust store is for testing; it does not establish upstream signing trust. For literal CLI arguments and how to read the passport, see the [worked CLI transcript](USER_GUIDE.md#reproduce-the-c30-cli-result-transcript).

For the local application, run `npm start` after setup and open `http://127.0.0.1:4173/#passport`. Use Ctrl+C to stop. The service is for one local OS operator; don't expose it directly on a public interface.
