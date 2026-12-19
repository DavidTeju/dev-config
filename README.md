# @davidteju/dev-config

Shared ESLint, Oxlint, Oxfmt, TypeScript, Vitest, and lint-staged configs for my projects.

Install from GitHub:

```bash
npm install --save-dev github:DavidTeju/dev-config
```

This repository also holds [`@davidteju/result`](packages/result/README.md), the runtime helpers
the lint rules point at (`panic`, `unchecked`, tagged errors). It installs from a GitHub release,
not with the command above.

## What's included

| Export path              | Description                                                                                         |
| ------------------------ | --------------------------------------------------------------------------------------------------- |
| `./eslint`               | `createConfig()`: the whole ESLint flat config, for Node, SvelteKit or Next.js                      |
| `./oxlint/fast`          | Syntax and style checks without a type checker                                                      |
| `./oxlint/typed`         | The fast checks plus TypeScript-aware rules                                                         |
| `./stylelint`            | `createConfig()`: Stylelint config that keeps colours, type, spacing and motion in token files      |
| `./oxfmt/base`           | Base Oxfmt config (tabs, single quotes, width 100)                                                  |
| `./oxfmt/svelte`         | Oxfmt config with Svelte and Tailwind formatting                                                    |
| `./oxfmt/nextjs`         | Oxfmt config with Tailwind formatting                                                               |
| `./tsconfig/node`        | TypeScript config for plain Node/backend services (NodeNext, ESM, strict)                           |
| `./tsconfig/node-native` | `node` preset for TypeScript that Node runs directly with type stripping (no build step)            |
| `./tsconfig/svelte`      | TypeScript config for SvelteKit                                                                     |
| `./tsconfig/nextjs`      | TypeScript config for Next.js                                                                       |
| `./vitest/node`          | Vitest config factory for plain Node/TS services (node env, 5 s `expect.poll`, `@` alias)           |
| `./vitest/nextjs`        | Vitest config factory for Next.js (jsdom + React, 5 s `expect.poll`, `@` alias)                     |
| `./vitest/poll-floor`    | `POLL_TIMEOUT_FLOOR_MS`, for a project with its own Vitest config to set `test.expect.poll.timeout` |
| `./lint-staged/node`     | lint-staged config for Node/TS services                                                             |
| `./lint-staged/svelte`   | lint-staged config for SvelteKit                                                                    |
| `./lint-staged/nextjs`   | lint-staged config for Next.js                                                                      |

## Local lint with Oxlint

Install `oxlint` in the consuming project. Choose one preset in a package script.
The typed preset also needs `oxlint-tsgolint`. The tested versions are Oxlint 1.97.0
and oxlint-tsgolint 7.0.2009.

```sh
oxlint -c node_modules/@davidteju/dev-config/oxlint/fast.json .
oxlint -c node_modules/@davidteju/dev-config/oxlint/typed.json .
```

Both check JavaScript, TypeScript and Svelte scripts. The fast preset matches the non-typed
ESLint policy (excluding Svelte templates and ESLint-only SonarJS rules listed below): native
correctness, TypeScript strictness (no `any`, no non-null assertions, no type casts outside
`unchecked.ts` and test helpers), import hygiene (`no-cycle`, `no-self-import`, `no-duplicates`),
magic numbers, complexity, unused bindings (prefix unused parameters with `_`), nested ternaries
(except in TypeScript CLI scripts), parameter reassignment and type-only imports. Through Oxlint
`jsPlugins`, it also runs Stylistic’s statement and class-member spacing rules,
`@vitest/eslint-plugin` (under the `vitest-eslint` alias), `no-only-tests`, `eslint-plugin-regexp`,
`eslint-plugin-n`, this package’s six non-typed custom rules (`no-ignored-error`, `no-throw`,
`no-fixed-sleep`, `poll-timeout-floor`, `no-elapsed-time-assertion`, `no-exact-timer-count`), and
an eight-rule deep-imported SonarJS plugin (`oxlint/sonarjs-plugin.mjs`: `no-invariant-returns`,
`no-nested-functions`, `no-nested-template-literals`, `no-os-command-from-path`,
`no-use-of-empty-return-value`, `publicly-writable-directories`, `super-linear-regex`,
`use-type-alias`) with the same overrides as ESLint (`no-nested-functions` relaxes in tests).
`@davidteju/no-throw` is enabled unconditionally in `fast.json` (with the same `panic.ts`, test,
and `scripts/` relaxations as ESLint). Rules that need type information
(`@davidteju/must-use-result`, typed SonarJS rules, typed `@davidteju/no-ignored-error` checks, and
typed `@typescript-eslint/*` rules) and Svelte component/template rules stay CI-only.

