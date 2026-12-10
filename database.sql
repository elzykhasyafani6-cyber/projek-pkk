-- =========================================================
-- Database Quiz Kimia (projek PKK)
-- Import lewat phpMyAdmin atau jalankan:
--   mysql -u root < database.sql
--
-- Database yang sudah ada: jalankan update_kelas.sql (atau biarkan api.php
-- yang menambahkan kolom kelas otomatis saat pertama kali diakses).
-- =========================================================

CREATE DATABASE IF NOT EXISTS db_quiz_pkk
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_general_ci;

USE db_quiz_pkk;

-- ---------------------------------------------------------
-- Tabel pengguna
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    name       VARCHAR(100) NOT NULL,
    username   VARCHAR(50)  NOT NULL UNIQUE,
    password   VARCHAR(255) NOT NULL,
    role       ENUM('admin', 'user') NOT NULL DEFAULT 'user',
    kelas      VARCHAR(50) NOT NULL DEFAULT '' COMMENT 'Kelas siswa, mis. 10 RPL 1',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_users_kelas (kelas)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- ---------------------------------------------------------
-- Tabel soal
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS questions (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    question      TEXT         NOT NULL,
    answer_a      VARCHAR(255) NOT NULL,
    answer_b      VARCHAR(255) NOT NULL,
    answer_c      VARCHAR(255) NOT NULL,
    answer_d      VARCHAR(255) NOT NULL,
    correct_index TINYINT      NOT NULL COMMENT '0=A, 1=B, 2=C, 3=D',
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- ---------------------------------------------------------
-- Tabel hasil quiz
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS results (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    user_id      INT NOT NULL,
    score        INT NOT NULL,
    correct_count INT NOT NULL,
    wrong_count  INT NOT NULL,
    total        INT NOT NULL,
    created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_results_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- ---------------------------------------------------------
-- Tabel riwayat login
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS login_logs (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    user_id    INT NULL,
    username   VARCHAR(50) NOT NULL,
    status     ENUM('success', 'failed') NOT NULL,
    ip_address VARCHAR(45) NULL,
    user_agent VARCHAR(255) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_login_logs_user (user_id),
    KEY idx_login_logs_created (created_at),
    CONSTRAINT fk_login_logs_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- ---------------------------------------------------------
-- Akun admin (password: telesandi123, sudah di-hash)
-- ---------------------------------------------------------
INSERT IGNORE INTO users (name, username, password, role, kelas)
VALUES (
    'Administrator',
    'elzy',
    '$2y$10$yTXu./ZidP08yFhvPKprtOlqy6FNl0Vmh7nOyyR0Piu5CSz75t0S.',
    'admin',
    ''
);

-- ---------------------------------------------------------
-- Akun pengguna demo (password: siswa123)
-- ---------------------------------------------------------
INSERT IGNORE INTO users (name, username, password, role, kelas)
VALUES (
    'Siswa Demo',
    'siswa',
    '$2y$10$airpn264MwagI40e5v6Q1eew5TjquWd8eDUgZPYGHRH3T6gGXWGHm',
    'user',
    '10 RPL 1'
);

-- ---------------------------------------------------------
-- Soal default (hanya diisi kalau tabel masih kosong)
-- ---------------------------------------------------------
INSERT INTO questions
    (question, answer_a, answer_b, answer_c, answer_d, correct_index)
SELECT * FROM (
    SELECT 'Apa lambang kimia dari unsur Oksigen?' AS q, 'O' AS a, 'Ox' AS b, 'Og' AS c, 'O2' AS d, 0 AS correct_index
    UNION ALL SELECT 'Rumus kimia air adalah...', 'CO2', 'O2', 'H2O', 'NaCl', 2
    UNION ALL SELECT 'NaCl merupakan nama kimia dari...', 'Gula', 'Garam dapur', 'Air', 'Karbon dioksida', 1
    UNION ALL SELECT 'Gas yang dibutuhkan manusia untuk bernapas adalah...', 'Karbon dioksida', 'Nitrogen', 'Oksigen', 'Hidrogen', 2
    UNION ALL SELECT 'CO2 merupakan rumus kimia dari...', 'Karbon monoksida', 'Karbon dioksida', 'Kalsium oksida', 'Oksigen', 1
    UNION ALL SELECT 'Larutan dengan pH kurang dari 7 bersifat...', 'Asam', 'Basa', 'Netral', 'Garam', 0
    UNION ALL SELECT 'Larutan dengan pH 7 bersifat...', 'Asam', 'Basa', 'Netral', 'Korosif', 2
    UNION ALL SELECT 'Unsur dengan lambang Fe adalah...', 'Fluorin', 'Besi', 'Fosfor', 'Fransium', 1
    UNION ALL SELECT 'Berapa jumlah proton pada atom Hidrogen?', '0', '1', '2', '3', 1
    UNION ALL SELECT 'Alat yang digunakan untuk mengukur volume cairan adalah...', 'Termometer', 'Neraca', 'Gelas ukur', 'Spatula', 2
) AS seed
WHERE (SELECT COUNT(*) FROM questions) = 0;
