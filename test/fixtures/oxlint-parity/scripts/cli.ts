export function run(ok: boolean) {
	if (!ok) process.exit(1);

	return 42;
}

export function fail(message: string): never {
	throw new Error(message);
}
