import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import sonarjs from 'eslint-plugin-sonarjs';
import { createConfig } from '../eslint/config.mjs';

const root = path.resolve(import.meta.dirname, '..');
const preset = fileURLToPath(import.meta.resolve('@davidteju/dev-config/oxlint/fast'));
const typedPreset = fileURLToPath(import.meta.resolve('@davidteju/dev-config/oxlint/typed'));

it('fast lint rejects unused bindings, nested ternaries and missing statement spacing in TS and Svelte scripts', () => {
	const result = spawnSync(
		path.join(root, 'node_modules/.bin/oxlint'),
		['-c', preset, '--format=json', '.'],
		{
			cwd: path.join(root, 'test/fixtures/oxlint'),
			encoding: 'utf8'
		}
	);
	if (result.error) throw result.error;
	assert.equal(result.status, 1, result.stderr + result.stdout);
	/** @type {{diagnostics: {filename: string, code: string, severity: string}[], number_of_files: number}} */
	const report = JSON.parse(result.stdout);
	assert.equal(report.number_of_files, 3);
	// The CLI script can nest a ternary, and its unused underscore parameter is intentional.
	assert.deepEqual(
		report.diagnostics.map((d) => `${path.basename(d.filename)} ${d.severity} ${d.code}`).sort(),
		[
			'Status.svelte error @stylistic(padding-line-between-statements)',
			'Status.svelte error eslint(no-nested-ternary)',
			'checks.ts error @stylistic(padding-line-between-statements)',
			'checks.ts error eslint(no-nested-ternary)',
			'checks.ts error eslint(no-param-reassign)',
			'checks.ts error eslint(no-unused-vars)',
			'checks.ts error typescript(no-unnecessary-type-constraint)'
		]
	);
});

it('fast lint matches non-typed ESLint rules across native, Vitest, custom, regexp and node plugins', () => {
	const result = spawnSync(
		path.join(root, 'node_modules/.bin/oxlint'),
		['-c', preset, '--format=json', 'src', 'test', 'scripts'],
		{
			cwd: path.join(root, 'test/fixtures/oxlint-parity'),
			encoding: 'utf8'
		}
	);
	if (result.error) throw result.error;
	assert.equal(result.status, 1, result.stderr + result.stdout);
	/** @type {{diagnostics: {filename: string, code: string, severity: string}[]}} */
	const report = JSON.parse(result.stdout);
	const errors = report.diagnostics
		.filter((d) => d.severity === 'error')
		.map((d) => `${d.filename} ${d.code}`)
		.sort();
	assert.deepEqual(errors, [
		'src/routes/test/page.ts @davidteju(no-throw)',
		'src/routes/test/page.ts typescript(consistent-type-assertions)',
		'src/rules.ts @davidteju(no-ignored-error)',
		'src/rules.ts @davidteju(no-throw)',
		'src/rules.ts @stylistic(lines-between-class-members)',
		'src/rules.ts eslint(no-array-constructor)',
		'src/rules.ts eslint(no-magic-numbers)',
		'src/rules.ts import(no-cycle)',
		'src/rules.ts import(no-self-import)',
		'src/rules.ts n(no-process-exit)',
		'src/rules.ts regexp(prefer-d)',
		'src/rules.ts sonarjs(no-nested-functions)',
		'src/rules.ts sonarjs(no-nested-template-literals)',
		'src/rules.ts sonarjs(no-os-command-from-path)',
		'src/rules.ts sonarjs(super-linear-regex)',
		'src/rules.ts sonarjs(use-type-alias)',
		'src/rules.ts typescript(consistent-type-assertions)',
		'src/rules.ts typescript(no-explicit-any)',
		'src/rules.ts typescript(no-non-null-assertion)',
		'test/suite.test.ts @davidteju(no-elapsed-time-assertion)',
		'test/suite.test.ts @davidteju(no-exact-timer-count)',
		'test/suite.test.ts @davidteju(no-fixed-sleep)',
		'test/suite.test.ts @davidteju(poll-timeout-floor)',
		'test/suite.test.ts no-only-tests(no-only-tests)',
		'test/suite.test.ts vitest-eslint(expect-expect)',
		'test/suite.test.ts vitest-eslint(no-conditional-expect)',
		'test/suite.test.ts vitest-eslint(no-conditional-in-test)',
		'test/suite.test.ts vitest-eslint(no-disabled-tests)'
	]);
});

it('sonarjs-plugin.mjs deep-imports the exact five rules from eslint-plugin-sonarjs', async () => {
	const { default: sonarjsPlugin } = await import('../oxlint/sonarjs-plugin.mjs');
	const expectedNames = [
		'no-nested-functions',
		'no-nested-template-literals',
		'no-os-command-from-path',
		'super-linear-regex',
		'use-type-alias'
	];
	assert.equal(sonarjsPlugin.meta?.name, 'sonarjs');
	assert.deepEqual(Object.keys(sonarjsPlugin.rules).sort(), expectedNames);
	for (const name of expectedNames) {
		assert.equal(
			sonarjsPlugin.rules[name],
			sonarjs.rules[name],
			`sonarjs-plugin.mjs rule ${name} must match eslint-plugin-sonarjs`
		);
	}
});

it('typed preset preserves every native plugin from fast.json', () => {
	const fast = JSON.parse(readFileSync(preset, 'utf8'));
	const typed = JSON.parse(readFileSync(typedPreset, 'utf8'));
	assert.deepEqual(typed.plugins, fast.plugins);
});

