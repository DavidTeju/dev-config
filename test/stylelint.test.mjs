import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import stylelint from 'stylelint';
import { createConfig } from '../stylelint/config.mjs';

const project = path.join(import.meta.dirname, 'fixtures/stylelint');
const TOKEN_FILES = ['src/lib/theme/**/*.css'];

/**
 * Lints one fixture file and returns the lines that drew a warning, with their rules.
 * @param {string} file relative to the fixture project
 * @param {import('stylelint').Config} config
 */
async function flagged(file, config) {
	const { results } = await stylelint.lint({
		files: [path.join(project, file)],
		config,
		configBasedir: project,
		cwd: project
	});
	const [result] = results;
	assert.deepEqual(result.parseErrors, [], `Stylelint could not parse ${file}`);
	assert.deepEqual(result.invalidOptionWarnings, [], `the preset passed an invalid option`);

	return result.warnings.map((warning) => ({ line: warning.line, rule: warning.rule }));
}

/**
 * The raw fixture's declarations, each with the family its trailing comment names.
 * @returns {Promise<{ line: number, family: string }[]>}
 */
async function rawDeclarations() {
	const text = await readFile(path.join(project, 'src/lib/components/Raw.svelte'), 'utf8');

	return text
		.split('\n')
		.map((source, index) => ({ line: index + 1, family: /\/\* (\w+) \*\//.exec(source)?.[1] }))
		.filter((entry) => entry.family !== undefined);
}

describe('stylelint preset: raw values only in token files', () => {
	it('passes a component that takes every design value from tokens and keeps geometry raw', async () => {
		assert.deepEqual(
			await flagged('src/lib/components/Clean.svelte', createConfig({ tokenFiles: TOKEN_FILES })),
			[]
		);
	});

	it('lets the token files hold raw values', async () => {
		assert.deepEqual(
			await flagged('src/lib/theme/tokens.css', createConfig({ tokenFiles: TOKEN_FILES })),
			[]
		);
	});

	it('flags every raw design value in a Svelte component, and unknown tokens', async () => {
		const lines = new Set(
			(
				await flagged('src/lib/components/Raw.svelte', createConfig({ tokenFiles: TOKEN_FILES }))
			).map((w) => w.line)
		);
		const missed = (await rawDeclarations()).filter((entry) => !lines.has(entry.line));
		assert.deepEqual(missed, []);
	});

	it('bans only the families a project has migrated, but always flags unknown tokens', async () => {
		const config = createConfig({ tokenFiles: TOKEN_FILES, families: ['typography'] });
		const lines = new Set(
			(await flagged('src/lib/components/Raw.svelte', config)).map((w) => w.line)
		);
		const declarations = await rawDeclarations();
		const expected = declarations.filter(
			(entry) => entry.family === 'typography' || entry.family === 'unknown'
		);
		assert.deepEqual(
			declarations.filter((entry) => lines.has(entry.line)),
			expected
		);
	});

	it('rejects a family it does not know', () => {
		assert.throws(() => createConfig({ tokenFiles: TOKEN_FILES, families: ['typo'] }), /typo/);
	});

	it('silences a raw colour with the same single-rule disable as any other raw value', async () => {
		const { results } = await stylelint.lint({
			code: '<style>\n.a {\n\t/* stylelint-disable-next-line value-type-custom-property-required-list -- brand mark */\n\tcolor: #fff;\n}\n</style>\n',
			codeFilename: path.join(project, 'src/lib/components/Inline.svelte'),
			config: createConfig({ tokenFiles: TOKEN_FILES }),
			configBasedir: project
		});
		assert.deepEqual(results[0].warnings, []);
	});

	it('accepts a disable comment only with a reason', async () => {
		const config = createConfig({ tokenFiles: TOKEN_FILES });
		const reasoned = await stylelint.lint({
			code: '<style>\n.a {\n\t/* stylelint-disable-next-line value-type-custom-property-required-list -- matches the native control */\n\tfont-size: 17px;\n}\n</style>\n',
			codeFilename: path.join(project, 'src/lib/components/Inline.svelte'),
			config,
			configBasedir: project
		});
		assert.deepEqual(reasoned.results[0].warnings, []);
		const bare = await stylelint.lint({
			code: '<style>\n.a {\n\t/* stylelint-disable-next-line value-type-custom-property-required-list */\n\tfont-size: 17px;\n}\n</style>\n',
			codeFilename: path.join(project, 'src/lib/components/Inline.svelte'),
			config,
			configBasedir: project
		});
		assert.ok(bare.results[0].warnings.length > 0, 'a disable without a reason should be reported');
	});
	it('works from a project folder that has none of its packages installed', async () => {
		const elsewhere = await mkdtemp(path.join(os.tmpdir(), 'stylelint-preset-'));
		try {
			await cp(project, elsewhere, { recursive: true });
			const { results } = await stylelint.lint({
				files: [path.join(elsewhere, 'src/lib/components/Raw.svelte')],
				config: createConfig({ tokenFiles: TOKEN_FILES }),
				configBasedir: elsewhere,
				cwd: elsewhere
			});
			assert.deepEqual(results[0].parseErrors, []);
			assert.ok(results[0].warnings.length > 0);
		} finally {
			await rm(elsewhere, { recursive: true, force: true });
		}
	});
});
