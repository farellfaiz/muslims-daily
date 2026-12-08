import { tr } from './i18n.svelte.ts';

export const PASSWORD_MIN = 8;

/** Pesan untuk kode galat dari server akun (account/) atau dari hasil login Google. */
export function accountMessage(code: string): string {
	switch (code) {
		case 'email':
			return tr('Email-nya belum benar.', "That email doesn't look right.");
		case 'password':
			return tr(`Password minimal ${PASSWORD_MIN} karakter.`, `Password needs at least ${PASSWORD_MIN} characters.`);
		case 'exists':
			return tr('Email ini sudah terdaftar. Coba masuk.', 'This email already has an account. Try signing in.');
		case 'wrong':
			return tr('Email atau password salah.', 'Wrong email or password.');
		case 'google-only':
			return tr(
				'Akun ini dibuat lewat Google. Masuk pakai Google, atau pasang password dulu dari HP yang sudah masuk.',
				'This account was made with Google. Continue with Google, or set a password from a phone that is signed in.'
			);
		case 'limit':
			return tr('Terlalu banyak percobaan. Coba lagi 15 menit lagi.', 'Too many tries. Try again in 15 minutes.');
		case 'offline':
			return tr('Belum ada internet. Coba lagi nanti.', 'No internet yet. Try again later.');
		case 'cancelled':
			return tr('Masuk lewat Google dibatalkan.', 'Google sign-in was cancelled.');
		case 'expired':
			return tr('Kelamaan, sesinya habis. Ulangi lagi.', 'That took too long. Please try again.');
		case 'email-taken':
			return tr('Email ini sudah dipakai akun Google lain.', 'This email is already linked to another Google account.');
		case 'google-off':
			return tr('Masuk lewat Google belum tersedia.', "Google sign-in isn't available yet.");
		default:
			return tr('Ada yang tidak beres di server. Coba lagi sebentar lagi.', 'Something went wrong on our side. Try again in a bit.');
	}
}
