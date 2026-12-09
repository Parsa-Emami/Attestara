# Automatic version planning and Pages build IDs

Attestara uses [Semantic Versioning 2.0.0](https://semver.org/) and derives its version proposal from [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/). Run `npm run version:plan` from a full clone with tags to see the same plan used by Pages. It is read-only.

| First-parent commit on `main` | Version effect | Example after `v1.0.0` |
| --- | --- | --- |
| `feat(passport): open a built-in example` | Minor for a compatible feature | `1.1.0` |
| `fix(viewer): keep focus after clearing a file`, or `perf:` | Patch | `1.0.1` |
| `feat(cli)!: replace an incompatible contract`, or a Conventional Commit with a terminal `BREAKING CHANGE:` footer | Major | `2.0.0` |
| `docs:`, `test:`, `chore:`, `ci:`, or an unrecognized title | No release signal | Build changes, no new candidate if this is the only signal |

Use the appropriate prefix in the squash commit or reviewed merge commit on `main`. A branch title or a non-first-parent commit does not determine the public build. The highest signal since the highest stable SemVer tag on current first-parent history wins; five feature commits do not produce five minor bumps. Unreachable, side-branch-only, and prerelease tags do not reset the base. An incomplete clone or missing stable baseline stops the build instead of guessing.

## Three separate values

- **Stable tag baseline**: a Git tag on the current line. This alone is not a signature or proof that GitHub published signed binaries.
- **Candidate version**: SemVer computed from the eligible commits. For example, `1.1.0` is a proposal when the highest signal is a compatible feature. Roadmap headings such as “V2” do not override the release contract.
- **Viewer build ID**: a traceable development identifier including the version basis, first-parent distance and source SHA, for example `1.1.0-dev.14.g75941bbc6492`. A docs-only or CI-only commit still gets a new build ID when Pages deploys. A build with no qualifying changes uses SemVer build metadata, e.g. `1.0.0+dev.1.gabcdef123456`.

The existing Pages workflow calculates this ID from its exact checkout, displays it in the online viewer footer and emits the public `version.json`. That file contains only repository build metadata. No locally opened file, passport verdict, signer claim, or secret is part of it. It adds no background request to the viewer. The Node package's private tooling version and the passport schema version are not the product's release version.

## Signed releases still have an approval gate

The planner never creates a Git tag, changes an existing release, publishes binaries, or allows a docs commit to become a signed version. Attestara's existing signed v1 workflow remains unchanged; it is intentionally pinned to v1.0.0 and cannot sign arbitrary candidates. To ship a future native release, extend that gate using an explicit reviewed release version, the candidate's exact source SHA, signed artifacts, regression checks and maintainer approval. Do not reuse v1 assets, weaken trust checks, or rewrite its tag.
