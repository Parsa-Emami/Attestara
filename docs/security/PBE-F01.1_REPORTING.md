# PBE-F01.1 — Security reporting preflight

Run 46246260318 failed only after build, browser, clone, packaging and dependency audit succeeded. The final live private-reporting check failed. Historical activation in October is not present-day proof. The connector cannot access the administration endpoint; no setting has been changed.

The preflight now checks the same live endpoint before building the locked Go toolchain. The CLI retries bounded transient responses, reports the HTTP status without secrets, and distinguishes disabled (exit 2) from unavailable (exit 1). The original final release-gate check remains mandatory. A disabled setting must be enabled by the owner; denied, invalid or unavailable responses never grant acceptance. No published release is changed.

Verify both the new preflight and full release gate on the new HEAD; independently verify the private advisory form without submitting a dummy report.
