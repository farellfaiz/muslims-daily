import { addDays, daysBetween, formatLong, formatMonthYear, formatRange } from '#lib/date.ts';
import { locale, tr } from '#lib/i18n.svelte.ts';

/**
 * Satuan waktu untuk DatePicker dan PeriodNav. Semua periode dinyatakan sebagai offset (0 = periode yang
 * memuat hari ini, -1 = satu periode sebelumnya, dst.). Tiap jenis tahu cara mengubah tanggal → offset,
 * offset → rentang tanggal, dan offset → label.
 *  - day:    satu hari (catat salat di Beranda);
 *  - range:  blok N hari yang berakhir di hari ini (7 atau 14 hari terakhir), atau pekan Senin–Minggu;
 *  - month:  satu bulan kalender (Puasa, Sedekah, kalender bulanan);
 *  - months: blok beberapa pekan yang panjang (heatmap 6 bulan), dipilih per bulan.
 */
export type SpanKind = 'day' | 'range' | 'month' | 'months';
export type Span = {
	kind: SpanKind;
	toOffset: (d: Date) => number;
	rangeAt: (o: number) => [Date, Date];
	labelAt: (o: number) => string;
	/** pintasan di atas kalender */
	chips: { o: number; label: string }[];
};

const day0 = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const monday = (d: Date) => addDays(day0(d), -((d.getDay() + 6) % 7));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function daySpan(today: Date): Span {
	const t = day0(today);
	const at = (o: number) => addDays(t, o);
	const labelAt = (o: number) => (o === 0 ? tr('Hari ini', 'Today') : o === -1 ? tr('Kemarin', 'Yesterday') : formatLong(at(o), locale()));
	return {
		kind: 'day',
		toOffset: (d) => -daysBetween(d, t),
		rangeAt: (o) => [at(o), at(o)],
		labelAt,
		chips: [0, -1].map((o) => ({ o, label: labelAt(o) }))
	};
}

/** Blok N hari berurutan yang berakhir di hari ini; blok sebelumnya bergeser N hari. */
export function rollingSpan(today: Date, n: number): Span {
	const t = day0(today);
	const rangeAt = (o: number): [Date, Date] => [addDays(t, o * n - (n - 1)), addDays(t, o * n)];
	const labelAt = (o: number) => (o === 0 ? tr(`${n} hari terakhir`, `Last ${n} days`) : formatRange(...rangeAt(o), locale()));
	return {
		kind: 'range',
		toOffset: (d) => -Math.floor(daysBetween(d, t) / n),
		rangeAt,
		labelAt,
		chips: [
			{ o: 0, label: labelAt(0) },
			{ o: -1, label: tr(`${n} hari sebelumnya`, `Previous ${n} days`) },
			{ o: -2, label: labelAt(-2) }
		]
	};
}

/** Pekan Senin–Minggu. */
export function weekSpan(today: Date): Span {
	const m0 = monday(today);
	const rangeAt = (o: number): [Date, Date] => [addDays(m0, o * 7), addDays(m0, o * 7 + 6)];
	const labelAt = (o: number) => (o === 0 ? tr('Pekan ini', 'This week') : o === -1 ? tr('Pekan lalu', 'Last week') : formatRange(...rangeAt(o), locale()));
	return {
		kind: 'range',
		toOffset: (d) => -Math.floor(daysBetween(monday(d), m0) / 7),
		rangeAt,
		labelAt,
		chips: [0, -1, -2].map((o) => ({ o, label: labelAt(o) }))
	};
}

export function monthSpan(today: Date): Span {
	const first = (o: number) => new Date(today.getFullYear(), today.getMonth() + o, 1);
	const labelAt = (o: number) => cap(formatMonthYear(first(o), locale()));
	return {
		kind: 'month',
		toOffset: (d) => (d.getFullYear() - today.getFullYear()) * 12 + (d.getMonth() - today.getMonth()),
		rangeAt: (o) => [first(o), new Date(today.getFullYear(), today.getMonth() + o + 1, 0)],
		labelAt,
		chips: [
			{ o: 0, label: tr('Bulan ini', 'This month') },
			{ o: -1, label: tr('Bulan lalu', 'Last month') }
		]
	};
}

/** Blok `weeks` pekan (Senin–Minggu) yang memuat hari ini, seperti heatmap; dipilih per bulan. */
export function weeksSpan(today: Date, weeks: number): Span {
	const m0 = monday(today);
	const months = Math.round((weeks * 7) / 30.4);
	const rangeAt = (o: number): [Date, Date] => {
		const lastMon = addDays(m0, o * weeks * 7);
		return [addDays(lastMon, -(weeks - 1) * 7), addDays(lastMon, 6)];
	};
	const labelAt = (o: number) => (o === 0 ? tr(`${months} bulan terakhir`, `Last ${months} months`) : formatRange(...rangeAt(o), locale()));
	return {
		kind: 'months',
		toOffset: (d) => -Math.floor(daysBetween(monday(d), m0) / 7 / weeks),
		rangeAt,
		labelAt,
		chips: [
			{ o: 0, label: labelAt(0) },
			{ o: -1, label: tr(`${months} bulan sebelumnya`, `Previous ${months} months`) },
			{ o: -2, label: labelAt(-2) }
		]
	};
}
