import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getTimeLabel } from '$lib/repository/utils.js';

describe('getTimeLabel()', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-12-23T12:00:00Z'));
	});
	afterEach(() => void vi.useRealTimers());

	it.each([
		['baru dibuat', '2026-12-23 11:59:00.000Z', 'Baru saja'],
		['23 jam lalu', '2026-12-22 13:00:00.000Z', 'Baru saja'],
		['1 hari lalu', '2026-12-22 12:00:00.000Z', 'Kemarin'],
		['3 hari lalu', '2026-12-20 12:00:00.000Z', '20 Des']
	])('%s', (_, createdAt, expected) => {
		expect(getTimeLabel(createdAt)).toBe(expected);
	});
});
