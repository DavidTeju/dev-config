export function page(input: unknown) {
	if (input === null) {
		throw new Error('bad page');
	}

	return input as string;
}
