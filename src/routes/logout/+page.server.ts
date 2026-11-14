import { User } from '$lib/models/user.js';
import { redirect } from '@sveltejs/kit';
import type { Actions } from './$types.js';

export const actions: Actions = {
	default: async ({ cookies, locals }) => {
		new User(locals.pb, cookies).logout();
		redirect(303, '/login');
	}
};
