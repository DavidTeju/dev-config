import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { it } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const preset = fileURLToPath(import.meta.resolve('@davidteju/dev-config/oxlint/fast'));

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
