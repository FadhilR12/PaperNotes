import { User } from '$lib/models/user.js';
import { userSchema } from '$lib/validation/user.js';
import type { Actions } from './$types.js';
import { fail, redirect } from '@sveltejs/kit';

export const actions: Actions = {
	create: async ({ request, locals, cookies }) => {
		const formData = await request.formData();
		const submittedValues = Object.fromEntries(formData);
		const result = userSchema.safeParse(submittedValues);
		if (!result.success) {
			const firstNonTermsError = result.error.issues.find((e) => e.path[0] !== 'terms');
			return fail(400, {
				data: {
					name: submittedValues.name?.toString() || '',
					email: submittedValues.email?.toString() || ''
				},
				message: firstNonTermsError?.message,
				errors: result.error.flatten().fieldErrors
			});
		}
		const { name, email, password } = result.data;

		const output = await new User(locals.pb, cookies).register({ name, email, password });

		if (!output.success) {
			return fail(500, {
				data: { name, email },
				message: 'Gagal membuat akun. Email mungkin sudah digunakan.',
				errors: undefined
			});
		}
		throw redirect(303, '/');
	}
};
