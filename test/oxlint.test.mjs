import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { it } from 'node:test';
import { fileURLToPath } from 'node:url';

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
		'src/routes/test/page.ts typescript(consistent-type-assertions)',
		'src/rules.ts @davidteju(no-ignored-error)',
		'src/rules.ts @stylistic(lines-between-class-members)',
		'src/rules.ts eslint(no-array-constructor)',
		'src/rules.ts eslint(no-magic-numbers)',
		'src/rules.ts import(no-cycle)',
		'src/rules.ts import(no-self-import)',
		'src/rules.ts n(no-process-exit)',
		'src/rules.ts regexp(prefer-d)',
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

it('typed preset preserves every native plugin from fast.json', () => {
	const fast = JSON.parse(readFileSync(preset, 'utf8'));
	const typed = JSON.parse(readFileSync(typedPreset, 'utf8'));
	assert.deepEqual(typed.plugins, fast.plugins);
});
