/**
 * Teks data (Al-Qur'an, doa) sesuai bahasa aktif. Terpisah dari i18n.svelte.ts supaya hanya ikut
 * halaman yang memakainya, tidak masuk bundel bersama semua halaman.
 */
import { trText } from './i18n.svelte.ts';

/** Terjemahan ayat sesuai bahasa: Kemenag atau Saheeh International. */
export const ayatTr = (v: { t: string; e?: string }) => trText(v.t, v.e);

/** Arti nama surat sesuai bahasa. */
export const suratArti = (s: { arti: string; artiEn?: string }) => trText(s.arti, s.artiEn);

/** Judul doa sesuai bahasa. */
export const doaTitle = (d: { title: string; titleEn?: string }) => trText(d.title, d.titleEn);

/** Terjemahan bacaan doa sesuai bahasa. */
export const readingTr = (p: { translation: string; translationEn?: string }) => trText(p.translation, p.translationEn);

/** Subjudul pemisah doa sesuai bahasa. */
export const headingText = (p: { heading: string; headingEn?: string }) => trText(p.heading, p.headingEn);

/** Nama kategori doa sesuai bahasa: lengkap ("Doa Keseharian") atau pendek ("Keseharian"). */
export const catName = (c: { name: string; nameEn: string }) => trText(c.name, c.nameEn);
export const catShort = (c: { short: string; shortEn: string }) => trText(c.short, c.shortEn);
