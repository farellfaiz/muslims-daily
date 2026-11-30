/**
 * Pilihan huruf Arab (Lainnya > Huruf Arab). Semuanya font OFL dari fontsource yang sudah dicek memuat
 * seluruh tanda mushaf yang dipakai data quran.com (waqaf, mim kecil, tanwin terbuka U+08F0 sampai U+08F2).
 *
 * Variabel CSS --f-ar (doa, dzikir) dan --f-quran (ayat) dipasang lewat <html data-arfont="..."> di
 * src/app.css; atributnya diisi skrip kecil di app.html sebelum halaman digambar, lalu oleh layout.
 * Hanya font bawaan yang di-precache; font lain disimpan service worker saat pertama dipakai.
 */
export type ArabicFontKey = 'amiri' | 'scheherazade' | 'noto' | 'harmattan';

export const DEFAULT_ARABIC_FONT: ArabicFontKey = 'scheherazade';

export interface ArabicFont {
	key: ArabicFontKey;
	name: string;
	/** font-family untuk teks ayat (preview di halaman pengaturan) */
	family: string;
	note: string;
	noteEn: string;
}

export const ARABIC_FONTS: ArabicFont[] = [
	{
		key: 'scheherazade',
		name: 'Scheherazade New',
		family: "'Scheherazade New', serif",
		note: 'Naskh yang jelas dan agak besar, harakatnya lega.',
		noteEn: 'A clear, slightly larger naskh with roomy vowel marks.'
	},
	{
		key: 'amiri',
		name: 'Amiri',
		family: "'Amiri Quran', 'Amiri', serif",
		note: 'Naskh klasik. Ayat memakai Amiri Quran yang dibuat khusus untuk mushaf.',
		noteEn: 'Classic naskh. Verses use Amiri Quran, made especially for the mushaf.'
	},
	{
		key: 'noto',
		name: 'Noto Naskh Arabic',
		family: "'Noto Naskh Arabic', serif",
		note: 'Lebih modern dan rapi, mirip huruf Arab di HP.',
		noteEn: 'More modern and tidy, close to the Arabic text on phones.'
	},
	{
		key: 'harmattan',
		name: 'Harmattan',
		family: "'Harmattan', serif",
		note: 'Huruf tebal dan besar, enak untuk mata yang kurang awas.',
		noteEn: 'Bold, large letters that are easy on tired eyes.'
	}
];

export const fontByKey = (k: string) => ARABIC_FONTS.find((f) => f.key === k) ?? ARABIC_FONTS.find((f) => f.key === DEFAULT_ARABIC_FONT)!;
