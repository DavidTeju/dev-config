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

/** AWS CDK rules in sonarjs/recommended — off by default; repos using aws-cdk-lib can opt in. */
const disabledSonarAwsRules = Object.fromEntries(
	Object.keys(sonarjs.configs.recommended.rules ?? {})
		.filter((rule) => rule.startsWith('sonarjs/aws-'))
		.map((rule) => [rule, 'off'])
);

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
			'sonarjs/cognitive-complexity': ['warn', 15],
			'sonarjs/no-duplicate-string': ['warn', { threshold: 4 }],
			// `void` is how code discards on purpose: a Result (must-use-result), a promise
			// (no-floating-promises), or a read that Svelte 5's $effect tracks as a dependency.
			'sonarjs/void-use': 'off',
			// Covered faster by @typescript-eslint/no-deprecated, vitest/*, no-only-tests and unused-imports/*.
			'sonarjs/deprecation': 'off',
			'sonarjs/assertions-in-tests': 'off',
			'sonarjs/assertions-in-test-cases': 'off',
			'sonarjs/explicit-test-skip': 'off',
			'sonarjs/no-skipped-tests': 'off',
			'sonarjs/no-exclusive-tests': 'off',
			'sonarjs/unused-import': 'off',
			'sonarjs/no-unused-vars': 'off',
			// Framework and domain rules not used in this stack (Chai, Angular, Vue, Express, XML, blockchain, JSX tables).
			'sonarjs/chai-determinate-assertion': 'off',
			'sonarjs/no-angular-bypass-sanitization': 'off',
			'sonarjs/no-vue-bypass-sanitization': 'off',
			'sonarjs/review-blockchain-mnemonic': 'off',
			'sonarjs/xml-parser-xxe': 'off',
			'sonarjs/x-powered-by': 'off',
			'sonarjs/table-header': 'off',
			'sonarjs/table-header-reference': 'off',
			'sonarjs/no-table-as-layout': 'off',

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
