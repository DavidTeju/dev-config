import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import sonarjs from 'eslint-plugin-sonarjs';
import { createConfig } from '../eslint/config.mjs';
import sonarjsPlugin from '../oxlint/sonarjs-plugin.mjs';

const root = path.resolve(import.meta.dirname, '..');
const preset = fileURLToPath(import.meta.resolve('@davidteju/dev-config/oxlint/fast'));
const oxlintBin = path.join(root, 'node_modules/.bin/oxlint');

/**
 * Valid and invalid snippets for every untyped SonarJS rule moved into `oxlint/fast.json`.
 * Each rule is checked across `src/` (valid + invalid), `scripts/`, `test/scripts/`, and `test/`
 * against both ESLint (`createConfig({ typeChecked: false })`) and Oxlint (`oxlint/fast.json`).
 *
 * @type {Array<{
 *   rule: string;
 *   severity?: 'error' | 'warn';
 *   valid: string;
 *   invalid: string;
 * }>}
 */
const CASES = [
	{
		rule: 'cognitive-complexity',
		severity: 'warn',
		valid: 'export function simple(a: boolean) {\n\treturn a ? 1 : 2;\n}\n',
		invalid: [
			'export function complex(a: number, b: number, c: number, d: number, e: number) {',
			'\tlet total = 0;',
			'\tif (a > 0) {',
			'\t\tfor (let i = 0; i < b; i++) {',
			'\t\t\tif (c > i) {',
			'\t\t\t\twhile (d > 0) {',
			'\t\t\t\t\tif (e > d) {',
			'\t\t\t\t\t\ttotal += a && b ? c : d;',
			'\t\t\t\t\t} else if (e < 0) {',
			'\t\t\t\t\t\ttotal -= 1;',
			'\t\t\t\t\t}',
			'\t\t\t\t\td--;',
			'\t\t\t\t}',
			'\t\t\t}',
			'\t\t}',
			'\t}',
			'\treturn total;',
			'}'
		].join('\n')
	},
	{
		rule: 'no-duplicate-string',
		severity: 'warn',
		valid:
			"const LABEL = 'duplicated-config-value';\nexport const values = [LABEL, LABEL, LABEL, LABEL];\n",
		invalid:
			"export const values = [\n\t'duplicated-config-value',\n\t'duplicated-config-value',\n\t'duplicated-config-value',\n\t'duplicated-config-value'\n];\n"
	},
	{
		rule: 'no-invariant-returns',
		valid:
			'export function f(flag: boolean) {\n\tif (flag) {\n\t\treturn 1;\n\t}\n\treturn 2;\n}\n',
		invalid:
			'export function f(flag: boolean) {\n\tif (flag) {\n\t\treturn 1;\n\t}\n\treturn 1;\n}\n'
	},
	{
		rule: 'no-nested-functions',
		valid: 'export function f() {\n\treturn () => () => 1;\n}\n',
		invalid: 'export function f() {\n\treturn () => () => () => () => () => 1;\n}\n'
	},
	{
		rule: 'no-nested-template-literals',
		valid:
			'export function f(a: string, b: string) {\n\tconst inner = `inner ${b}`;\n\treturn `${a}: ${inner}`;\n}\n',
		invalid: 'export function f(a: string, b: string) {\n\treturn `${a}: ${`inner ${b}`}`;\n}\n'
	},
	{
		rule: 'no-os-command-from-path',
		valid:
			"import { execFileSync } from 'node:child_process';\nexport function run() {\n\treturn execFileSync('/bin/echo', ['ok']);\n}\n",
		invalid:
			"import { execFileSync } from 'node:child_process';\nexport function run() {\n\treturn execFileSync('echo', ['ok']);\n}\n"
	},
	{
		rule: 'no-use-of-empty-return-value',
		valid:
			'function notify(x: number): void {\n\tvoid x;\n}\nexport function f() {\n\tnotify(1);\n}\n',
		invalid:
			'function notify(x: number): void {\n\tvoid x;\n}\nexport function f() {\n\tconst result = notify(1);\n\treturn result;\n}\n'
	},
	{
		rule: 'publicly-writable-directories',
		valid:
			"import os from 'node:os';\nimport path from 'node:path';\nexport const file = path.join(os.tmpdir(), 'app-data');\n",
		invalid:
			"import fs from 'node:fs';\nexport function save(text: string) {\n\tfs.writeFileSync('/tmp/app-data.txt', text);\n}\n"
	},
	{
		rule: 'super-linear-regex',
		valid: 'export const pattern = /^--([\\w-]+):\\s*(#[\\da-f]{6});$/i;\n',
		invalid:
			'export function scan(css: string) {\n\treturn [...css.matchAll(/--([\\w-]+):\\s*(#[\\da-f]{6});/gi)];\n}\n'
	},
	{
		rule: 'use-type-alias',
		valid:
			'type Value = string | number | boolean;\nexport function a(v: Value) { return v; }\nexport function b(v: Value) { return v; }\nexport function c(v: Value) { return v; }\n',
		invalid:
			'export function a(v: string | number | boolean) { return v; }\nexport function b(v: string | number | boolean) { return v; }\nexport function c(v: string | number | boolean) { return v; }\n'
	}
];

