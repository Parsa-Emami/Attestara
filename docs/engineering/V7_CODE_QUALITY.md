# V7 code quality: Attestara runtime configuration

## Scope and contract

The browser startup now derives its TypeScript `Runtime` type from the checked validator's return contract instead of asserting an independently maintained shape. The validator accepts unknown input, requires all and only the four declared fields, validates without coercing types, and freezes a newly created projection. The accepted values for the same-origin path, disabled engine integration and byte bounds have not changed. Invalid documents still take the existing "Workspace unavailable" path; nothing here changes trust, signature, package, or release semantics.

Run `node --test tests/web/runtime-config-boundary.test.mjs` for the focused regressions. Run `npm run check` for the existing web checks, and `npm run test:browser` after installing Chromium. The `contracts`, `web`, `runtime`, and `pages` workflows cover different surfaces; a passing check does not certify independent acceptance or deployment. Findings below distinguish this change from existing project practice.

| Item | Evidence or next action |
| --- | --- |
| CQ-01 Naming | Descriptive field contract and validator naming, scoped to startup. |
| CQ-02 Unused code | Removed the duplicated local shape and cast; repo-wide dead-code scan not run. |
| CQ-03 Duplication | One type authority for startup and validation; other runtime documents not migrated. |
| CQ-04 Responsibilities | Startup handles fetching/rendering; validator owns shape, values and projection. |
| CQ-05 Exceptions | Explicit validation failures preserve the existing user-facing startup fallback. |
| CQ-06 Validation | Required own fields, unknown fields, strict types, path and preview limit are covered. |
| CQ-07 Contracts | Documented four-field projection with a frozen output. |
| CQ-08 Types | Checked JSDoc in the JS module, inferred return type in the TypeScript consumer. |
| CQ-09 Static analysis | Existing TypeScript typecheck and Go vet run at their respective gates. |
| CQ-10 Formatter/linter | No new formatter or lint gate added; check patch whitespace and keep existing style. |
| CQ-11 Cycles | Validator remains dependency-free. No whole-repo dependency-cycle audit claimed. |
| CQ-12 Complex behavior | This note records the boundary and behavior preservation. |
| CQ-13 Debt | Revisit untyped browser modules separately; avoid a blanket JS-to-TS migration. |
| CQ-14 Compatibility | Browser/Pages CI is separate; no new native OS support is implied. |
| CQ-15 Regression refactor | Positive, edge, wrong-type and shape fixtures accompany the patch. |
| CQ-16 Dependencies | Zero dependency/lockfile changes. |
| CQ-17 Failure paths | Explicit unknown, missing, unsupported and out-of-bounds input cases. |
| CQ-18 Independent review | Still required; author tests and automated CI are not independent code review. |
