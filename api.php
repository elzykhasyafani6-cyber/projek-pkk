<?php
/**
 * api.php
 * Jembatan antara JavaScript (frontend) dan MySQL.
 *
 * Semua request: api.php?action=nama_aksi
 * Request dengan data: method POST, body JSON.
 */

declare(strict_types=1);

header("Content-Type: application/json; charset=utf-8");
header("Cache-Control: no-store");

session_start();
require __DIR__ . "/config.php";

/* ---------------------------------------------------------
 * Helper
 * --------------------------------------------------------- */

function input(): array
{
    $raw  = file_get_contents("php://input");
    $data = json_decode($raw ?: "", true);

    return is_array($data) ? $data : [];
}

function respond(array $payload, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function ok($data = null): void
{
    respond(["ok" => true, "data" => $data]);
}

function fail(string $message, int $status = 400): void
{
    respond(["ok" => false, "message" => $message], $status);
}

function currentUser(PDO $pdo): ?array
{
    if (empty($_SESSION["user_id"])) {
        return null;
    }

    $stmt = $pdo->prepare(
        "SELECT id, name, username, role, kelas FROM users WHERE id = ?"
    );
    $stmt->execute([$_SESSION["user_id"]]);
    $user = $stmt->fetch();

    return $user ?: null;
}

function requireUser(PDO $pdo): array
{
    $user = currentUser($pdo);

    if (!$user) {
        fail("Sesi login sudah berakhir. Silakan login ulang.", 401);
    }

    return $user;
}

function requireAdmin(PDO $pdo): array
{
    $user = requireUser($pdo);

    if ($user["role"] !== "admin") {
        fail("Akses ditolak. Halaman ini khusus admin.", 403);
    }

    return $user;
}

function text(array $data, string $key): string
{
    return trim((string) ($data[$key] ?? ""));
}

/**
 * Catat percobaan login. Dibungkus try/catch supaya kalau tabel
 * belum ada, proses login tidak ikut gagal.
 */
function logLogin(PDO $pdo, ?int $userId, string $username, string $status): void
{
    try {
        $stmt = $pdo->prepare(
            "INSERT INTO login_logs (user_id, username, status, ip_address, user_agent)
             VALUES (?, ?, ?, ?, ?)"
        );
        $stmt->execute([
            $userId,
            mb_substr($username, 0, 50),
            $status,
            $_SERVER["REMOTE_ADDR"] ?? null,
            mb_substr($_SERVER["HTTP_USER_AGENT"] ?? "", 0, 255),
        ]);
    } catch (Throwable $e) {
        error_log("[login_logs] " . $e->getMessage());
    }
}

/**
 * Pastikan kolom users.kelas ada. Database lama yang dibuat sebelum
 * fitur rekap kelas tidak perlu import ulang database.sql.
 */
function ensureKelasColumn(PDO $pdo): void
{
    static $checked = false;

    if ($checked) {
        return;
    }

    $stmt = $pdo->prepare(
        "SELECT COUNT(*) FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = 'users'
           AND COLUMN_NAME = 'kelas'"
    );
    $stmt->execute();

    if ((int) $stmt->fetchColumn() === 0) {
        $pdo->exec(
            "ALTER TABLE users
             ADD COLUMN kelas VARCHAR(50) NOT NULL DEFAULT ''
             COMMENT 'Kelas siswa, mis. 10 RPL 1'
             AFTER role"
        );
    }

    $stmt = $pdo->prepare(
        "SELECT COUNT(*) FROM information_schema.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = 'users'
           AND INDEX_NAME = 'idx_users_kelas'"
    );
    $stmt->execute();

    if ((int) $stmt->fetchColumn() === 0) {
        $pdo->exec("CREATE INDEX idx_users_kelas ON users (kelas)");
    }

    $checked = true;
}

/* ---------------------------------------------------------
 * Router
 * --------------------------------------------------------- */

$action = $_GET["action"] ?? "";

try {
    ensureKelasColumn($pdo);

    switch ($action) {

        /* ---------------- Auth ---------------- */

        case "ping":
            ok([
                "php"      => PHP_VERSION,
                "database" => $pdo->query("SELECT DATABASE()")->fetchColumn(),
            ]);
            break;

        case "login": {
            $data     = input();
            $username = text($data, "username");
            $password = (string) ($data["password"] ?? "");

            if ($username === "" || $password === "") {
                fail("Username dan password wajib diisi.");
            }

            $stmt = $pdo->prepare("SELECT * FROM users WHERE username = ?");
            $stmt->execute([$username]);
            $user = $stmt->fetch();

            // password_verify() juga menolak password plain text lama.
            if (!$user || !password_verify($password, $user["password"])) {
                logLogin($pdo, $user ? (int) $user["id"] : null, $username, "failed");
                fail("Username atau password salah!", 401);
            }

            logLogin($pdo, (int) $user["id"], $user["username"], "success");

            session_regenerate_id(true);
            $_SESSION["user_id"] = (int) $user["id"];

            ok([
                "id"       => (int) $user["id"],
                "name"     => $user["name"],
                "username" => $user["username"],
                "role"     => $user["role"],
                "kelas"    => $user["kelas"] ?? "",
            ]);
            break;
        }

        case "register": {
            $data     = input();
            $name     = text($data, "name");
            $username = text($data, "username");
            $password = (string) ($data["password"] ?? "");
            $kelas    = text($data, "kelas");

            if ($name === "" || $username === "") {
                fail("Nama dan username wajib diisi.");
            }
            if (mb_strlen($username) < 3 || mb_strlen($username) > 50) {
                fail("Username harus 3 - 50 karakter.");
            }
            if (mb_strlen($kelas) > 50) {
                fail("Kelas maksimal 50 karakter.");
            }
            if (strlen($password) < 6) {
                fail("Password minimal 6 karakter.");
            }

            $stmt = $pdo->prepare("SELECT id FROM users WHERE username = ?");
            $stmt->execute([$username]);

            if ($stmt->fetch()) {
                fail("Username sudah digunakan!");
            }

            $stmt = $pdo->prepare(
                "INSERT INTO users (name, username, password, role, kelas)
                 VALUES (?, ?, ?, 'user', ?)"
            );
            $stmt->execute([
                $name,
                $username,
                password_hash($password, PASSWORD_DEFAULT),
                $kelas,
            ]);

            ok(["id" => (int) $pdo->lastInsertId()]);
            break;
        }

        case "logout":
            $_SESSION = [];
            if (ini_get("session.use_cookies")) {
                $params = session_get_cookie_params();
                setcookie(
                    session_name(),
                    "",
                    time() - 42000,
                    $params["path"],
                    $params["domain"],
                    $params["secure"],
                    $params["httponly"]
                );
            }
            session_destroy();
            ok();
            break;

        case "me":
            $user = currentUser($pdo);
            if (!$user) {
                fail("Belum login.", 401);
            }
            ok($user);
            break;

        /* ---------------- Soal ---------------- */

        case "questions": {
            $rows = $pdo->query(
                "SELECT id, question, answer_a, answer_b, answer_c, answer_d,
                        correct_index
                 FROM questions
                 ORDER BY id ASC"
            )->fetchAll();

            ok(array_map(static function (array $row): array {
                return [
                    "id"       => (int) $row["id"],
                    "question" => $row["question"],
                    "answers"  => [
                        $row["answer_a"],
                        $row["answer_b"],
                        $row["answer_c"],
                        $row["answer_d"],
                    ],
                    "correct"  => (int) $row["correct_index"],
                ];
            }, $rows));
            break;
        }

        case "add_question": {
            requireAdmin($pdo);

            $data     = input();
            $question = text($data, "question");
            $answers  = $data["answers"] ?? [];
            $correct  = (int) ($data["correct"] ?? -1);

            if ($question === "") {
                fail("Pertanyaan wajib diisi.");
            }
            if (!is_array($answers) || count($answers) !== 4) {
                fail("Harus ada 4 pilihan jawaban.");
            }

            $answers = array_map(
                static fn($value): string => trim((string) $value),
                array_values($answers)
            );

            if (in_array("", $answers, true)) {
                fail("Semua pilihan jawaban wajib diisi.");
            }
            if ($correct < 0 || $correct > 3) {
                fail("Jawaban benar tidak valid.");
            }

            $stmt = $pdo->prepare(
                "INSERT INTO questions
                    (question, answer_a, answer_b, answer_c, answer_d, correct_index)
                 VALUES (?, ?, ?, ?, ?, ?)"
            );
            $stmt->execute([
                $question,
                $answers[0],
                $answers[1],
                $answers[2],
                $answers[3],
                $correct,
            ]);

            ok(["id" => (int) $pdo->lastInsertId()]);
            break;
        }

        case "delete_question": {
            requireAdmin($pdo);

            $id = (int) (input()["id"] ?? 0);
            if ($id <= 0) {
                fail("ID soal tidak valid.");
            }

            $stmt = $pdo->prepare("DELETE FROM questions WHERE id = ?");
            $stmt->execute([$id]);

            ok(["deleted" => $stmt->rowCount()]);
            break;
        }

        /* ---------------- Hasil quiz ---------------- */

        case "save_result": {
            $user = requireUser($pdo);
            $data = input();

            $score   = max(0, min(100, (int) ($data["score"] ?? 0)));
            $correct = max(0, (int) ($data["correct"] ?? 0));
            $total   = max(0, (int) ($data["total"] ?? 0));
            $wrong   = max(0, $total - $correct);

            if ($total <= 0) {
                fail("Jumlah soal tidak valid.");
            }

            $stmt = $pdo->prepare(
                "INSERT INTO results
                    (user_id, score, correct_count, wrong_count, total)
                 VALUES (?, ?, ?, ?, ?)"
            );
            $stmt->execute([$user["id"], $score, $correct, $wrong, $total]);

            ok(["id" => (int) $pdo->lastInsertId()]);
            break;
        }

        case "results": {
            requireAdmin($pdo);

            $rows = $pdo->query(
                "SELECT r.id, r.score, r.correct_count, r.wrong_count, r.total,
                        r.created_at, u.username, u.name, u.kelas
                 FROM results r
                 JOIN users u ON u.id = r.user_id
                 ORDER BY r.id DESC"
            )->fetchAll();

            ok(array_map(static function (array $row): array {
                return [
                    "id"      => (int) $row["id"],
                    "username"=> $row["username"],
                    "name"    => $row["name"],
                    "kelas"   => $row["kelas"] ?? "",
                    "score"   => (int) $row["score"],
                    "correct" => (int) $row["correct_count"],
                    "wrong"   => (int) $row["wrong_count"],
                    "total"   => (int) $row["total"],
                    "date"    => $row["created_at"],
                ];
            }, $rows));
            break;
        }

        case "my_results": {
            $user = requireUser($pdo);

            $stmt = $pdo->prepare(
                "SELECT id, score, correct_count, wrong_count, total, created_at
                 FROM results
                 WHERE user_id = ?
                 ORDER BY id DESC"
            );
            $stmt->execute([$user["id"]]);

            ok(array_map(static function (array $row): array {
                return [
                    "id"      => (int) $row["id"],
                    "score"   => (int) $row["score"],
                    "correct" => (int) $row["correct_count"],
                    "wrong"   => (int) $row["wrong_count"],
                    "total"   => (int) $row["total"],
                    "date"    => $row["created_at"],
                ];
            }, $stmt->fetchAll()));
            break;
        }

        /* ---------------- Dashboard ---------------- */

        case "dashboard": {
            $user = requireUser($pdo);

            $totalQuestions = (int) $pdo->query(
                "SELECT COUNT(*) FROM questions"
            )->fetchColumn();

            $stmt = $pdo->prepare(
                "SELECT id, score, correct_count, wrong_count, total, created_at
                 FROM results
                 WHERE user_id = ?
                 ORDER BY id DESC"
            );
            $stmt->execute([$user["id"]]);
            $rows = $stmt->fetchAll();

            $history = array_map(static function (array $row): array {
                return [
                    "id"      => (int) $row["id"],
                    "score"   => (int) $row["score"],
                    "correct" => (int) $row["correct_count"],
                    "wrong"   => (int) $row["wrong_count"],
                    "total"   => (int) $row["total"],
                    "date"    => $row["created_at"],
                ];
            }, $rows);

            $bestScore = 0;
            foreach ($history as $item) {
                if ($item["score"] > $bestScore) {
                    $bestScore = $item["score"];
                }
            }

            ok([
                "total_questions" => $totalQuestions,
                "quiz_count"      => count($history),
                "best_score"      => $bestScore,
                "history"         => $history,
            ]);
            break;
        }

        case "class_results": {
            requireAdmin($pdo);

            $stmt = $pdo->query(
                "SELECT u.id, u.name, u.username, u.kelas,
                        COUNT(r.id) AS quiz_count,
                        COALESCE(MAX(r.score), 0) AS best_score,
                        COALESCE((
                            SELECT r2.score FROM results r2
                            WHERE r2.user_id = u.id
                            ORDER BY r2.id DESC LIMIT 1
                        ), 0) AS latest_score
                 FROM users u
                 LEFT JOIN results r ON r.user_id = u.id
                 WHERE u.role = 'user'
                 GROUP BY u.id, u.name, u.username, u.kelas
                 ORDER BY u.kelas ASC, best_score DESC, u.name ASC"
            );

            $classes = [];

            foreach ($stmt->fetchAll() as $row) {
                $label = trim((string) $row["kelas"]);
                if ($label === "") {
                    $label = "Tanpa kelas";
                }

                if (!isset($classes[$label])) {
                    $classes[$label] = [
                        "kelas"            => $label,
                        "student_count"    => 0,
                        "participant_count"=> 0,
                        "total_attempts"   => 0,
                        "score_sum"        => 0,
                        "best_score"       => 0,
                        "students"         => [],
                    ];
                }

                $student = [
                    "id"           => (int) $row["id"],
                    "name"         => $row["name"],
                    "username"     => $row["username"],
                    "quiz_count"   => (int) $row["quiz_count"],
                    "best_score"   => (int) $row["best_score"],
                    "latest_score" => (int) $row["latest_score"],
                ];

                $classes[$label]["student_count"]++;
                $classes[$label]["total_attempts"] += $student["quiz_count"];

                if ($student["quiz_count"] > 0) {
                    $classes[$label]["participant_count"]++;
                    $classes[$label]["score_sum"] += $student["best_score"];
                }
                if ($student["best_score"] > $classes[$label]["best_score"]) {
                    $classes[$label]["best_score"] = $student["best_score"];
                }

                $classes[$label]["students"][] = $student;
            }

            $recap = array_map(static function (array $class): array {
                $participants = $class["participant_count"];
                $class["avg_score"] = $participants > 0
                    ? round($class["score_sum"] / $participants, 1)
                    : 0;
                unset($class["score_sum"]);

                return $class;
            }, $classes);

            ok(array_values($recap));
            break;
        }

        case "stats": {
            requireAdmin($pdo);

            ok([
                "total_users"     => (int) $pdo->query(
                    "SELECT COUNT(*) FROM users WHERE role = 'user'"
                )->fetchColumn(),
                "total_questions" => (int) $pdo->query(
                    "SELECT COUNT(*) FROM questions"
                )->fetchColumn(),
                "total_results"   => (int) $pdo->query(
                    "SELECT COUNT(*) FROM results"
                )->fetchColumn(),
            ]);
            break;
        }

        case "users": {
            requireAdmin($pdo);

            $rows = $pdo->query(
                "SELECT u.id, u.name, u.username, u.role, u.kelas, u.created_at,
                        COUNT(r.id) AS quiz_count,
                        COALESCE(MAX(r.score), 0) AS best_score
                 FROM users u
                 LEFT JOIN results r ON r.user_id = u.id
                 GROUP BY u.id, u.name, u.username, u.role, u.kelas, u.created_at
                 ORDER BY u.id ASC"
            )->fetchAll();

            ok(array_map(static function (array $row): array {
                return [
                    "id"         => (int) $row["id"],
                    "name"       => $row["name"],
                    "username"   => $row["username"],
                    "role"       => $row["role"],
                    "kelas"      => $row["kelas"] ?? "",
                    "quiz_count" => (int) $row["quiz_count"],
                    "best_score" => (int) $row["best_score"],
                    "created_at" => $row["created_at"],
                ];
            }, $rows));
            break;
        }

        case "login_logs": {
            requireAdmin($pdo);

            $limit = (int) ($_GET["limit"] ?? 50);
            $limit = max(1, min(200, $limit));

            $stmt = $pdo->prepare(
                "SELECT l.id, l.username, l.status, l.ip_address, l.created_at,
                        u.name, u.role
                 FROM login_logs l
                 LEFT JOIN users u ON u.id = l.user_id
                 ORDER BY l.id DESC
                 LIMIT ?"
            );
            $stmt->bindValue(1, $limit, PDO::PARAM_INT);
            $stmt->execute();

            ok(array_map(static function (array $row): array {
                return [
                    "id"         => (int) $row["id"],
                    "username"   => $row["username"],
                    "name"       => $row["name"],
                    "role"       => $row["role"],
                    "status"     => $row["status"],
                    "ip_address" => $row["ip_address"],
                    "date"       => $row["created_at"],
                ];
            }, $stmt->fetchAll()));
            break;
        }

        default:
            fail("Action tidak dikenal: " . $action, 404);
    }
} catch (Throwable $e) {
    error_log("[api.php] " . $e->getMessage());
    fail("Terjadi kesalahan server: " . $e->getMessage(), 500);
}
