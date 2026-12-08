import { badRequest } from './errors';

export function requireObject(value: unknown): Record<string, unknown> {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) {
		throw badRequest('Request body must be a JSON object');
	}
	return value as Record<string, unknown>;
}

export interface StringOptions {
	min?: number;
	max?: number;
	pattern?: RegExp;
	trim?: boolean;
}

export function stringField(source: Record<string, unknown>, field: string, options: StringOptions = {}): string {
	const raw = source[field];
	if (typeof raw !== 'string') throw badRequest(`\`${field}\` is required and must be a string`, { field });
	const value = options.trim === false ? raw : raw.trim();
	const min = options.min ?? 1;
	const max = options.max ?? 200;
	if (value.length < min || value.length > max) {
		throw badRequest(`\`${field}\` must be between ${min} and ${max} characters`, { field });
	}
	if (options.pattern && !options.pattern.test(value)) {
		throw badRequest(`\`${field}\` has an invalid format`, { field });
	}
	return value;
}

export function optionalStringField(source: Record<string, unknown>, field: string, options: StringOptions = {}): string | null {
	if (source[field] === undefined || source[field] === null) return null;
	return stringField(source, field, options);
}

export interface IntOptions {
	min?: number;
	max?: number;
}

export function intField(source: Record<string, unknown>, field: string, options: IntOptions = {}): number {
	const raw = source[field];
	const value = typeof raw === 'string' ? Number(raw) : raw;
	if (typeof value !== 'number' || !Number.isInteger(value)) {
		throw badRequest(`\`${field}\` is required and must be an integer`, { field });
	}
	if (options.min !== undefined && value < options.min) {
		throw badRequest(`\`${field}\` must be at least ${options.min}`, { field });
	}
	if (options.max !== undefined && value > options.max) {
		throw badRequest(`\`${field}\` must be at most ${options.max}`, { field });
	}
	return value;
}

export function arrayField(source: Record<string, unknown>, field: string, min = 1, max = 20): unknown[] {
	const raw = source[field];
	if (!Array.isArray(raw)) throw badRequest(`\`${field}\` is required and must be an array`, { field });
	if (raw.length < min || raw.length > max) {
		throw badRequest(`\`${field}\` must contain between ${min} and ${max} entries`, { field });
	}
	return raw;
}
