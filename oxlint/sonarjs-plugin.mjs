import { rule as noDuplicateString } from 'eslint-plugin-sonarjs/cjs/S1192/rule.js';
import { rule as noNestedFunctions } from 'eslint-plugin-sonarjs/cjs/S2004/rule.js';
import { rule as noInvariantReturns } from 'eslint-plugin-sonarjs/cjs/S3516/rule.js';
import { rule as noUseOfEmptyReturnValue } from 'eslint-plugin-sonarjs/cjs/S3699/rule.js';
import { rule as cognitiveComplexity } from 'eslint-plugin-sonarjs/cjs/S3776/rule.js';
import { rule as noOsCommandFromPath } from 'eslint-plugin-sonarjs/cjs/S4036/rule.js';
import { rule as useTypeAlias } from 'eslint-plugin-sonarjs/cjs/S4323/rule.js';
import { rule as noNestedTemplateLiterals } from 'eslint-plugin-sonarjs/cjs/S4624/rule.js';
import { rule as publiclyWritableDirectories } from 'eslint-plugin-sonarjs/cjs/S5443/rule.js';
import { rule as superLinearRegex } from 'eslint-plugin-sonarjs/cjs/S8786/rule.js';

/**
 * Targeted untyped SonarJS rules exposed to Oxlint via jsPlugins. Deep-imports each rule module
 * directly to avoid loading all of eslint-plugin-sonarjs at startup.
 */
export default {
	meta: { name: 'sonarjs' },
	rules: {
		'cognitive-complexity': cognitiveComplexity,
		'no-duplicate-string': noDuplicateString,
		'no-invariant-returns': noInvariantReturns,
		'no-nested-functions': noNestedFunctions,
		'no-nested-template-literals': noNestedTemplateLiterals,
		'no-os-command-from-path': noOsCommandFromPath,
		'no-use-of-empty-return-value': noUseOfEmptyReturnValue,
		'publicly-writable-directories': publiclyWritableDirectories,
		'super-linear-regex': superLinearRegex,
		'use-type-alias': useTypeAlias
	}
};
