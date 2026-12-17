import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import prettierConfig from 'eslint-config-prettier';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import importX from 'eslint-plugin-import-x';
import n from 'eslint-plugin-n';
import noOnlyTests from 'eslint-plugin-no-only-tests';
import regexp from 'eslint-plugin-regexp';
import sonarjs from 'eslint-plugin-sonarjs';
import unusedImports from 'eslint-plugin-unused-imports';
import globals from 'globals';
import ts from 'typescript-eslint';
import fast from '../oxlint/fast.json' with { type: 'json' };
import { mustUseResult } from './rules/must-use-result.mjs';
import { noElapsedTimeAssertion } from './rules/no-elapsed-time-assertion.mjs';
import { noExactTimerCount } from './rules/no-exact-timer-count.mjs';
import { noFixedSleep } from './rules/no-fixed-sleep.mjs';
import { noIgnoredError } from './rules/no-ignored-error.mjs';
import { noThrow } from './rules/no-throw.mjs';
import { pollTimeoutFloor } from './rules/poll-timeout-floor.mjs';
import { svelteScriptPadding } from './rules/svelte-script-padding.mjs';
import { loadVitestPlugin } from './vitest-plugin.mjs';

const statementPadding = fast.rules['@stylistic/padding-line-between-statements'];

const recommendedSonarRules = sonarjs.configs.recommended.rules ?? {};

const disablePresentSonarRules = (rules) =>
	Object.fromEntries(
		rules.filter((rule) => rule in recommendedSonarRules).map((rule) => [rule, 'off'])
	);

const restorePresentSonarRules = (rules) =>
	Object.fromEntries(
		rules
			.filter((rule) => rule in recommendedSonarRules)
			.map((rule) => [rule, recommendedSonarRules[rule]])
	);

/** AWS CDK rules in sonarjs/recommended — off by default; repos using aws-cdk-lib can opt in. */
const disabledSonarAwsRules = disablePresentSonarRules(
	Object.keys(recommendedSonarRules).filter((rule) => rule.startsWith('sonarjs/aws-'))
);

/**
 * SonarJS rules duplicated by tsc (strict: true), ESLint/@typescript-eslint/@davidteju/Oxlint,
 * eslint-plugin-regexp, vitest/*, no-only-tests, or unused-imports/*.
 */
const disabledSonarDuplicateRules = disablePresentSonarRules([
	// Duplicated by tsc (strict: true)
	'sonarjs/argument-type',
	'sonarjs/different-types-comparison',
	'sonarjs/function-return-type',
	'sonarjs/in-operator-type-error',
	'sonarjs/new-operator-misuse',
	'sonarjs/no-extra-arguments',
	'sonarjs/no-implicit-global',
	'sonarjs/no-literal-call',
	'sonarjs/null-dereference',
	'sonarjs/updated-const-var',
	// Duplicated by ESLint / @typescript-eslint / @davidteju / vitest / no-only-tests / unused-imports
	'sonarjs/assertions-in-tests',
	'sonarjs/assertions-in-test-cases',
	'sonarjs/code-eval',
	'sonarjs/deprecation',
	'sonarjs/explicit-test-skip',
	'sonarjs/generator-without-yield',
	'sonarjs/no-array-delete',
	// S7059 calls isThenable on every CallExpression across the codebase; unhandled async calls in
	// constructors are already caught by @typescript-eslint/no-floating-promises.
	'sonarjs/no-async-constructor',
	'sonarjs/no-delete-var',
	'sonarjs/no-duplicate-in-composite',
	'sonarjs/no-exclusive-tests',
	'sonarjs/no-fallthrough',
	'sonarjs/no-fixed-wait-in-tests',
	'sonarjs/no-globals-shadowing',
	'sonarjs/no-ignored-exceptions',
	'sonarjs/no-nested-conditional',
	'sonarjs/no-parameter-reassignment',
	'sonarjs/no-skipped-tests',
	'sonarjs/no-unused-vars',
	'sonarjs/no-useless-catch',
	'sonarjs/unused-import',
	// Duplicated by eslint-plugin-regexp / Oxlint regexp/*
	'sonarjs/duplicates-in-character-class',
	'sonarjs/no-control-regex',
	'sonarjs/no-empty-alternatives',
	'sonarjs/no-empty-character-class',
	'sonarjs/no-empty-group',
	'sonarjs/no-invalid-regexp',
	'sonarjs/no-misleading-character-class',
	'sonarjs/no-regex-spaces',
	'sonarjs/single-char-in-character-classes',
	'sonarjs/single-character-alternation',
	'sonarjs/unused-named-groups'
]);

