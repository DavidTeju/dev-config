export function describe(_: unknown, value: number) {
	return value > 0 ? 'positive' : value === 0 ? 'zero' : 'negative';
}
