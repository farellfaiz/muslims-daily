/**
 * Mengurai CHANGELOG.md untuk halaman Lainnya > Changelog. Hanya bagian versi ("## 1.2.0 (2026-11-30)")
 * yang diambil; pengantar dan aturan versi di atasnya dilewati. Format inline yang dikenali cukup `kode`
 * dan **tebal**, jadi teks tidak perlu dirender sebagai HTML.
 */
export type Inline = { k: 'text' | 'code' | 'bold'; v: string };

export interface ChangeGroup {
	/** judul kelompok, mis. "Baru", "Diubah", "Diperbaiki" */
	title: string;
	items: Inline[][];
}

export interface Release {
	version: string;
	/** tanggal ISO (YYYY-MM-DD) bila ada */
	date: string;
	groups: ChangeGroup[];
}

export function inline(s: string): Inline[] {
	const out: Inline[] = [];
	const re = /`([^`]+)`|\*\*([^*]+)\*\*/g;
	let last = 0;
	for (let m; (m = re.exec(s)); last = re.lastIndex) {
		if (m.index > last) out.push({ k: 'text', v: s.slice(last, m.index) });
		out.push(m[1] !== undefined ? { k: 'code', v: m[1] } : { k: 'bold', v: m[2] });
	}
	if (last < s.length) out.push({ k: 'text', v: s.slice(last) });
	return out;
}

export function parseChangelog(md: string): Release[] {
	const releases: Release[] = [];
	let rel: Release | null = null;
	let group: ChangeGroup | null = null;
	for (const raw of md.split(/\r?\n/)) {
		const line = raw.trimEnd();
		const v = line.match(/^##\s+v?(\d+\.\d+\.\d+)\s*(?:\((\d{4}-\d{2}-\d{2})\))?/);
		if (v) {
			rel = { version: v[1], date: v[2] ?? '', groups: [] };
			releases.push(rel);
			group = null;
			continue;
		}
		if (/^##\s/.test(line)) {
			// judul tingkat dua lain (mis. "Aturan versi"): bukan rilis
			rel = null;
			continue;
		}
		if (!rel) continue;
		const g = line.match(/^###\s+(.+)/);
		if (g) {
			group = { title: g[1].trim(), items: [] };
			rel.groups.push(group);
			continue;
		}
		const item = line.match(/^[-*]\s+(.+)/);
		if (item) {
			if (!group) rel.groups.push((group = { title: '', items: [] }));
			group.items.push(inline(item[1]));
		}
	}
	return releases;
}