/** Framework, library, and test-runner rules outside this stack. */
const disabledSonarUnusedStackRules = disablePresentSonarRules([
	// Mocha, Chai, Cypress
	'sonarjs/chai-determinate-assertion',
	'sonarjs/disabled-timeout',
	'sonarjs/no-code-after-done',
	'sonarjs/prefer-cypress-should',
	// Angular, Vue
	'sonarjs/no-angular-bypass-sanitization',
	'sonarjs/no-mutate-reactive-state-in-updated-hook',
	'sonarjs/no-vue-bypass-sanitization',
	'sonarjs/no-vue-class-component',
	'sonarjs/no-vue-mixins',
	// Lodash, Underscore, Axios, jQuery
	'sonarjs/avoid-mutating-nested-properties-of-shallow-clones',
	'sonarjs/memoize-cache-key',
	'sonarjs/no-debounce-throttle-in-render',
	'sonarjs/prefer-native-axios-alternative',
	'sonarjs/prefer-native-jquery-alternative',
	'sonarjs/prefer-native-lodash-alternative',
	// Express, XML, blockchain, JSX layout tables
	'sonarjs/no-table-as-layout',
	'sonarjs/review-blockchain-mnemonic',
	'sonarjs/table-header',
	'sonarjs/table-header-reference',
	'sonarjs/x-powered-by',
	'sonarjs/xml-parser-xxe'
]);

/** React / JSX SonarJS rules — kept active only when framework === 'nextjs'. */
const disabledSonarReactRules = disablePresentSonarRules([
	'sonarjs/jsx-no-leaked-render',
	'sonarjs/no-hook-setter-in-body',
	'sonarjs/no-uniq-key',
	'sonarjs/no-useless-react-setstate',
	'sonarjs/object-alt-content',
	'sonarjs/prefer-read-only-props'
]);

/** Browser-only SonarJS rules — kept active only for browser frameworks (svelte, nextjs). */
const disabledSonarBrowserOnlyRules = disablePresentSonarRules([
	'sonarjs/disabled-resource-integrity'
]);

/**
 * Test-only SonarJS rules — turned off on non-test source files and restored on testFilePatterns
 * so product code does not pay for assertion/suite AST scans.
 */
const sonarTestOnlyRuleNames = [
	'sonarjs/async-test-assertions',
	'sonarjs/composite-assertions',
	'sonarjs/hooks-before-test-cases',
	'sonarjs/inverted-assertion-arguments',
	'sonarjs/no-debug-commands-in-ui-tests',
	'sonarjs/no-duplicate-parameterized-test-case',
	'sonarjs/no-duplicate-test-title',
	'sonarjs/no-empty-parameterized-test-dataset',
	'sonarjs/no-empty-test-file',
	'sonarjs/no-empty-test-title',
	'sonarjs/no-forced-browser-interaction',
	'sonarjs/no-incompatible-assertion-types',
	'sonarjs/no-incomplete-assertions',
	'sonarjs/no-interpolation-in-inline-snapshots',
	'sonarjs/no-mixed-completion-style',
	'sonarjs/no-networkidle-wait',
	'sonarjs/no-same-argument-assert',
	'sonarjs/no-trivial-assertions',
	'sonarjs/parameterized-tests',
	'sonarjs/prefer-specific-assertions',
	'sonarjs/stable-tests',
	'sonarjs/synchronous-exception-assertions',
	'sonarjs/synchronous-suite-callback',
	'sonarjs/test-check-exception',
	'sonarjs/testing-library-prefer-query-by-disappearance',
	'sonarjs/testing-library-query-assertion',
	'sonarjs/vitest-mock-at-module-scope'
];
const disabledSonarTestOnlyRules = disablePresentSonarRules(sonarTestOnlyRuleNames);
const enabledSonarTestOnlyRules = restorePresentSonarRules(sonarTestOnlyRuleNames);

/** Glob patterns that identify test and benchmark files. */
const testFilePatterns = [
	'**/__tests__/**/*.{ts,tsx}',
	'**/*.{test,spec}.{ts,tsx}',
	'**/benchmark/**/*.{ts,tsx}'
];

/**
 * Helpers that only tests import (fakes, fixtures, support code): anything in a `test/`,
 * `tests/` or `e2e/` folder at the project root, or a `test/` or `tests/` folder in `src/`.
 * They may throw and cast; they still may not drop a Result, which would hide a failure in every
 * test that uses them. Anchored so a route or folder deeper in `src` that happens to be named
 * `test` stays product code.
 */
