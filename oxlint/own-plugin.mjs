import { noElapsedTimeAssertion } from '../eslint/rules/no-elapsed-time-assertion.mjs';
import { noExactTimerCount } from '../eslint/rules/no-exact-timer-count.mjs';
import { noFixedSleep } from '../eslint/rules/no-fixed-sleep.mjs';
import { noIgnoredError } from '../eslint/rules/no-ignored-error.mjs';
import { noThrow } from '../eslint/rules/no-throw.mjs';
import { pollTimeoutFloor } from '../eslint/rules/poll-timeout-floor.mjs';

/** Non-typed custom rules exposed to Oxlint via jsPlugins. */
export default {
	meta: { name: '@davidteju' },
	rules: {
		'no-ignored-error': noIgnoredError,
		'no-throw': noThrow,
		'no-fixed-sleep': noFixedSleep,
		'poll-timeout-floor': pollTimeoutFloor,
		'no-elapsed-time-assertion': noElapsedTimeAssertion,
		'no-exact-timer-count': noExactTimerCount
	}
};
