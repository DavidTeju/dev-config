import { self } from './rules.ts';

export class Box {
	first() {
		return self;
	}
	second() {
		return new Array(1, 2);
	}
}

export function loose(input: any, maybe?: string) {
	const raw = input as string;
	const bang = maybe!;
	const digits = /[0-9]+/;
	try {
		return digits.test(raw + bang + String(42));
	} catch {
		process.exit(1);
	}
}