const testHelperPatterns = ['{test,tests,e2e}/**/*.{ts,tsx}', 'src/{test,tests}/**/*.{ts,tsx}'];

/**
 * The only files allowed to cast (`unchecked.ts`) or throw (`panic.ts`). Keeping each escape
 * hatch in one named file makes every use of it greppable, like Rust's `unsafe` and `panic!`.
 */
const uncheckedFilePatterns = ['**/unchecked.{ts,tsx}'];
const panicFilePatterns = ['**/panic.{ts,tsx,js,mjs}'];

/** This package's own rules. */
const ownPlugin = {
	rules: {
		'must-use-result': mustUseResult,
		'no-ignored-error': noIgnoredError,
		'svelte-script-padding': svelteScriptPadding,
		'no-throw': noThrow,
		'no-fixed-sleep': noFixedSleep,
		'poll-timeout-floor': pollTimeoutFloor,
		'no-elapsed-time-assertion': noElapsedTimeAssertion,
		'no-exact-timer-count': noExactTimerCount
	}
};

/**
 * Build Svelte-specific config objects.
 * Extracted to keep createConfig readable.
 */
function buildSvelteConfigs(svelte, svelteConf) {
	return [
		...svelte.configs.recommended,
		{
			languageOptions: {
				globals: {
					...globals.browser,
					...globals.node
				}
			}
		},
		{
			files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
			languageOptions: {
				parserOptions: {
					extraFileExtensions: ['.svelte'],
					parser: ts.parser,
					...(svelteConf ? { svelteConfig: svelteConf } : {})
				}
			}
		},
		{
			// SvelteKit virtual modules ($app/*, $env/*, $service-worker) can't be resolved
			// by any ESLint import resolver — they're provided by Vite at build time.
			settings: {
				'import-x/ignore': ['\\$app', '\\$env', '\\$service-worker']
			},
			rules: {
				'import-x/no-unresolved': [
					'error',
					{ ignore: ['^\\$app/', '^\\$env/', '^\\$service-worker'] }
				]
			}
		}
	];
}

/**
 * Creates a complete ESLint flat config array.
 *
 * @param {object} [options]
 * @param {'svelte' | 'nextjs'} [options.framework] - Framework-specific config
 * @param {boolean} [options.typeChecked=true] - Type-aware rules, including the throw ban and
 *   must-use-result. Pass false only where type information is unavailable.
 * @param {object} [options.svelteConfig] - Imported svelte.config.js (Svelte only)
 * @param {boolean} [options.aws=false] - Enable AWS CDK SonarJS rules (off by default)
 * @returns {Promise<import('typescript-eslint').ConfigArray>}
 */
