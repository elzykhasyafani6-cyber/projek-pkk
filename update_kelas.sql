-- =========================================================
-- Migrasi untuk database yang sudah ada (tanpa kolom kelas).
-- Jalankan lewat phpMyAdmin atau:
--   mysql -u root db_quiz_pkk < update_kelas.sql
--
-- api.php juga melakukan hal yang sama otomatis, file ini
-- disediakan kalau ingin migrasi manual terlebih dahulu.
-- =========================================================

USE db_quiz_pkk;

ALTER TABLE users
    ADD COLUMN kelas VARCHAR(50) NOT NULL DEFAULT '' COMMENT 'Kelas siswa, mis. 10 RPL 1'
    AFTER role;

CREATE INDEX idx_users_kelas ON users (kelas);

-- Contoh: masukkan siswa demo ke kelas 10 RPL 1
UPDATE users
SET kelas = '10 RPL 1'
WHERE username = 'siswa' AND kelas = '';
