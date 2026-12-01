/**
 * Stylelint config that keeps design values in token files: a component's colours, type,
 * spacing, radii, shadows, layers, opacity and durations must each be a `var()` of a token
 * defined in `tokenFiles`, and only those files may hold the raw values. Widths, heights,
 * positions and flex values stay free. Reads CSS files and the `<style>` blocks and static
 * `style` attributes of `.svelte`, `.vue` and `.html` files.
 *
 * A project migrating onto tokens turns families on one at a time with `families`; leave it out
 * to ban all of them. A one-off raw value needs a disable comment with a reason
 * (`stylelint-disable-next-line <rule> -- why`).
 */

import postcssHtml from 'postcss-html';

/** @typedef {'color' | 'typography' | 'spacing' | 'radius' | 'elevation' | 'layers' | 'opacity' | 'motion'} Family */

/** @typedef {'color' | 'length' | 'percentage' | 'number' | 'integer' | 'time'} ValueType */

/**
 * For each family, the value types it bans and the properties each applies to. `'*'` is every
 * property. Opacity is checked by value instead (see `rulesFor`), since its 0 and 1 are states.
 * @type {Record<Family, Partial<Record<ValueType, string[]>>>}
 */
const FAMILY_PROPERTIES = {
	color: { color: ['*'] },
	typography: {
		length: ['font', 'font-size', 'letter-spacing', 'line-height'],
		percentage: ['font', 'font-size', 'letter-spacing', 'line-height'],
		number: ['font', 'font-weight', 'line-height']
	},
	spacing: {
		length: [
			'margin',
			'margin-[a-z-]+',
			'padding',
			'padding-[a-z-]+',
			'gap',
			'row-gap',
			'column-gap'
		]
	},
	radius: { length: ['border-radius', 'border-[a-z-]+-radius'] },
	elevation: { length: ['box-shadow', 'text-shadow'] },
	layers: { integer: ['z-index'] },
	opacity: {},
	motion: { time: ['*'] }
};

const FAMILIES = /** @type {Family[]} */ (Object.keys(FAMILY_PROPERTIES));

/** Zero in any unit, and the keywords that are resets rather than design values. */
const IGNORED_VALUES = [
	'/^0(?:\\.0+)?(?:[a-z]+|%)?$/i',
	'/^transparent$/i',
	'/^currentcolor$/i',
	'inherit'
];

const COLOR_FUNCTION = '(?:rgb|hsl|hwb|lab|lch|oklab|oklch)a?\\(\\s*-?[\\d.]';
const HEX = `(?<![\\w/.("'-])#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\\b`;

/** A colour written out in a component's own custom property, which the type check skips. */
const RAW_COLOR = [
	`/${HEX}/i`,
	`/\\b${COLOR_FUNCTION}/i`,
	'/\\bcolor\\(\\s*[a-z0-9-]+\\s+-?[\\d.]/i'
];

/**
 * Raw colours the type check cannot see: channels written out around a token
 * (`rgb(0 0 0 / var(--alpha))`), and a colour as a `var()` fallback.
 */
const HIDDEN_COLOR = [
	`/\\b${COLOR_FUNCTION}[^)]*var\\(/i`,
	`/var\\(\\s*--[\\w-]+\\s*,[^)]*(?:${HEX}|\\b${COLOR_FUNCTION})/i`
];

/** Keywords that are raw type values, which the number and length checks cannot see. */
const TYPE_KEYWORDS = {
	'font-weight': ['/^(?:normal|bold|bolder|lighter)$/i'],
	'font-size': [
		'/^(?:xx-small|x-small|small|medium|large|x-large|xx-large|xxx-large|larger|smaller)$/i'
	]
};

const NOT_ZERO = '(?!-?0*\\.?0+(?:[a-z]+)?\\s*\\))';

/** A `var()` fallback that is one raw number or length, such as `var(--space-2, 7px)`. */
const RAW_FALLBACK = `/var\\(\\s*--[\\w-]+\\s*,\\s*${NOT_ZERO}-?(?:\\d+\\.?\\d*|\\.\\d+)(?:px|r?em|ex|ch|lh|vh|vw|vmin|vmax)?\\s*\\)/i`;

