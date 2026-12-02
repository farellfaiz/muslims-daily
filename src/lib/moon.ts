/**
 * Fase bulan untuk hero malam. Dihitung secara astronomis dari tanggal (umur bulan sejak bulan baru),
 * bukan dari tanggal Hijriah, supaya bentuknya tetap benar walau penanggalan beda satu hari.
 * Akurasinya sekitar setengah hari, cukup untuk bentuk sabit/separuh/cembung/purnama di layar.
 */

/** Panjang bulan sinodis (bulan baru ke bulan baru), dalam hari. */
export const SYNODIC = 29.530588853;
/** Bulan baru acuan: 6 Januari 2000 18.14 UTC. */
const REF_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);

/** Umur bulan dalam hari, 0 (bulan baru) sampai ~29,5. */
export function moonAge(d: Date): number {
	const days = (d.getTime() - REF_NEW_MOON) / 864e5;
	return ((days % SYNODIC) + SYNODIC) % SYNODIC;
}

/** Bagian piringan yang terang, 0 (bulan baru) sampai 1 (purnama). */
export const illumination = (age: number) => (1 - Math.cos((2 * Math.PI * age) / SYNODIC)) / 2;

export type MoonPhase = 'baru' | 'sabit-awal' | 'separuh-awal' | 'cembung-awal' | 'purnama' | 'cembung-akhir' | 'separuh-akhir' | 'sabit-akhir';

/** Nama fase dari umur bulan. Separuh dan purnama diberi rentang sekitar satu hari. */
export function moonPhase(age: number): MoonPhase {
	if (age < 1 || age >= 28.5) return 'baru';
	if (age < 6.4) return 'sabit-awal';
	if (age < 8.4) return 'separuh-awal';
	if (age < 13.8) return 'cembung-awal';
	if (age < 15.8) return 'purnama';
	if (age < 21.1) return 'cembung-akhir';
	if (age < 23.1) return 'separuh-akhir';
	return 'sabit-akhir';
}

/**
 * Path SVG bagian bulan yang terang, untuk lingkaran berpusat (cx, cy) berjari-jari r.
 * Tepi luar = setengah lingkaran di sisi terang (kanan saat membesar, kiri saat mengecil);
 * garis batas terang-gelap = setengah elips dengan rx = r·|cos(2π·fase)|.
 */
export function litPath(age: number, cx: number, cy: number, r: number): string {
	const p = age / SYNODIC;
	const c = Math.cos(2 * Math.PI * p);
	const rx = Math.abs(c) * r;
	const waxing = p < 0.5;
	const outer = waxing ? 1 : 0;
	// sabit: batas melengkung ke sisi terang; cembung: ke sisi gelap
	const term = waxing ? (c > 0 ? 0 : 1) : c > 0 ? 1 : 0;
	const f = (n: number) => +n.toFixed(2);
	return `M${f(cx)} ${f(cy - r)}A${f(r)} ${f(r)} 0 0 ${outer} ${f(cx)} ${f(cy + r)}A${f(rx)} ${f(r)} 0 0 ${term} ${f(cx)} ${f(cy - r)}Z`;
}

/** Empat fase utama dan umurnya (hari sejak bulan baru). */
const MAIN: { phase: MoonPhase; at: number }[] = [
	{ phase: 'separuh-awal', at: SYNODIC / 4 },
	{ phase: 'purnama', at: SYNODIC / 2 },
	{ phase: 'separuh-akhir', at: (SYNODIC * 3) / 4 },
	{ phase: 'baru', at: SYNODIC }
];

/**
 * Fase utama berikutnya (bulan baru, separuh awal, purnama, separuh akhir) dan jaraknya dalam hari.
 * Fase yang tinggal kurang dari sehari sudah dinamai sebagai fase sekarang (lihat moonPhase), jadi yang
 * ditampilkan fase sesudahnya; dengan begitu jaraknya selalu minimal "besok".
 */
export function nextMainPhase(age: number): { phase: MoonPhase; days: number } {
	let best = { phase: MAIN[0].phase, days: Infinity };
	for (const m of MAIN) {
		const d = (((m.at - age) % SYNODIC) + SYNODIC) % SYNODIC;
		if (d >= 1 && d < best.days) best = { phase: m.phase, days: d };
	}
	return best;
}
