import PocketBase, { ClientResponseError } from 'pocketbase';
import type { Cookies } from '@sveltejs/kit';
import { dev } from '$app/environment';
import type { AuthenticateInput } from '../repository/type.js';

export type RegisterInput = {
	name: string;
	email: string;
	password: string;
};

export type AuthResult =
	| { success: true }
	| { success: false; reason: 'invalid_creds' | 'internal_server_error'; message?: string };

export class User {
	static readonly COOKIE_NAME = 'pb_auth';
	static readonly MAX_AGE = 7 * 86400;

	private pb: PocketBase;
	private cookies: Cookies;

	constructor(pb: PocketBase, cookies: Cookies) {
		this.pb = pb;
		this.cookies = cookies;
	}

	get isLoggedIn(): boolean {
		return this.pb.authStore.isValid;
	}

	get record() {
		return this.pb.authStore.record;
	}

	async register(input: RegisterInput): Promise<AuthResult> {
		try {
			await this.pb.collection('users').create({
				email: input.email,
				emailVisibility: true,
				name: input.name,
				password: input.password,
				passwordConfirm: input.password
			});
			await this.pb.collection('users').authWithPassword(input.email, input.password);
			this.saveSession();
			return { success: true };
		} catch (error) {
			return {
				success: false,
				reason: 'internal_server_error',
				message: (error as Error).message
			};
		}
	}

	async login(input: AuthenticateInput): Promise<AuthResult> {
		try {
			await this.pb.collection('users').authWithPassword(input.email, input.password);
			this.saveSession();
			return { success: true };
		} catch (error) {
			if (error instanceof ClientResponseError && error.status == 400) {
				return { success: false, reason: 'invalid_creds' };
			}
			return {
				success: false,
				reason: 'internal_server_error',
				message: (error as Error)?.message ?? ''
			};
		}
	}

	logout(): void {
		this.pb.authStore.clear();
		this.cookies.delete(User.COOKIE_NAME, { path: '/' });
	}

	async refresh(): Promise<boolean> {
		if (!this.isLoggedIn) return false;
		try {
			await this.pb.collection('users').authRefresh();
			this.saveSession();
			return true;
		} catch {
			this.logout();
			return false;
		}
	}

	loadSession(): void {
		const storedAuth = this.cookies.get(User.COOKIE_NAME);
		if (!storedAuth) return;

		try {
			const { token, record } = JSON.parse(storedAuth);
			this.pb.authStore.save(token, record);
		} catch {
			this.logout();
		}
	}

	private saveSession(): void {
		if (!this.pb.authStore.isValid || !this.pb.authStore.record) {
			this.logout();
			return;
		}

		this.cookies.set(
			User.COOKIE_NAME,
			JSON.stringify({ token: this.pb.authStore.token, record: this.pb.authStore.record }),
			{ path: '/', httpOnly: true, sameSite: 'lax', secure: !dev, maxAge: User.MAX_AGE }
		);
	}
}