/** A `var()` fallback that is one raw duration, such as `var(--quick, 200ms)`. */
const TIME_FALLBACK = `/var\\(\\s*--[\\w-]+\\s*,\\s*${NOT_ZERO}(?:\\d+\\.?\\d*|\\.\\d+)m?s\\s*\\)/i`;

/** Opacity is 0, 1, a CSS-wide keyword, or a token. */
const OPACITY = '/^(?!(?:0|1|inherit|initial|unset|revert|var\\(.*\\)|calc\\(.*var\\(.*\\))$)/';

/**
 * @param {{ tokenFiles: string[], families?: Family[] }} options
 *   `tokenFiles`: globs, relative to the project, of the files that define tokens and may hold
 *   raw values. `families`: which families to ban; all by default.
 * @returns {import('stylelint').Config}
 */
export function createConfig({ tokenFiles, families = FAMILIES }) {
	const unknown = families.filter((family) => !FAMILIES.includes(family));
	if (unknown.length > 0) {
		throw new TypeError(
			`Unknown Stylelint families: ${unknown.join(', ')}. Known: ${FAMILIES.join(', ')}`
		);
	}

	/** @type {Map<ValueType, Set<string>>} */
	const banned = new Map();
	for (const family of families) {
		for (const [type, properties] of Object.entries(FAMILY_PROPERTIES[family])) {
			const set = banned.get(/** @type {ValueType} */ (type)) ?? new Set();
			for (const property of properties) set.add(property);
			banned.set(/** @type {ValueType} */ (type), set);
		}
	}

	/** @type {Record<string, string[]>} */
	const ignoreProperties = {};
	for (const [type, properties] of banned) {
		if (!properties.has('*')) {
			ignoreProperties[type] = [`/^(?!(?:${[...properties].join('|')})$)/`];
		}
		// A mask reads only alpha, so its gradient's colour stops are not theme colours.
		if (type === 'color') ignoreProperties[type] = ['/^(?:-webkit-)?mask(?:-|$)/'];
	}

	const on = (/** @type {Family} */ family) => families.includes(family);
	// Fallbacks and colour channels around a token escape the type check; these catch them.
	/** @type {Record<string, string[]>} */
	const disallowed = {};
	const familyProperties = families.flatMap((family) =>
		Object.values(FAMILY_PROPERTIES[family])
			.flat()
			.filter((property) => property !== '*')
	);
	if (familyProperties.length > 0) {
		disallowed[`/^(?:${[...new Set(familyProperties)].join('|')})$/`] = [RAW_FALLBACK];
	}
	if (on('color')) {
		disallowed['/./'] = [...HIDDEN_COLOR];
		disallowed['/^--/'] = RAW_COLOR;
	}
	if (on('motion')) (disallowed['/./'] ??= []).push(TIME_FALLBACK);
	if (on('typography')) Object.assign(disallowed, TYPE_KEYWORDS);
	if (on('opacity')) disallowed.opacity = [OPACITY];

	return {
		referenceFiles: tokenFiles,
		reportDescriptionlessDisables: true,
		reportNeedlessDisables: true,
		reportInvalidScopeDisables: true,
		rules: {
			'no-unknown-custom-properties': true,
			'value-type-custom-property-required-list':
				banned.size === 0
					? null
					: [[...banned.keys()], { ignoreValues: IGNORED_VALUES, ignoreProperties }],
			'declaration-property-value-disallowed-list': disallowed,
			// The type rule already catches named colours in properties; this covers custom ones.
			'color-named': on('color') ? ['never', { ignoreProperties: ['/^(?!--)/'] }] : null
		},
		overrides: [
			// Imported here, not named, so it resolves from this package rather than the project.
			{ files: ['**/*.svelte', '**/*.vue', '**/*.html'], customSyntax: postcssHtml },
			{
				files: tokenFiles,
				rules: {
					'value-type-custom-property-required-list': null,
					'declaration-property-value-disallowed-list': null,
					'color-named': null
				}
			}
		]
	};
}
