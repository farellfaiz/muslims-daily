/**
 * Nama, keterangan, ikon, dan warna tiap ibadah di tracker. Lima warna yang jelas berbeda: navy (salat wajib),
 * coral (salat sunnah), emas (Al-Qur'an, sama dengan menu Beranda), ungu (puasa), teal (sedekah).
 */
import type { IconName } from './components/Icon.svelte';
import type { IbadahKey, PuasaKind, RawatibKey, SunnahKey } from './ibadah.ts';

export type Tone = 'navy' | 'coral' | 'gold' | 'plum' | 'teal';

type T = (id: string, en: string) => string;

export function ibadahInfo(k: IbadahKey, t: T): { name: string; note: string; icon: IconName; tone: Tone } {
	switch (k) {
		case 'wajib':
			return { name: t('Salat wajib', 'Obligatory prayers'), note: t('Lima waktu', 'Five daily prayers'), icon: 'mosque', tone: 'navy' };
		case 'sunnah':
			return { name: t('Salat sunnah', 'Sunnah prayers'), note: t('Dhuha, tahajjud, witir, rawatib', 'Duha, tahajjud, witr, rawatib'), icon: 'sunrise', tone: 'coral' };
		case 'quran':
			return { name: t("Baca Al-Qur'an", 'Reading the Quran'), note: t('Halaman atau ayat per hari', 'Pages or verses a day'), icon: 'book', tone: 'gold' };
		case 'puasa':
			return { name: t('Puasa', 'Fasting'), note: t('Ramadan, Senin-Kamis, dan lainnya', 'Ramadan, Mondays and Thursdays, and more'), icon: 'moon', tone: 'plum' };
		case 'sedekah':
			return { name: t('Sedekah', 'Charity'), note: t('Sudah atau belum, nominal opsional', 'Done or not, amount optional'), icon: 'hand', tone: 'teal' };
	}
}

export function sunnahInfo(k: SunnahKey, t: T): { name: string; icon: IconName } {
	switch (k) {
		case 'dhuha':
			return { name: 'Dhuha', icon: 'sunrise' };
		case 'tahajjud':
			return { name: 'Tahajjud', icon: 'stars' };
		case 'witir':
			return { name: t('Witir', 'Witr'), icon: 'moon' };
		case 'rawatib':
			return { name: 'Rawatib', icon: 'mosque' };
	}
}

export function rawatibName(k: RawatibKey, prayer: (p: 'subuh' | 'dzuhur' | 'maghrib' | 'isya') => string, t: T): string {
	const [w, p] = k.split('-') as ['q' | 'b', 'subuh' | 'dzuhur' | 'maghrib' | 'isya'];
	return `${w === 'q' ? t('Qabliyah', 'Before') : t("Ba'diyah", 'After')} ${prayer(p)}`;
}

export function puasaName(k: PuasaKind, t: T): string {
	switch (k) {
		case 'ramadan':
			return 'Ramadan';
		case 'qadha':
			return t('Qadha', 'Make-up');
		case 'senin-kamis':
			return t('Senin-Kamis', 'Monday/Thursday');
		case 'ayyamul-bidh':
			return 'Ayyamul bidh';
		case 'arafah':
			return 'Arafah';
		case 'asyura':
			return t('Asyura', 'Ashura');
		case 'lain':
			return t('Sunnah lain', 'Other voluntary');
	}
}

/** Rupiah ringkas: 25000 -> "Rp25.000", 1500000 -> "Rp1,5 jt". */
export function rupiah(n: number, short = false): string {
	if (short && n >= 1_000_000) return `Rp${(n / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
	if (short && n >= 10_000) return `Rp${Math.round(n / 1000).toLocaleString('id-ID')} rb`;
	return `Rp${n.toLocaleString('id-ID')}`;
}