export async function createConfig(options = {}) {
	const { framework, typeChecked = true, svelteConfig: svelteConf, aws = false } = options;

	// --- Validation ---
	if (svelteConf && framework !== 'svelte') {
		throw new Error(
			'svelteConfig option requires framework: "svelte". ' +
				'Either add framework: "svelte" or remove svelteConfig.'
		);
	}

	const config = [];

	// === 1. Base plugin configs (always) ===
	config.push(
		js.configs.recommended,
		...(typeChecked ? ts.configs.recommendedTypeChecked : ts.configs.recommended),
		regexp.configs['flat/recommended'],
		sonarjs.configs.recommended,
		importX.flatConfigs.recommended,
		importX.flatConfigs.typescript,
		n.configs['flat/recommended'],
		// Tune n plugin for our stack
		{
			settings: {
				node: { version: '>=24.0.0' }
			},
			rules: {
				// Redundant with import-x/no-unresolved + TypeScript resolver
				'n/no-missing-import': 'off',
				'n/no-missing-require': 'off',
				// Full-stack projects serve browser code; browser globals (localStorage,
				// fetch, crypto) are not Node builtins and will always false-positive.
				'n/no-unsupported-features/node-builtins': 'off'
			}
		},
		prettierConfig
	);

	// === 2. Framework configs (conditional, dynamically imported) ===
	if (framework === 'svelte') {
		let svelte;
		try {
			svelte = (await import('eslint-plugin-svelte')).default;
		} catch {
			throw new Error(
				'framework: "svelte" requires eslint-plugin-svelte.\n' +
					'Install it: npm install -D eslint-plugin-svelte'
			);
		}
		config.push(...buildSvelteConfigs(svelte, svelteConf));
	} else if (framework === 'nextjs') {
		let nextVitals, nextTs;
		try {
			[nextVitals, nextTs] = await Promise.all([
				import('eslint-config-next/core-web-vitals'),
				import('eslint-config-next/typescript')
			]);
		} catch {
			throw new Error(
				'framework: "nextjs" requires eslint-config-next.\n' +
					'Install it: npm install -D eslint-config-next'
			);
		}
		config.push(
			...(Array.isArray(nextVitals.default) ? nextVitals.default : [nextVitals.default]),
			...(Array.isArray(nextTs.default) ? nextTs.default : [nextTs.default])
		);
	}

	// === 3. Type-checked parser options ===
	if (typeChecked) {
		config.push({
			languageOptions: {
				parserOptions: {
					projectService: true
				}
			}
		});
	}

	// === 4. Strict rules (always) ===
	config.push({
		plugins: {
			'unused-imports': unusedImports,
			'@davidteju': ownPlugin,
			'@stylistic': stylistic
		},
		settings: {
			'import-x/resolver-next': [createTypeScriptImportResolver()]
		},
		rules: {
			// Separate declarations and methods; keep related fields and overload signatures together.
			'@stylistic/padding-line-between-statements': statementPadding,

			'@stylistic/lines-between-class-members':
				fast.rules['@stylistic/lines-between-class-members'],

			// Import hygiene (import sorting is owned by Oxfmt via sortImports)
			'import-x/no-cycle': ['error', { maxDepth: 5 }],
			'import-x/no-self-import': 'error',
			'import-x/no-useless-path-segments': 'error',

			// Unused imports (auto-fixable) + unused vars
			'@typescript-eslint/no-unused-vars': 'off',
			'unused-imports/no-unused-imports': 'error',
			'unused-imports/no-unused-vars': fast.rules['no-unused-vars'],

			// SonarJS tuning (recommended rules are already on via base config)
			...(aws ? {} : disabledSonarAwsRules),
			...disabledSonarDuplicateRules,
			...disabledSonarUnusedStackRules,
			...(framework === 'nextjs' ? {} : disabledSonarReactRules),
			...(framework === 'svelte' || framework === 'nextjs' ? {} : disabledSonarBrowserOnlyRules),
			...disabledSonarTestOnlyRules,
			'sonarjs/cognitive-complexity': ['warn', 15],
			'sonarjs/no-duplicate-string': ['warn', { threshold: 4 }],
			// `void` is how code discards on purpose: a Result (must-use-result), a promise
			// (no-floating-promises), or a read that Svelte 5's $effect tracks as a dependency.
			'sonarjs/void-use': 'off',

			// TypeScript strictness
			'@typescript-eslint/consistent-type-imports': 'error',
			'@typescript-eslint/no-non-null-assertion': 'error',
			'@typescript-eslint/no-explicit-any': 'error',
			// No casts: narrow with a check instead (`as const` stays allowed)
			'@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],

			// Code quality
			complexity: fast.rules.complexity,
			'no-nested-ternary': 'error',
			'no-param-reassign': fast.rules['no-param-reassign'],
			'no-console': fast.rules['no-console'],
			// A caught error is read: reported, wrapped or branched on, never dropped. Type
			// information adds the neverthrow cases (unwrapOr, orElse, match, mapErr).
			'@davidteju/no-ignored-error': 'error',

			// Security
			'no-eval': 'error',
			'no-implied-eval': 'error',

			// No magic numbers — force named constants for clarity
			'no-magic-numbers': fast.rules['no-magic-numbers']
		}
	});

	// === 5. Type-checked rules ===
	if (typeChecked) {
		config.push({
			rules: {
				// No throw; only enforced where dropped Results are caught too
				'@davidteju/no-throw': 'error',
				'@davidteju/must-use-result': 'error',
				'@typescript-eslint/no-floating-promises': 'error',
				'@typescript-eslint/no-misused-promises': 'error',
				'@typescript-eslint/no-unnecessary-condition': 'warn',
				'@typescript-eslint/no-unnecessary-type-assertion': 'error',
				'@typescript-eslint/switch-exhaustiveness-check': 'error',
				'@typescript-eslint/no-deprecated': 'warn',
				'@typescript-eslint/prefer-nullish-coalescing': 'error',
				'@typescript-eslint/prefer-optional-chain': 'warn',
				'logical-assignment-operators': fast.rules['logical-assignment-operators']
			}
		});
	}

	// === 6. Overrides (always) ===

	// The two escape hatches: unchecked.ts may cast, panic.ts may throw
	config.push(
		{
			files: uncheckedFilePatterns,
			rules: {
				'@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'as' }]
			}
		},
		{
			files: panicFilePatterns,
			rules: { '@davidteju/no-throw': 'off' }
		}
	);

	config.push({
		files: testHelperPatterns,
		rules: {
			'@davidteju/no-throw': 'off',
			'@typescript-eslint/consistent-type-assertions': 'off'
		}
	});

	// Test file overrides — relaxed rules for tests
	config.push({
		files: testFilePatterns,
		rules: {
			'@typescript-eslint/no-non-null-assertion': 'off',
			'@davidteju/no-throw': 'off',
			'@typescript-eslint/no-explicit-any': 'off',
			'@typescript-eslint/consistent-type-assertions': 'off',
			'@typescript-eslint/no-unsafe-assignment': 'off',
			'@typescript-eslint/no-unsafe-call': 'off',
			'@typescript-eslint/no-unsafe-member-access': 'off',
			'@typescript-eslint/no-unsafe-return': 'off',
			'@typescript-eslint/no-unsafe-argument': 'off',
			'no-console': 'off',
			'no-magic-numbers': 'off',
			'sonarjs/no-duplicate-string': 'off',
			'sonarjs/cognitive-complexity': 'off',
			'sonarjs/no-nested-functions': 'off',
			...enabledSonarTestOnlyRules,
			'import-x/no-cycle': 'off'
		}
	});

	// Type-checked test overrides
	if (typeChecked) {
		config.push({
			files: testFilePatterns,
			rules: {
				'@typescript-eslint/no-unnecessary-condition': 'off',
				'@typescript-eslint/no-unnecessary-type-assertion': 'off',
				'@typescript-eslint/switch-exhaustiveness-check': 'off',
				'@typescript-eslint/prefer-optional-chain': 'off'
			}
		});
	}

	// Vitest test overrides: skipped only in a project without Vitest
	const vitestPlugin = await loadVitestPlugin();
	if (vitestPlugin) {
		config.push({
			files: testFilePatterns,
			plugins: {
				vitest: vitestPlugin
			},
			rules: {
				'vitest/expect-expect': 'error',
				'vitest/no-conditional-in-test': 'error',
				'vitest/no-conditional-expect': 'error',
				'vitest/no-disabled-tests': 'error'
			}
		});
	}

	// Tests wait on conditions, not the wall clock: a fixed wait is too short under load and
	// waits for nothing on a quiet machine
	config.push({
		files: testFilePatterns,
		rules: {
			'@davidteju/no-fixed-sleep': 'error',
			'@davidteju/poll-timeout-floor': 'error',
			'@davidteju/no-elapsed-time-assertion': 'error',
			'@davidteju/no-exact-timer-count': 'error'
		}
	});

	// Catch .only left in tests
	config.push({
		files: testFilePatterns,
		plugins: {
			'no-only-tests': noOnlyTests
		},
		rules: {
			'no-only-tests/no-only-tests': 'error'
		}
	});

	// Declaration files hold type literals, not runtime magic numbers
	config.push({
		files: ['**/*.d.ts'],
		rules: { 'no-magic-numbers': 'off' }
	});

	// Script file overrides — relaxed for CLI scripts and tooling
	config.push({
		files: ['scripts/**/*.ts'],
		rules: {
			'no-console': 'off',
			'@davidteju/no-throw': 'off',
			'@typescript-eslint/no-non-null-assertion': 'off',
			'no-nested-ternary': 'off',
			complexity: 'off',
			'no-magic-numbers': 'off',
			'sonarjs/no-duplicate-string': 'off',
			'sonarjs/cognitive-complexity': 'off',
			'import-x/no-cycle': 'off',
			'n/no-process-exit': 'off'
		}
	});

	// === 7. Framework ignores ===
	if (framework === 'nextjs') {
		config.push({ ignores: ['.next/**', 'out/**', 'build/**', 'next-env.d.ts'] });
	} else if (framework === 'svelte') {
		config.push({
			files: ['**/*.svelte'],
			rules: {
				'@stylistic/padding-line-between-statements': 'off',
				'@davidteju/svelte-script-padding': statementPadding
			}
		});
		config.push({ ignores: ['.svelte-kit/**', 'build/**', 'node_modules/**'] });
	}

	return config;
}