### ESLint-only SonarJS rules

The fast preset deep-imports only the eight untyped SonarJS error rules above (every untyped
SonarJS error rule that has fired in CI). Every other SonarJS rule enabled by `createConfig()` stays
ESLint-only for one of three reasons:

- **Untyped rules kept ESLint-only to stay within the ~10 s loaded local lint budget (106 rules):**
  - _Warning-only rules that have never bounced a PR and were the costliest part of app lint (2
    rules):_ `cognitive-complexity`, `no-duplicate-string`.
  - _Reaching-definitions dataflow over `CodePathAnalyzer` (2 rules, highest per-rule JS-plugin
    cost; never fired in CI):_ `no-dead-store`, `no-redundant-assignments`.
  - _4.2.3 JSX-only addition (1 rule, absent in `eslint-plugin-sonarjs` 4.2.2; never fired in CI):_
    `links-identical-texts-different-targets`.
  - _Other top-level untyped rules (79 rules; none have fired in CI; also note Oxlint's strict TS
    parser rejects `future-reserved-words` identifiers as syntax errors on `.ts` modules before
    rules run):_
    `block-scoped-var`, `call-argument-line`, `class-name`, `comma-or-logical-or-case`,
    `constructor-for-side-effects`, `content-length`, `content-security-policy`,
    `cookie-no-httponly`, `cors`, `csrf`, `dynamically-constructed-templates`,
    `encryption-secure-mode`, `file-permissions`, `file-uploads`, `fixme-tag`,
    `for-loop-increment-sign`, `function-inside-loop`, `future-reserved-words`,
    `hardcoded-secret-signatures`, `hashing`, `inconsistent-function-call`, `insecure-cookie`,
    `insecure-jwt-token`, `label-position`, `link-with-target-blank`, `max-switch-cases`,
    `misplaced-loop-counter`, `no-all-duplicated-branches`, `no-case-label-in-switch`,
    `no-clear-text-protocols`, `no-default-utility-imports`, `no-duplicated-branches`,
    `no-element-overwrite`, `no-empty-collection`, `no-equals-in-for-termination`,
    `no-floating-point-equality`, `no-global-this`, `no-gratuitous-expressions`,
    `no-hardcoded-ip`, `no-hardcoded-passwords`, `no-hardcoded-secrets`,
    `no-identical-conditions`, `no-identical-expressions`, `no-identical-functions`,
    `no-internal-api-use`, `no-inverted-boolean-check`, `no-labels`, `no-mime-sniff`,
    `no-nested-assignment`, `no-primitive-wrappers`, `no-redundant-boolean`, `no-redundant-jump`,
    `no-referrer-policy`, `no-same-line-conditional`, `no-session-cookies-on-static-assets`,
    `no-unenclosed-multiline-block`, `no-unthrown-error`, `no-unused-collection`,
    `no-useless-increment`, `no-weak-cipher`, `no-weak-keys`, `non-existent-operator`,
    `prefer-default-last`, `prefer-promise-shorthand`, `prefer-single-boolean-return`,
    `prefer-type-guard`, `prefer-while`, `production-debug`, `pseudo-random`,
    `public-static-readonly`, `redundant-type-aliases`, `session-regeneration`, `stateful-regex`,
    `strict-transport-security`, `todo-tag`, `unverified-certificate`, `unverified-hostname`,
    `updated-loop-counter`, `weak-ssl`.
  - _Test-scoped untyped rules (22 rules; under Oxlint's reused `sourceCode` wrapper these also
    require per-file `clearFileCaches()` resets for `eslint-plugin-sonarjs`'s file-import cache):_
    `async-test-assertions`, `hooks-before-test-cases`, `inverted-assertion-arguments`,
    `no-debug-commands-in-ui-tests`, `no-duplicate-parameterized-test-case`,
    `no-duplicate-test-title`, `no-empty-parameterized-test-dataset`, `no-empty-test-file`,
    `no-empty-test-title`, `no-forced-browser-interaction`, `no-incomplete-assertions`,
    `no-interpolation-in-inline-snapshots`, `no-same-argument-assert`, `no-trivial-assertions`,
    `parameterized-tests`, `prefer-specific-assertions`, `stable-tests`,
    `synchronous-suite-callback`, `test-check-exception`,
    `testing-library-prefer-query-by-disappearance`, `testing-library-query-assertion`,
    `vitest-mock-at-module-scope`.
- **Typed rules (`meta.docs.requiresTypeChecking: true`, 34 rules — require TypeScript type
  information):**
  - _Top-level (29 rules):_ `anchor-precedence`, `arguments-order`, `array-callback-without-return`,
    `bitwise-operators`, `concise-regex`, `disabled-auto-escaping`, `dompurify-unsafe-config`,
    `empty-string-repetition`, `existing-groups`, `index-of-compare-to-positive-number`,
    `no-alphabetical-sort`, `no-associative-arrays`, `no-collection-size-mischeck`,
    `no-empty-after-reluctant`, `no-ignored-return`, `no-in-misuse`,
    `no-misleading-array-reverse`, `no-redundant-optional`, `no-selector-parameter`,
    `no-small-switch`, `no-try-promise`, `no-undefined-argument`, `no-useless-intersection`,
    `post-message`, `prefer-regexp-exec`, `reduce-initial-value`, `regex-complexity`, `slow-regex`,
    `sql-queries`.
  - _Test-scoped (2 rules):_ `no-incompatible-assertion-types`, `synchronous-exception-assertions`.
  - _Browser-only (1 rule, active under `framework: 'svelte'` or `'nextjs'`):_
    `disabled-resource-integrity`.
  - _React/JSX (2 rules, active under `framework: 'nextjs'`):_ `jsx-no-leaked-render`,
    `prefer-read-only-props`.
- **React/JSX untyped rules (4 rules, active only under `framework: 'nextjs'`):**
  `no-hook-setter-in-body`, `no-uniq-key`, `no-useless-react-setstate`, `object-alt-content`.

### Consumers

Every DavidTeju project depends on `@davidteju/dev-config`: `angel-checkin`, `bedroom-planner`,
`claude-inspector`, `deep-research-graph`, `flight-statistics`, `ethno-party`, `knowledge-graph`,
`mini-rube`, `peronal_budget_tracking`, `todoist-notion-sync`, `undocu_info`, `sf-housing-search`,
and `weekday-meals` track `github:DavidTeju/dev-config` unpinned (picking up releases on their next
`npm install` or lockfile update), while `ori-mobile` pins a release tag. Only `ori-mobile` extends
`./oxlint/fast` and `./oxlint/typed`. ESLint-only consumers are unaffected by the SonarJS entries
moving to the fast preset, though `eslint/config.mjs` still takes some rule options from `fast.json`.

Use the typed preset directly with `-c` as shown. If you extend it, set
`options.typeAware` in your root config too. Use a project with `strictNullChecks` enabled.
The typed preset covers the built-in type-aware `@typescript-eslint/*` rules from `createConfig()`
(dropped promises, awaiting non-promises, unsafe `any` flows, unnecessary type assertions and
conditions, missing switch cases, deprecated symbols, `require-await`, `only-throw-error`,
`prefer-promise-reject-errors`, `restrict-plus-operands`, nullish coalescing, optional chaining,
and misused promises), with the same severities and test-file relaxations as ESLint. It leaves
intentional `void` discards, spreads and default assignments to the full lint policy. The preset
repeats the plugin list because an extending config otherwise brings back Oxlint's default plugins.

Keep compiler checks and full ESLint in CI. The typed backend does not cover Svelte
component scripts or templates in the tested versions. Plain `.ts` and `.svelte.ts`
modules do receive type-aware checks.

## Node / backend services

For plain Node + TypeScript services (no framework), compose the base pieces:

```jsonc
// tsconfig.json
{
	"extends": "@davidteju/dev-config/tsconfig/node",
	"compilerOptions": { "outDir": "dist", "rootDir": "." },
	"include": ["src", "bin", "test"]
}
```

```js
// eslint.config.mjs — the base factory is framework-less; omit `framework`.
// Type-aware rules are on by default; pass `{ typeChecked: false }` only where type information is unavailable.
import { createConfig } from '@davidteju/dev-config/eslint';
export default await createConfig();
```

```js
// oxfmt.config.ts
export { default } from '@davidteju/dev-config/oxfmt/base';
```

```js
// vitest.config.mjs
import { createVitestConfig } from '@davidteju/dev-config/vitest/node';
export default createVitestConfig({ rootDir: import.meta.dirname });
```

```js
// lint-staged.config.mjs
export { default } from '@davidteju/dev-config/lint-staged/node';
```

> The `node` tsconfig assumes ESM (`verbatimModuleSyntax`) — set `"type": "module"` in
> `package.json`. It intentionally omits `outDir`/`rootDir` (paths in an extended base
> resolve relative to the base file, not your project) so set those in your own tsconfig.

### Running TypeScript directly with Node

For scripts and CLIs that Node runs as `.ts` with its built-in type stripping (Node 23.6+,
no `tsc` build), extend `node-native` instead. It adds `noEmit`, `allowImportingTsExtensions`
(so imports name the real `.ts` file) and `erasableSyntaxOnly` (rejects enums, namespaces and
parameter properties, which type stripping cannot run), and turns off emit-only options.
`tsc` becomes a type checker only.

```jsonc
// tsconfig.json
{
	"extends": "@davidteju/dev-config/tsconfig/node-native",
	"include": ["*.ts"]
}
```

Keep projects that compile with `tsc` and an `outDir` on `node`:
`allowImportingTsExtensions` requires `noEmit`.

## ESLint

All ESLint configs use the [flat config](https://eslint.org/docs/latest/use/configure/configuration-files) format (ESLint 9+).

`createConfig(options)` returns the whole config array:

- `framework`: `'svelte'` or `'nextjs'`; omit it for plain Node.
- `typeChecked` (default `true`): type-aware rules. Pass `false` only where type information is unavailable.
- `svelteConfig`: the project's imported `svelte.config.js` (SvelteKit only).
- `aws` (default `false`): enable AWS CDK SonarJS rules (`sonarjs/aws-*`).

```js
// eslint.config.js (SvelteKit)
import { createConfig } from '@davidteju/dev-config/eslint';
import svelteConfig from './svelte.config.js';

export default await createConfig({ framework: 'svelte', svelteConfig });
```

```js
import { createConfig } from '@davidteju/dev-config/eslint';
// eslint.config.mjs (Next.js)
import { globalIgnores } from 'eslint/config';

export default [
	...(await createConfig({ framework: 'nextjs' })),
	globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts'])
];
```

### What the ESLint configs enforce

**All source files:**

- Formatting runs separately through Oxfmt. `eslint-config-prettier` only disables conflicting layout rules; it does not run Prettier.
- **Blank lines the formatter will not add** (`@stylistic/padding-line-between-statements`, autofixable): one after each `if` (except between consecutive `if`s), one before each `return`, and separation around function, class, interface, type, and export declarations. `@stylistic/lines-between-class-members` separates constructors and methods from adjacent members. Related fields and class-method overload signatures stay together. The Svelte preset applies the same statement options inside module and instance scripts through `@davidteju/svelte-script-padding`
- TypeScript strictness: no `any`, consistent type imports, no non-null assertions
- **No type casts** (`consistent-type-assertions: never`; `as const` is allowed). Narrow with a real check instead: `typeof`, `instanceof`, a type guard, or a zod schema for data from outside.
- **No `throw`** (`@davidteju/no-throw`). Return a [neverthrow](https://github.com/supermacro/neverthrow) `Result` for a failure the caller can act on; call `panic()` for a bug.
- **`@davidteju/must-use-result`** reports a neverthrow `Result` that is computed and dropped, like Rust's `#[must_use]`. `void result` discards one on purpose; an unawaited `ResultAsync` is reported by `no-floating-promises`. It does nothing in a project that does not load neverthrow.
- **`@davidteju/no-ignored-error`** reports an error that is caught and dropped: a `catch {}`, `.catch(() => …)` or `.then(…, () => …)` handler that never reads its error and, with type information, the same in neverthrow's `orElse`, `match`, `mapErr`, `orTee` and the error mappers of `fromPromise`/`fromThrowable`. It bans `unwrapOr` on a `Result` unless `.orTee(report)` comes right before it, so every fallback reports the error it replaces: `result.orTee(report).unwrapOr(fallback)`. A `_`-prefixed parameter counts as unread. When a failure is an expected answer (a missing file, a line that is not JSON), return it as a value instead of an error.
- Both rules need type information, which is on by default (`typeChecked: true`). With `typeChecked: false` the throw ban is off too, because a dropped Result could not be caught.
- **Escape hatches, one file each**, so every use is greppable: a file named `unchecked.ts` may cast, and a file named `panic.ts` may throw. [`@davidteju/result`](packages/result/README.md) ships both, with tagged error values and the neverthrow helpers that make the bans livable.
- Code quality: complexity cap (15), no nested ternaries, no param reassignment
- Security: no `eval` / `implied-eval`

**Test files** get relaxed rules (`**/*.{test,spec}.{ts,tsx}`, `**/__tests__/**`, `**/benchmark/**`):

- Allows `any`, type casts, `throw`, non-null assertions, `console`, and raw `Date` usage

**Test helpers**, any other file in a `test/`, `tests/` or `e2e/` folder at the project root or a `test/` or `tests/` folder in `src/` (fakes, fixtures, support code), may cast and `throw`. Everything else stays as in product code, including `must-use-result`: a helper that drops a Result hides a failure in every test that calls it. A folder deeper in `src` named `test`, such as a route, is product code.

**Tests wait on conditions, not the clock** (this package's own rules, on in test files):

- `@davidteju/no-fixed-sleep`: no `new Promise((r) => setTimeout(r, ms))`, `sleep`/`wait`/`pause`/`delay(ms)` helpers, `setTimeout(ms)` from `node:timers/promises`, `scheduler.wait(ms)` or Playwright's `waitForTimeout`. A zero delay (one turn of the event loop) and a watchdog that resolves with a value are allowed.
- `@davidteju/poll-timeout-floor`: `expect.poll` and `vi.waitFor` get at least 5 s (`POLL_TIMEOUT_FLOOR_MS` in `vitest/poll-floor.mjs`). The shared Vitest configs make 5 s `expect.poll`'s default; a project with its own Vitest config (a SvelteKit app, say) sets `test.expect: { poll: { timeout: POLL_TIMEOUT_FLOOR_MS } }` from `./vitest/poll-floor`. A bare `vi.waitFor` or `vi.waitUntil`, which Vitest leaves at 1 s, is reported and `--fix` adds `{ timeout: 5000 }`.
- `@davidteju/no-elapsed-time-assertion`: no asserting on `Date.now() - started` or `performance.now()` deltas. A timestamp in the past (`Date.now() - HOUR_MS`) is fine.
- `@davidteju/no-exact-timer-count`: no `expect(vi.getTimerCount()).toBe(n)` for n other than 0.

Each message names the fix: fake timers (`vi.useFakeTimers()`, then `await vi.advanceTimersByTimeAsync(ms)`) for time the code measures, or waiting on the condition the test asserts.

**Vitest rules** for test files (`@vitest/eslint-plugin` is bundled with `@davidteju/dev-config`, and also runs in `oxlint/fast.json` under the `vitest-eslint` plugin alias):

- `vitest/no-conditional-in-test`: bans `if` statements inside test bodies
- `vitest/no-conditional-expect`: bans conditional `expect()` calls
- `vitest/expect-expect`: a test asserts something
- `vitest/no-disabled-tests`: bans skipped tests (`.skip`, `xit`)

**Scripts** get relaxed rules in `scripts/**/*.ts` (CLI tooling, build scripts), including allowing `throw`.

Run `npm test` to check the rules against the fixtures in `test/fixtures/project`.

## Stylelint

`createConfig({ tokenFiles, families })` returns a Stylelint config that keeps design values in
token files. In every other file, a colour, font size, weight, line height, letter-spacing,
margin, padding, gap, radius, shadow, z-index, opacity or duration must be a `var()` of a token,
and the token must exist. Widths, heights, positions and flex values stay free, as do zero in any
unit, `transparent`, `currentColor`, `inherit`, an opacity of `0` or `1`, and a mask's colour stops
(a mask reads only alpha). It reads CSS files
and the `<style>` blocks of Svelte, Vue and HTML files.

It also catches a raw value hidden from that check: a single number, length or duration as a
`var()` fallback (`var(--space-2, 7px)`), a colour as a fallback, colour channels written around a
token (`rgb(0 0 0 / var(--alpha))`), and a raw colour in a component's own custom property. It
does not check a component's custom properties for other raw values, a fallback that is a
keyword or expression, or a declaration that mixes a raw value with a token that has no value it
can read (`padding: var(--runtime) 7px`).

- `tokenFiles`: globs of the files that define the tokens. Only these may hold raw values.
- `families` (default: all): `color`, `typography`, `spacing`, `radius`, `elevation`, `layers`,
  `opacity`, `motion`. A project moving onto tokens turns them on one at a time and drops the
  option once every family is on.

```js
// stylelint.config.mjs (SvelteKit)
import { createConfig } from '@davidteju/dev-config/stylelint';

export default createConfig({ tokenFiles: ['src/app.css', 'src/tokens.css'] });
```

A raw value that must stay needs a disable comment with its reason, or the disable itself is
reported:

```css
/* stylelint-disable-next-line value-type-custom-property-required-list -- matches iOS's native control */
font-size: 17px;
```

A custom property that script sets at run time (a Svelte `style:--x` directive, or
`style.setProperty`) is unknown to the linter. Register it in a token file with
`@property --x { syntax: '*'; inherits: true; }`, which behaves like an unregistered property.

Every `tokenFiles` entry must match a file; a missing one stops Stylelint with a configuration
error. Run it with `stylelint "src/**/*.{css,svelte}"`. Stylelint's VS Code extension also needs
`"stylelint.validate": ["css", "svelte"]`. The token rule is experimental in Stylelint 18.1,
which is why the peer is pinned to that minor.

## Oxfmt

Install `oxfmt@0.79.0` and select a shared preset in `oxfmt.config.ts`:

```js
// Plain Node: use /base. SvelteKit: /svelte. Next.js: /nextjs.
export { default } from '@davidteju/dev-config/oxfmt/svelte';
```

All presets use tabs, single quotes and a 100-character print width. Import sorting is
enabled (`builtin`, `external`, `internal`/`subpath`, `parent`, `sibling`/`index`, ascending,
case-insensitive, with no blank lines between groups) and owned by Oxfmt rather than ESLint;
`package.json` key sorting remains disabled. Svelte and Next.js enable Tailwind class sorting;
Svelte also enables component formatting and uses no trailing commas. Svelte formatting
requires the consuming project's `svelte` package (including `svelte/compiler`).

Use `oxfmt --check .` in lint/CI and `oxfmt --write .` to format. Keep ESLint as a
separate lint step: it enforces type-aware rules, Svelte template rules and blank lines.
The shared lint-staged presets run both where appropriate.

To migrate, replace the Prettier preset import and scripts, remove `prettier`,
`prettier-plugin-svelte` and `prettier-plugin-tailwindcss`, and move `.prettierignore`
entries into `ignorePatterns` in the new config. Delete the old formatter config and
ignore file. Oxfmt respects `.gitignore` and skips generated lockfiles; they are not
part of the formatting check. Run `oxfmt --write .` once and review the formatting diff.

Compose project-specific exclusions without copying shared formatting defaults:

```js
import base from '@davidteju/dev-config/oxfmt/base';

export default { ...base, ignorePatterns: ['generated'] };
```

## TypeScript

Every preset is `strict` plus `noUncheckedIndexedAccess` (an indexed read may be `undefined`) and `exactOptionalPropertyTypes` (an optional property is left out, never set to `undefined`; write `label?: string | undefined` where `undefined` is a value the field really takes).

```jsonc
// tsconfig.json (Next.js)
{
	"extends": "@davidteju/dev-config/tsconfig/nextjs",
	"compilerOptions": {
		"paths": { "@/*": ["./src/*"] }
	},
	"include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
	"exclude": ["node_modules"]
}
```

```jsonc
// tsconfig.json (SvelteKit)
{
	"extends": "@davidteju/dev-config/tsconfig/svelte"
}
```

> **Note:** `paths` must be defined in the consuming project's tsconfig, not the shared one, because TypeScript resolves paths relative to the tsconfig file location.

## Vitest

```ts
import { createVitestConfig } from '@davidteju/dev-config/vitest/nextjs';
// vitest.config.mts
import { defineConfig } from 'vitest/config';

export default defineConfig(
	createVitestConfig({
		rootDir: import.meta.dirname,
		setupFiles: ['./src/test/setup.ts'],
		env: { DATABASE_URL: 'postgres://localhost/test' }
	})
);
```

The factory sets up jsdom, `@vitejs/plugin-react`, `@` path alias to `src/`, v8 coverage, and scopes test discovery to `src/**/*.{test,spec}.{ts,tsx}`.

## lint-staged

```js
// lint-staged.config.mjs (Next.js)
export { default } from '@davidteju/dev-config/lint-staged/nextjs';

// lint-staged.config.mjs (SvelteKit: also runs Stylelint on .svelte and .css files, so the
// project needs stylelint and a stylelint.config.mjs)
export { default } from '@davidteju/dev-config/lint-staged/svelte';
```

## Peer dependencies

Required: `eslint`, `oxfmt@0.79.0`, `typescript`

Optional (install only what your framework needs):

| Peer                    | Used by                                                     |
| ----------------------- | ----------------------------------------------------------- |
| `eslint-config-next`    | `createConfig({ framework: 'nextjs' })`                     |
| `vitest`                | `vitest/nextjs`                                             |
| `@vitest/eslint-plugin` | Vitest rules in `createConfig()`                            |
| `eslint-plugin-svelte`  | `createConfig({ framework: 'svelte' })`                     |
| `neverthrow`            | `@davidteju/must-use-result` (projects that return Results) |
| `stylelint` (`~18.1.0`) | `stylelint` and the SvelteKit lint-staged preset            |

## License

MIT
