import { expect, it, vi } from 'vitest';

it('conditional and clock violations', async () => {
	const flag = Boolean(1);
	if (flag) {
		expect(42).toBe(42);
	}

	await new Promise((resolve) => setTimeout(resolve, 100));
	await vi.waitFor(() => true);
	const started = Date.now();
	expect(Date.now() - started).toBeLessThan(500);
	expect(vi.getTimerCount()).toBe(2);
});

it('allows ternary inside mock callback without false positives', () => {
	const mock = (id: string) => (id === 'a' ? 1 : 2);
	expect(mock('a')).toBe(1);
});

it('allows throw and deeply nested functions in test files', () => {
	const deep = () => () => () => () => () => () => {
		throw new Error('expected');
	};
	expect(() => deep()()()()()()()).toThrow();
});

it('missing assertion', () => {
	const value = 1 as unknown as number;
	void value;
});

it.skip('disabled test', () => {
	expect(1).toBe(1);
});

it.only('focused test', () => {
	expect(1).toBe(1);
});
