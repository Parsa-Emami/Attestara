# Next Passport improvements

The public site is a local-only viewer; the Go CLI runs separately. The sample deliberately shows a passing reported policy decision and an unverified signature assessment. Preserve this distinction in every phase.

| Order | Proposal | Acceptance evidence |
| --- | --- | --- |
| 1 | **One-click Passport example and evidence summary.** Load the existing bundled synthetic example from the Passport page. Show reported policy result, byte verification, and signer trust as independent states. | One action from `#passport`; the sample visibly says reported “pass” while both trust/verification remain unverified in the browser. Keyboard and 375px tests pass. No upload, persistence, or external request. |
| 2 | **Offline signature verification and independent trust configuration in the CLI.** Continue V2-02, then V2-03 for source and builder rules. Keep trusted sources and identities configurable outside the artifact. | Only verified signature, subject digest and configured identity yield respective checked results. Unknown, unsigned, mismatched or malformed data stays unverified or is rejected. Policy and trust never silently promote each other. |
| 3 | **Local comparison of two passports.** Compare artifact digests, reported decisions and evidence attributes without deciding which file is authoritative. Export a deterministic, allowlisted change summary. | Same file yields no changes; synthetic changed digest appears as an exact field diff; raw inputs never leave the browser. “Different” is not synonymous with “tampered” or “untrusted.” |
| 4 | **CI-friendly verification and independent onboarding.** Use CLI exit codes and a versioned JSON report first, with a GitHub adapter on top. Retain signed offline distribution and beginner documentation. | Same command on local and CI fixture gives equivalent results; independent clean-install reviewer reproduces a positive and a failed verification before the next signed stable release. |

The viewer source includes the one-click example and [local comparison](../release/USER_GUIDE.md#compare-two-passports). CLI signature work remains on the technical critical path. See the [V2 roadmap](ATTESTARA_V2.md) for release gates and status.
