<script lang="ts">
	import { addDays, dateKey, formatTime, tzLabel, dateFormat } from '#lib/date.ts';
	import { PRAYERS, nextPrayer, type DayTimes, type PrayerKey } from '#lib/prayer.ts';
	import { settings, timesForDay, tracker, toast } from '#lib/state/app.svelte.ts';
	import { canCheck, isComplete, isUdzur, togglePrayer, toggleUdzurDay } from '#lib/tracker.ts';
	import Icon from './Icon.svelte';
	import DatePicker from './DatePicker.svelte';
	import { daySpan } from '#lib/periods.ts';
	import { locale, prayerName, tr } from '#lib/i18n.svelte.ts';

	let {
		now,
		today,
		tomorrow,
		offset = $bindable(0)
	}: { now: Date | null; today: DayTimes | null; tomorrow: DayTimes | null; offset?: number } = $props();

	/**
	 * Pemilih hari: 0 = hari ini, -1 = kemarin, dst. Tidak bisa maju melewati hari ini
	 * (salat yang belum terjadi di hari esok tidak dicatat). Mundur dibatasi satu tahun.
	 */
	const MAX_BACK = 365;
	// offset bisa di-bind dari Beranda, supaya kartu ibadah lain ikut hari yang sama
	let dir = $state<1 | -1>(1);
	// Geser baris hanya saat hari diganti, bukan tiap beranda dibuka (bikin isi kedip saat pindah halaman).
	let moved = $state(false);

	const todayKey = $derived(now ? dateKey(now) : '');
	const day = $derived(now ? addDays(new Date(now.toDateString()), offset) : null);
	const key = $derived(day ? dateKey(day) : '');
	const log = $derived(key ? (tracker.value.logs[key] ?? {}) : {});
	const udzur = $derived(key ? isUdzur(tracker.value, key, todayKey) : false);

	// Jadwal hari yang dipilih. Hari ini memakai jadwal yang sudah dihitung beranda.
	const times = $derived.by(() => {
		if (offset === 0 || !day) return today;
		return timesForDay(day, settings.value);
	});

	const fmtDay = $derived(dateFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long' }));
	const label = $derived(
		offset === 0 ? tr('Hari ini', 'Today') : offset === -1 ? tr('Kemarin', 'Yesterday') : day ? fmtDay.format(day) : ''
	);
	const sub = $derived(
		offset >= -1 && day ? fmtDay.format(day) : tr(`${-offset} hari lalu`, `${-offset} days ago`)
	);
	const done5 = $derived(PRAYERS.filter((p) => log[p.key]).length);

	// "Berikutnya" hanya untuk hari ini, dan hanya bila salat itu masih hari ini (lewat Isya = Subuh besok).
	const nextKey = $derived.by(() => {
		if (offset !== 0 || !now || !today || !tomorrow) return null;
		const n = nextPrayer(now, today, tomorrow);
		return n.at.toDateString() === now.toDateString() ? n.key : null;
	});

	function go(step: 1 | -1) {
		const to = offset + step;
		if (to > 0 || to < -MAX_BACK) return;
		moved = true;
		dir = step;
		offset = to;
	}

	// kalender hari: ketuk tanggal di tengah, tiap hari diberi tanda jumlah salat yang tercatat
	let pickOpen = $state(false);
	const base = $derived(now ? new Date(now.toDateString()) : new Date());
	const span = $derived(daySpan(base));
	const minDate = $derived(addDays(base, -MAX_BACK));
	const countOn = (d: Date) => {
		const l = tracker.value.logs[dateKey(d)] ?? {};
		return PRAYERS.filter((p) => l[p.key]).length;
	};
	const markDay = (d: Date) => {
		if (isUdzur(tracker.value, dateKey(d), todayKey)) return 'ud' as const;
		const n = countOn(d);
		return n === 5 ? ('full' as const) : n ? ('part' as const) : ('none' as const);
	};
	const noteDay = (o: number) => {
		const d = addDays(base, o);
		if (isUdzur(tracker.value, dateKey(d), todayKey)) return tr('Udzur', 'Excused');
		return tr(`${countOn(d)}/5 salat tercatat`, `${countOn(d)}/5 prayers logged`);
	};
	function pickDay(o: number) {
		if (o === offset) return;
		moved = true;
		dir = o < offset ? -1 : 1;
		offset = Math.max(-MAX_BACK, Math.min(0, o));
	}

	function backToToday() {
		moved = true;
		dir = 1;
		offset = 0;
	}

	function tapUdzur() {
		if (!key || !now) return;
		tracker.value = toggleUdzurDay(tracker.value, key, now);
		toast.say(
			isUdzur(tracker.value, key, todayKey)
				? tr('Ditandai udzur. Streak kamu aman.', 'Marked as excused. Your streak is safe.')
				: tr('Tanda udzur dihapus.', 'Excused mark removed.')
		);
	}

	let burst = $state<PrayerKey | null>(null);

	// Pintu berlangit tiap waktu: gradasi langit, matahari di posisi waktunya (bulan sabit + bintang untuk Isya),
	// dan bukit krem seperti hero Beranda.
	const SKY: Record<PrayerKey, { a: string; b: string; sun?: [number, number, string]; night?: boolean }> = {
		subuh: { a: '#2E3F66', b: '#E9A88F', sun: [20, 40, '#FFD7B8'], night: true },
		dzuhur: { a: '#5E9FD8', b: '#D8ECFB', sun: [20, 14, '#FFF3C4'] },
		ashar: { a: '#E0A955', b: '#FBE6BE', sun: [29, 24, '#FFF8E2'] },
		maghrib: { a: '#B85670', b: '#F2A37E', sun: [20, 38, '#FFD0A6'] },
		isya: { a: '#131D36', b: '#33456F', night: true }
	};
	const DOOR = 'M1 46V18C1 8 10 2 20 0C30 2 39 8 39 18V46Z';

	// hitung mundur ke salat berikutnya: "1 j 12 m lagi" / "12 mnt lagi"
	const until = (at: Date | undefined) => {
		if (!at || !now) return '';
		const m = Math.max(0, Math.round((at.getTime() - now.getTime()) / 60000));
		const h = Math.floor(m / 60);
		const r = m % 60;
		return h ? tr(`${h} j ${r} m lagi`, `in ${h}h ${r}m`) : tr(`${r} mnt lagi`, `in ${r} min`);
	};

	// Salat yang sudah masuk waktunya bebas dicentang kapan saja (orang sering baru ingat mencatat
	// setelah salat, atau keesokan harinya). Yang belum masuk waktunya dikunci.
	const locked = (p: PrayerKey) => !canCheck(times?.[p], now, !!log[p]);

	function tap(p: PrayerKey) {
		if (!key) return;
		if (locked(p)) {
			const at = times?.[p];
			const name = prayerName(p);
			toast.say(
				at
					? tr(`Waktu ${name} belum masuk. Masuk pukul ${formatTime(at)}.`, `It's not ${name} time yet. It starts at ${formatTime(at)}.`)
					: tr(`Waktu ${name} belum masuk.`, `It's not ${name} time yet.`)
			);
			return;
		}
		const was = isComplete(tracker.value.logs[key]);
		tracker.value = togglePrayer(tracker.value, key, p);
		if (tracker.value.logs[key]?.[p]) {
			burst = p;
			setTimeout(() => (burst = null), 650);
		}
		if (!was && isComplete(tracker.value.logs[key]))
			toast.say(
				offset === 0
					? tr('Lima waktu lengkap hari ini. Streak bertambah.', 'All five prayers done today. Your streak grows.')
					: tr('Lima waktu lengkap. Streak diperbarui.', 'All five prayers done. Streak updated.')
			);
	}

	// Geser kiri/kanan di kartu untuk ganti hari (HP).
	let startX = 0;
	let startY = 0;
	const onStart = (e: TouchEvent) => {
		startX = e.touches[0].clientX;
		startY = e.touches[0].clientY;
	};
	const onEnd = (e: TouchEvent) => {
		const dx = e.changedTouches[0].clientX - startX;
		const dy = e.changedTouches[0].clientY - startY;
		if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx > 0 ? -1 : 1);
	};