it('typed preset enables the full built-in typed TypeScript rule set and relaxes test files', () => {
	const typed = JSON.parse(readFileSync(typedPreset, 'utf8'));
	const expectedRules = {
		'typescript/no-unsafe-argument': 'error',
		'typescript/no-unsafe-assignment': 'error',
		'typescript/no-unsafe-call': 'error',
		'typescript/no-unsafe-enum-comparison': 'error',
		'typescript/no-unsafe-member-access': 'error',
		'typescript/no-unsafe-return': 'error',
		'typescript/no-unnecessary-type-assertion': 'error',
		'typescript/only-throw-error': 'error',
		'typescript/prefer-promise-reject-errors': 'error',
		'typescript/require-await': 'error',
		'typescript/restrict-plus-operands': 'error',
		'typescript/no-deprecated': 'warn',
		'typescript/no-unnecessary-condition': 'warn',
		'typescript/prefer-optional-chain': 'warn'
	};

	for (const [rule, severity] of Object.entries(expectedRules)) {
		assert.equal(typed.rules[rule], severity, `${rule} should be ${severity}`);
	}

	const testOverride = (typed.overrides ?? []).find(
		(entry) => Array.isArray(entry.files) && entry.files.includes('**/*.{test,spec}.{ts,tsx}')
	);
	assert.ok(testOverride, 'typed preset should include a test-file override');

	for (const rule of [
		'typescript/no-unsafe-argument',
		'typescript/no-unsafe-assignment',
		'typescript/no-unsafe-call',
		'typescript/no-unsafe-member-access',
		'typescript/no-unsafe-return',
		'typescript/no-unnecessary-condition',
		'typescript/no-unnecessary-type-assertion',
		'typescript/switch-exhaustiveness-check',
		'typescript/prefer-optional-chain'
	]) {
		assert.equal(testOverride.rules[rule], 'off', `${rule} should be off in test files`);
	}
});

it('typed preset never relaxes a rule below ESLint severity across top-level or override globs', async () => {
	const printed = spawnSync(
		path.join(root, 'node_modules/.bin/oxlint'),
		['-c', typedPreset, '--print-config'],
		{ cwd: root, encoding: 'utf8' }
	);
	if (printed.error) throw printed.error;
	assert.equal(printed.status, 0, printed.stderr);
	const oxlintConfig = JSON.parse(printed.stdout);

	const eslint = new ESLint({
		cwd: path.join(root, 'test/fixtures/project'),
		overrideConfigFile: true,
		overrideConfig: await createConfig()
	});

	const mapRule = (name) =>
		name.startsWith('typescript/')
			? `@typescript-eslint/${name.slice('typescript/'.length)}`
			: name.startsWith('import/')
				? `import-x/${name.slice('import/'.length)}`
				: name.startsWith('vitest-eslint/')
					? `vitest/${name.slice('vitest-eslint/'.length)}`
					: name;
	const severityOf = (entry) => {
		const level = Array.isArray(entry) ? entry[0] : entry;
		if (level === 'error' || level === 'deny' || level === 2) return 2;
		if (level === 'warn' || level === 1) return 1;
		return 0;
	};
	const matchesAny = (file, globs) =>
		globs.some((glob) => {
			if (path.matchesGlob(file, glob)) return true;
			// Minimatch `**/foo` also matches `foo` at the repo root; Node's matchesGlob needs the strip.
			return glob.startsWith('**/') && path.matchesGlob(file, glob.slice(3));
		});
	const effectiveOxlintRules = (file) => {
		const effective = { ...(oxlintConfig.rules ?? {}) };
		for (const override of oxlintConfig.overrides ?? []) {
			if (Array.isArray(override.files) && matchesAny(file, override.files)) {
				Object.assign(effective, override.rules ?? {});
			}
		}
		return effective;
	};

	const topEnabled = new Set(
		Object.entries(oxlintConfig.rules ?? {})
			.filter(([, entry]) => severityOf(entry) > 0)
			.map(([rule]) => rule)
	);

	const downgraded = [];
	for (const file of [
		'src/cast.ts',
		'src/panic.ts',
		'src/routes/test/page.ts',
		'src/test/helper.ts',
		'src/types.d.ts',
		'src/unchecked.ts',
		'e2e/helper.ts',
		'scripts/tool.ts',
		'test/helper.ts',
		'test/scripts/helper.ts',
		'test/scripts/sample.test.ts',
		'test/suite.test.ts'
	]) {
		const eslintRules = (await eslint.calculateConfigForFile(file)).rules;
		const oxRules = effectiveOxlintRules(file);
		for (const [oxRule, oxEntry] of Object.entries(oxRules)) {
			const oxSeverity = severityOf(oxEntry);
			// Only check rules that Oxlint enables either here or at top level (so an override relaxing a
			// top-level rule more broadly than ESLint is caught).
			if (oxSeverity === 0 && !topEnabled.has(oxRule)) continue;
			const esRule = mapRule(oxRule);
			if (severityOf(eslintRules[esRule]) > oxSeverity) {
				downgraded.push(
					`${file}: ${oxRule} (oxlint=${JSON.stringify(oxEntry)}, eslint=${JSON.stringify(eslintRules[esRule])})`
				);
			}
		}
	}
	assert.deepEqual(downgraded, []);
});
