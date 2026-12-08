-- Akun dan sinkron Muslims Daily.
-- Jalankan: npx wrangler d1 execute muslims-daily-account --remote --file=schema.sql
CREATE TABLE IF NOT EXISTS users (
	id TEXT PRIMARY KEY,              -- acak, base64url
	email TEXT NOT NULL UNIQUE,       -- huruf kecil
	name TEXT NOT NULL DEFAULT '',
	pass TEXT,                        -- 'pbkdf2$iterasi$salt$hash', NULL = belum pernah pasang password (masuk lewat Google)
	google_sub TEXT UNIQUE,           -- id akun Google, NULL = belum ditautkan
	created_at INTEGER NOT NULL       -- ms epoch
);

-- Sesi login. Yang disimpan hanya sha256 token, jadi isi database bocor pun token tidak bisa dipakai.
CREATE TABLE IF NOT EXISTS sessions (
	id TEXT PRIMARY KEY,              -- sha256(token), hex
	user_id TEXT NOT NULL,
	created_at INTEGER NOT NULL,
	expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);

-- Data yang disinkronkan, satu baris per bagian (catatan salat, favorit doa, pengaturan, ...).
-- rev naik tiap kali berubah; aplikasi mengirim rev yang terakhir ia kenal supaya perubahan dari HP lain tidak tertimpa.
CREATE TABLE IF NOT EXISTS stores (
	user_id TEXT NOT NULL,
	key TEXT NOT NULL,
	rev INTEGER NOT NULL,
	value TEXT NOT NULL,              -- JSON
	updated_at INTEGER NOT NULL,
	PRIMARY KEY (user_id, key)
);

-- Login Google: state + PKCE selama di halaman Google, lalu kode sekali pakai untuk diserahkan ke aplikasi.
CREATE TABLE IF NOT EXISTS oauth (
	id TEXT PRIMARY KEY,              -- 'state:<acak>' atau 'code:<sha256>'
	data TEXT NOT NULL,               -- JSON
	expires_at INTEGER NOT NULL
);

-- Batas percobaan login gagal per email dan per IP.
CREATE TABLE IF NOT EXISTS attempts (
	id TEXT PRIMARY KEY,
	count INTEGER NOT NULL,
	reset_at INTEGER NOT NULL
);
