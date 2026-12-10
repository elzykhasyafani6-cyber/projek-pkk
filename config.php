<?php
$DB_HOST = "localhost";
$DB_NAME = "db_quiz_pkk";
$DB_USER = "root";
$DB_PASS = "";

try {
    $pdo = new PDO(
        "mysql:host={$DB_HOST};dbname={$DB_NAME};charset=utf8mb4",
        $DB_USER,
        $DB_PASS,
        [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]
    );
} catch (PDOException $e) {
    // Hanya dipakai saat config.php dibuka langsung di browser.
    if (basename($_SERVER["SCRIPT_FILENAME"] ?? "") === "config.php") {
        http_response_code(500);
        header("Content-Type: text/plain; charset=utf-8");
        echo "Koneksi database gagal: " . $e->getMessage();
        exit;
    }

    throw $e;
}
