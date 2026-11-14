// src/hooks.server.ts
import { PocketBaseFactory } from '$lib/server/pocketbase.js';
import { User } from '$lib/models/user.js';
import { redirect, type Handle } from '@sveltejs/kit';

export const handle: Handle = async ({ event, resolve }) => {
	const pb = PocketBaseFactory.create();
	const user = new User(pb, event.cookies);

	user.loadSession();

	event.locals.pb = pb;
	const path = event.url.pathname;
	const isDashboardRoute = path === '/';
	const isAuthRoute =
		path === '/login' || path === '/signup' || path === '/privacy' || path === '/terms';

	if (user.isLoggedIn) {
		event.locals.user = (await user.refresh()) ? user.record : null;
	}

	if (isDashboardRoute && !user.isLoggedIn) {
		throw redirect(303, '/login');
	}

	if (isAuthRoute && user.isLoggedIn) {
		throw redirect(303, '/');
	}

	return resolve(event);
};
