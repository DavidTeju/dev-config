export default {
	'*.{js,ts}': ['oxfmt --write --no-error-on-unmatched-pattern', 'eslint --fix'],
	'*.svelte': ['oxfmt --write --no-error-on-unmatched-pattern', 'eslint --fix', 'stylelint'],
	'*.css': ['oxfmt --write --no-error-on-unmatched-pattern', 'stylelint'],
	'*.{json,md}': ['oxfmt --write --no-error-on-unmatched-pattern']
};
