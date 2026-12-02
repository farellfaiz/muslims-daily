/**
 * Garis grafik kecil (sparkline) untuk tracker.
 */
// kurva halus monoton (Fritsch-Carlson): melengkung lembut tanpa melewati titik tertinggi/terendah,
// jadi garis tidak pernah turun di bawah garis dasar
export function smoothPath(pts: (readonly [number, number])[]): string {
	const n = pts.length;
	if (n < 2) return '';
	const f = (v: number) => v.toFixed(2);
	const d = pts.slice(1).map(([x, y], i) => (y - pts[i][1]) / (x - pts[i][0]));
	const m = pts.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
	for (let i = 0; i < n - 1; i++) {
		if (d[i] === 0) {
			m[i] = m[i + 1] = 0;
			continue;
		}
		const a = m[i] / d[i];
		const b = m[i + 1] / d[i];
		const h = a * a + b * b;
		if (h > 9) {
			const t = 3 / Math.sqrt(h);
			m[i] = t * a * d[i];
			m[i + 1] = t * b * d[i];
		}
	}
	let out = `M${f(pts[0][0])} ${f(pts[0][1])}`;
	for (let i = 0; i < n - 1; i++) {
		const [x0, y0] = pts[i];
		const [x1, y1] = pts[i + 1];
		const h = (x1 - x0) / 3;
		out += ` C${f(x0 + h)} ${f(y0 + m[i] * h)} ${f(x1 - h)} ${f(y1 - m[i + 1] * h)} ${f(x1)} ${f(y1)}`;
	}
	return out;
}
