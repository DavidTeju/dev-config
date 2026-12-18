import { execFileSync } from 'node:child_process';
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

export function fail(flag: boolean) {
	if (flag) {
		throw new Error('fail');
	}

	return execFileSync('echo', ['ok']);
}

export function extractTokens(css: string) {
	return [...css.matchAll(/--([\w-]+):\s*(#[\da-f]{6});/gi)];
}

export function nestedFunctions() {
	return () => () => () => () => () => 1;
}

export function nestedTemplate(prefix: string, value: string) {
	return `${prefix}: ${`inner ${value}`}`;
}

export function firstUnion(value: string | number | boolean) {
	return value;
}

export function secondUnion(value: string | number | boolean) {
	return value;
}

export function thirdUnion(value: string | number | boolean) {
	return value;
}
