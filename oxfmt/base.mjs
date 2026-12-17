/** @type {import('oxfmt').OxfmtConfig} */
export default {
	useTabs: true,
	singleQuote: true,
	trailingComma: 'es5',
	printWidth: 100,
	sortImports: {
		groups: ['builtin', 'external', ['internal', 'subpath'], 'parent', ['sibling', 'index']],
		newlinesBetween: false,
		order: 'asc',
		ignoreCase: true
	},
	sortPackageJson: false
};