</script>

<div class="card list" class:udzur data-tour="catatan" role="group" aria-label={tr('Catatan salat per hari', 'Daily prayer log')} ontouchstart={onStart} ontouchend={onEnd}>
	<div class="days" data-tour="hari">
		<button class="arrow press" aria-label={tr('Hari sebelumnya', 'Previous day')} onclick={() => go(-1)} disabled={offset <= -MAX_BACK}>
			<Icon name="back" size={18} />
		</button>
		<button class="day press" aria-live="polite" aria-haspopup="dialog" aria-label={tr(`${label}, pilih tanggal`, `${label}, pick a date`)} onclick={() => (pickOpen = true)}>
			<div class="dl">{label}<span class="cal"><Icon name="calendar" size={13} /></span></div>
			<div class="ds">
				{#if offset !== 0}{sub}{:else}{day ? fmtDay.format(day) : ' '}{/if}
				<span class="dot"></span>
					{#if udzur}<span class="num">{tr('Udzur', 'Excused')}</span>{:else}
						<span class="mr" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" class="mt" /><circle cx="12" cy="12" r="9" class="ma" class:zero={!done5} pathLength="100" stroke-dasharray="{(done5 / 5) * 100} 100" /></svg></span>
						<span class="num">{done5}/5</span>
					{/if}
			</div>
		</button>
		<button class="arrow press" aria-label={tr('Hari berikutnya', 'Next day')} onclick={() => go(1)} disabled={offset >= 0}>
			<Icon name="chevron" size={18} />
		</button>
	</div>

	{#key key}
		<div class:slide={moved} style:--from="{dir * 24}px">
			<div class="rows">
			{#each PRAYERS as p, pi (p.key)}
				{@const done = !!log[p.key]}
				{@const lock = now !== null && locked(p.key)}
				{@const sky = SKY[p.key]}
					<button
						class="row"
						style:--pa={sky.a}
						style:--pb={sky.b}
						class:next={p.key === nextKey && !done}
					class:done
					class:lock
					aria-pressed={done}
					aria-disabled={lock}
					onclick={() => tap(p.key)}
				>
					<svg class="sky" viewBox="0 0 40 46" aria-hidden="true">
							<defs>
								<linearGradient id="sky-{p.key}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color={sky.a} /><stop offset="1" stop-color={sky.b} /></linearGradient>
								<clipPath id="sky-c-{p.key}"><path d={DOOR} /></clipPath>
							</defs>
							<path d={DOOR} fill="url(#sky-{p.key})" />
							<g clip-path="url(#sky-c-{p.key})">
								{#if sky.night}
									<g fill="#fff"><circle cx="9" cy="13" r=".8" opacity=".8" /><circle cx="30" cy="10" r=".6" opacity=".6" /><circle cx="14" cy="24" r=".5" opacity=".5" /><circle cx="31" cy="21" r=".7" opacity=".7" /></g>
								{/if}
								{#if sky.sun}
									<circle cx={sky.sun[0]} cy={sky.sun[1]} r="9" fill={sky.sun[2]} opacity=".25" />
									<circle cx={sky.sun[0]} cy={sky.sun[1]} r="5.5" fill={sky.sun[2]} />
								{:else}
									<path d="M27 10a6 6 0 1 0 2 10a5 5 0 1 1-2-10z" fill="#F6E7B8" />
								{/if}
								<path d="M-2 40C8 35 14 37 20 39C27 36 33 35 42 38V48H-2Z" fill="#FBF1E6" opacity=".95" />
								<path d="M-2 43C10 40 24 41 42 42V48H-2Z" fill="#F3E2CF" />
							</g>
							<path d="M4 45V18.5C4 10 11 5 20 3.3C29 5 36 10 36 18.5V45" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".9" />
						</svg>
						<span class="txt">
							<span class="nm">{prayerName(p.key)}</span>
						{#if times}<span class="tm num">{formatTime(times[p.key])} {now ? tzLabel(now) : ''}</span>{:else}<span class="tm" aria-label={tr('memuat', 'loading')}><span class="shimmer sk-tm" style:animation-delay="{pi * 0.12}s"></span></span>{/if}
					</span>
					{#if !done && p.key === nextKey}<span class="tag soon">{until(times?.[p.key]) || tr('Berikutnya', 'Next')}</span>{/if}
					<span class="chk" aria-hidden="true">
						<Icon name="check" size={16} stroke={2.6} />
						{#if burst === p.key}
							<span class="burst">
								{#each Array(8) as _, i (i)}
									<i style:--x="{Math.cos((i * Math.PI) / 4) * 26}px" style:--y="{Math.sin((i * Math.PI) / 4) * 26}px"></i>
								{/each}
							</span>
						{/if}
					</span>
				</button>
			{/each}
			</div>
			<!-- Di luar .rows supaya tetap bisa diketuk saat kelima salat diredupkan. -->
			<div class="uz" class:on={udzur} data-tour="udzur">
				<span>
					{udzur
						? tr('Hari udzur. Streak kamu aman.', 'Excused day. Your streak is safe.')
						: tr('Lagi haid atau nifas?', 'On your period or postpartum?')}
				</span>
				<button class="press" onclick={tapUdzur}>{#if !udzur}<Icon name="moon" size={13} />{/if}{udzur ? tr('Batalkan', 'Undo') : tr('Tandai udzur', 'Mark excused')}</button>
			</div>
		</div>
	{/key}

	{#if offset !== 0}
		<button class="back-today" onclick={backToToday}>{tr('Kembali ke hari ini', 'Back to today')}</button>
	{/if}
</div>

<!-- di luar kartu: sentuhan di lembar tidak ikut dibaca sebagai geser hari -->
<DatePicker
	bind:open={pickOpen}
	title={tr('Pilih hari', 'Pick a day')}
	{span}
	today={base}
	{offset}
	{minDate}
	mark={markDay}
	noteAt={noteDay}
	cta={tr('Buka', 'Open')}
	onpick={pickDay}
/>

<style>
	.list {
		padding: 6px;
		overflow: hidden;
	}
	.days {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 6px 4px 10px;
		border-bottom: 1px solid var(--line);
		margin-bottom: 4px;
	}
	.arrow {
		width: 38px;
		height: 38px;
		flex: none;
		border-radius: 12px;
		display: grid;
		place-items: center;
		background: var(--sunk);
		color: var(--navy);
		transition: opacity 0.2s;
	}
	.arrow:disabled {
		opacity: 0.3;
		cursor: default;
	}
	.day {
		flex: 1;
		text-align: center;
		min-width: 0;
		padding: 4px 6px;
		border-radius: 12px;
		transition: background 0.2s var(--ease);
	}
	.day:hover {
		background: var(--sunk);
	}
	.cal {
		display: inline-grid;
		margin-left: 6px;
		vertical-align: 1px;
		color: var(--navy);
		opacity: 0.7;
	}
	.dl {
		font-family: var(--f-disp);
		font-size: 17px;
		font-weight: 500;
		letter-spacing: -0.01em;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.ds {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		font-size: 11.5px;
		font-weight: 600;
		color: var(--ink2);
		margin-top: 1px;
	}
	.dot {
		width: 3px;
		height: 3px;
		border-radius: 50%;
		background: var(--ink3);
	}
	.udzur .rows {
		opacity: 0.45;
		pointer-events: none;
	}
	/* Sengaja beda dari baris salat: udzur keterangan hari itu, bukan salat keenam. */
	.uz {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		margin-top: 4px;
		padding: 8px 8px 6px 10px;
		border-top: 1px solid var(--line);
		font-size: 12.5px;
		font-weight: 600;
		color: var(--ink2);
		transition:
			background 0.25s,
			color 0.25s;
	}
	.uz button {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 32px;
		padding: 0 13px;
		border-radius: 999px;
		background: var(--plum-soft);
		color: var(--plum-ink);
		font-size: 12px;
		font-weight: 800;
	}
	.uz.on {
		padding-top: 7px;
		padding-bottom: 7px;
		border-top-color: transparent;
		border-radius: 14px;
		background: var(--peach-soft);
		color: var(--peach-ink);
	}
	.uz.on button {
		background: var(--card);
		color: var(--peach-ink);
	}
	.slide {
		animation: slide 0.32s var(--ease) both;
	}
	@keyframes slide {
		from {
			opacity: 0;
			transform: translateX(var(--from));
		}
	}
	.row {
		width: 100%;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 9px 10px;
		border-radius: 14px;
		text-align: left;
		transition: background 0.25s;
	}
	.row + .row {
		border-top: 1px dashed var(--line);
	}
	/* salat berikutnya: gradasi lembut warna langitnya */
	.row.next {
		background: linear-gradient(90deg, color-mix(in srgb, var(--pb) 42%, var(--card)), var(--card));
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pa) 26%, transparent);
		border-top-color: transparent;
	}
	.row.next + .row {
		border-top-color: transparent;
	}
	/* pintu berlangit: salat berikutnya berwarna penuh; yang lain tetap berwarna tapi dilembutkan
	   (saturasi turun, sedikit lebih terang) supaya daftar tidak ramai */
	.sky {
		width: 32px;
		height: 37px;
		flex: none;
		filter: saturate(0.45) brightness(1.1) contrast(0.82) drop-shadow(0 1px 2px rgb(34 56 79 / 0.1));
		opacity: 0.85;
		transition:
			opacity 0.3s var(--ease),
			filter 0.45s var(--ease);
	}
	.row.next .sky {
		filter: drop-shadow(0 2px 3px rgb(34 56 79 / 0.16));
		opacity: 1;
	}
	.lock:not(.next) .sky {
		opacity: 0.75;
	}
	/* cincin kecil hitungan salat di header */
	.mr {
		width: 15px;
		height: 15px;
		display: grid;
	}
	.mr svg {
		width: 100%;
		height: 100%;
		transform: rotate(-90deg);
	}
	.mt,
	.ma {
		fill: none;
		stroke-width: 3.4;
	}
	.mt {
		stroke: var(--line-strong);
	}
	.ma {
		stroke: var(--navy);
		stroke-linecap: round;
		transition:
			stroke-dasharray 0.5s var(--ease),
			stroke-opacity 0.2s;
	}
	.ma.zero {
		stroke-opacity: 0;
	}
	.txt {
		flex: 1;
		display: flex;
		flex-direction: column;
	}
	.nm {
		font-weight: 700;
		font-size: 14.5px;
	}
	.tm {
		font-size: 12px;
		color: var(--ink2);
	}
	.sk-tm {
		width: 64px;
		height: 10px;
	}
	.tag {
		font-size: 11px;
		font-weight: 800;
		padding: 3px 8px;
		border-radius: 999px;
		background: var(--navy-soft);
		color: var(--navy);
	}
	.tag.soon {
		background: var(--card);
		color: color-mix(in srgb, var(--pa) 85%, var(--ink));
		box-shadow: 0 1px 3px rgb(0 0 0 / 0.06);
	}
	.chk {
		position: relative;
		width: 34px;
		height: 34px;
		flex: none;
		border-radius: 50%;
		border: 1.6px solid var(--line-strong);
		display: grid;
		place-items: center;
		color: transparent;
		transition: all 0.3s var(--ease);
	}
	/* Belum masuk waktu: lingkaran putus-putus dan redup, tanda belum bisa dicentang. */
	.lock .chk {
		border-style: dashed;
		opacity: 0.5;
	}
	.lock:not(.next) .nm {
		color: var(--ink2);
	}
	/* sudah salat: centang satu warna (navy) untuk semua waktu, nama dicoret tipis */
	.done .chk {
		background: var(--navy);
		border: 1.6px solid var(--navy);
		color: var(--on-navy);
	}
	.done .nm {
		color: var(--ink3);
		text-decoration: line-through;
		text-decoration-thickness: 1.5px;
		text-decoration-color: color-mix(in srgb, var(--ink3) 55%, transparent);
	}
	.burst {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.burst i {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 5px;
		height: 5px;
		margin: -2.5px;
		background: var(--peach);
		border-radius: 1.5px;
		transform: rotate(45deg);
		animation: bst 0.6s var(--ease) forwards;
	}
	@keyframes bst {
		to {
			transform: translate(var(--x), var(--y)) rotate(45deg) scale(0.2);
			opacity: 0;
		}
	}
	.back-today {
		display: block;
		margin: 6px auto 6px;
		padding: 8px 14px;
		border-radius: 999px;
		font-size: 12px;
		font-weight: 800;
		color: var(--navy);
		background: var(--sunk);
	}
</style>