/** @param {typeof CASES[number]} entry */
function fixtureSpecsFor(entry) {
	return [
		{ file: `src/${entry.rule}.valid.ts`, content: entry.valid },
		{ file: `src/${entry.rule}.invalid.ts`, content: entry.invalid },
		{ file: `scripts/${entry.rule}.ts`, content: entry.invalid },
		{ file: `test/scripts/${entry.rule}.ts`, content: entry.invalid },
		{ file: `test/${entry.rule}.test.ts`, content: entry.invalid }
	];
}

let tmpDir = '';
/** @type {Map<string, Set<number>>} */
const eslintHits = new Map();
/** @type {Map<string, Set<number>>} */
const oxlintHits = new Map();

/** @param {string} file @param {string} rule */
const hitKey = (file, rule) => `${file}\0${rule}`;

/** @param {Map<string, Set<number>>} map @param {string} file @param {string} rule @param {number} severity */
function recordHit(map, file, rule, severity) {
	const key = hitKey(file, rule);
	let sevs = map.get(key);
	if (!sevs) {
		sevs = new Set();
		map.set(key, sevs);
	}
	sevs.add(severity);
}

/**
 * Runs Oxlint asynchronously and returns its parsed JSON report (exit code 0 or 1).
 * @param {string} cwd
 */
function runOxlint(cwd) {
	return new Promise((resolve, reject) => {
		execFile(
			oxlintBin,
			['-c', preset, '--format=json', 'src', 'scripts', 'test'],
			{ cwd, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 },
			(error, stdout, stderr) => {
				if (error && error.code !== 1) {
					reject(new Error(`Oxlint failed (${String(error.code)}): ${stderr}`));

					return;
				}
				resolve(JSON.parse(stdout));
			}
		);
	});
}

before(async () => {
	tmpDir = mkdtempSync(path.join(os.tmpdir(), 'dev-config-sonarjs-parity-'));
	for (const dir of ['src', 'scripts', 'test', 'test/scripts']) {
		mkdirSync(path.join(tmpDir, dir), { recursive: true });
	}

	const specs = CASES.flatMap(fixtureSpecsFor);
	for (const { file, content } of specs) {
		writeFileSync(path.join(tmpDir, file), content);
	}

	const [eslintResults, oxReport] = await Promise.all([
		createConfig({ typeChecked: false }).then((overrideConfig) =>
			new ESLint({ cwd: tmpDir, overrideConfigFile: true, overrideConfig }).lintFiles(
				specs.map((s) => s.file)
			)
		),
		runOxlint(tmpDir)
	]);

	for (const res of eslintResults) {
		const rel = path.relative(tmpDir, res.filePath);
		for (const msg of res.messages) {
			if (msg.fatal) {
				assert.fail(`ESLint parse failure in ${rel}: ${msg.message}`);
			}
			if (msg.ruleId?.startsWith('sonarjs/')) {
				recordHit(eslintHits, rel, msg.ruleId.slice('sonarjs/'.length), msg.severity);
			}
		}
	}

	assert.equal(oxReport.number_of_files, specs.length);
	for (const d of oxReport.diagnostics) {
		const m = /^sonarjs\((.+)\)$/.exec(d.code);
		if (m) {
			recordHit(oxlintHits, d.filename, m[1], d.severity === 'error' ? 2 : 1);
		}
	}
});

after(() => {
	if (tmpDir) rmSync(tmpDir, { recursive: true, force: true });
});

describe('SonarJS fast-preset parity with ESLint', () => {
	it('deep-imports and tests every rule exposed by oxlint/sonarjs-plugin.mjs', () => {
		const expectedNames = CASES.map((c) => c.rule).sort();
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

	for (const entry of CASES) {
		const expectedSev = entry.severity === 'warn' ? 1 : 2;

		it(`sonarjs/${entry.rule} matches ESLint across valid, invalid, and scoped fixtures`, () => {
			const validKey = hitKey(`src/${entry.rule}.valid.ts`, entry.rule);
			const invalidKey = hitKey(`src/${entry.rule}.invalid.ts`, entry.rule);

			assert.ok(
				eslintHits.get(invalidKey)?.has(expectedSev),
				`ESLint did not report sonarjs/${entry.rule} (sev ${expectedSev}) on invalid fixture`
			);
			assert.equal(
				eslintHits.get(validKey),
				undefined,
				`ESLint unexpectedly reported sonarjs/${entry.rule} on valid fixture`
			);

			for (const { file } of fixtureSpecsFor(entry)) {
				const key = hitKey(file, entry.rule);
				assert.deepEqual(
					oxlintHits.get(key),
					eslintHits.get(key),
					`Oxlint diverged from ESLint for sonarjs/${entry.rule} in ${file}`
				);
			}
		});
	}
});
