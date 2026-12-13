const unused = 1;

export function describe(value: number) {
	const label = value > 0 ? 'positive' : value === 0 ? 'zero' : 'negative';
	return label;
}

export function change(value: number) {
	value = 1;

	return value;
}

export type Accept = <T extends unknown>(input: T) => boolean;
