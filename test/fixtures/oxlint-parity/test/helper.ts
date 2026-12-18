export function helper(input: unknown) {
	if (input === null) {
		throw new Error('unexpected null');
	}

	return input as string;
}
