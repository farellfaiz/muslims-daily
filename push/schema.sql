-- Langganan notifikasi adzan. Satu baris per langganan push browser, tanpa akun.
-- Jalankan: npx wrangler d1 execute muslims-daily-push --remote --file=schema.sql
CREATE TABLE IF NOT EXISTS subs (
	id TEXT PRIMARY KEY,         -- sha256(endpoint), hex
	endpoint TEXT NOT NULL,      -- URL layanan push browser (Apple/Google/Mozilla)
	p256dh TEXT NOT NULL,        -- kunci enkripsi dari browser
	auth TEXT NOT NULL,          -- rahasia enkripsi dari browser
	config TEXT NOT NULL,        -- JSON PushConfig: lokasi dibulatkan, metode, koreksi, zona waktu, bahasa, pilihan adzan
	next_at INTEGER,             -- kapan notifikasi berikutnya dikirim (ms epoch), NULL = tidak ada
	next TEXT,                   -- JSON PushAlert yang akan dikirim
	fails INTEGER NOT NULL DEFAULT 0,
	updated_at INTEGER NOT NULL  -- terakhir disegarkan aplikasi (ms epoch)
);
CREATE INDEX IF NOT EXISTS subs_next_at ON subs (next_at);
