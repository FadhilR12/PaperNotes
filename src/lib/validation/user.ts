import { z } from 'zod';

export const userSchema = z.object({
	name: z.string().trim().min(1, 'Lengkapi semua kolom sebelum mengirim.'),
	email: z
		.string()
		.trim()
		.min(1, 'Lengkapi semua kolom sebelum mengirim.')
		.email('Format email tidak valid.'),
	password: z
		.string()
		.trim()
		.nonempty('Lengkapi semua kolom sebelum mengirim.')
		.min(8, 'Kata sandi minimal 8 karakter.'),
	terms: z.literal('on', 'Kamu harus menyetujui syarat dan ketentuan.')
});

export const userLoginSchema = z.object({
	email: z
		.string()
		.trim()
		.min(1, 'Lengkapi semua kolom sebelum mengirim.')
		.email('Format email tidak valid.'),
	password: z.string().trim().nonempty('Lengkapi semua kolom sebelum mengirim.')
});
