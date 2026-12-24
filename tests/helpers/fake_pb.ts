import type PocketBase from 'pocketbase';
import { vi } from 'vitest';

function fakeCollection() {
	return {
		getFullList: vi.fn(async (): Promise<unknown[]> => []),
		getList: vi.fn(async (): Promise<unknown> => ({ items: [], totalItems: 0 })),
		getOne: vi.fn(async (): Promise<unknown> => ({})),
		create: vi.fn(async (): Promise<unknown> => ({})),
		update: vi.fn(async (): Promise<unknown> => ({})),
		delete: vi.fn(async (): Promise<unknown> => true),
		authWithPassword: vi.fn(async (): Promise<unknown> => ({})),
		authRefresh: vi.fn(async (): Promise<unknown> => ({}))
	};
}

/** PocketBase tiruan untuk unit test: tiap koleksi berisi mock yang bisa diatur dan diperiksa. */
export function fakePb() {
	const collections = {
		users: fakeCollection(),
		notes: fakeCollection(),
		folders: fakeCollection(),
		tags: fakeCollection(),
		note_tags: fakeCollection(),
		note_versions: fakeCollection()
	};
	const authStore = {
		isValid: false,
		token: '',
		record: null as Record<string, unknown> | null,
		save: vi.fn((token: string, record: Record<string, unknown>) => {
			Object.assign(authStore, { token, record, isValid: true });
		}),
		clear: vi.fn(() => {
			Object.assign(authStore, { token: '', record: null, isValid: false });
		})
	};
	const pb = {
		authStore,
		filter: (expression: string, params: Record<string, string>) =>
			expression.replace(/\{:(\w+)\}/g, (_, key: string) => `'${params[key]}'`),
		collection: (name: keyof typeof collections) => collections[name]
	} as unknown as PocketBase;

	return { pb, authStore, ...collections };
}
