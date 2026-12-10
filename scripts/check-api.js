/**
 * scripts/check-api.js
 * Smoke test API + koneksi database.
 *
 * Jalankan server dulu (npm start), lalu di terminal lain:
 *   npm run check
 *
 * BASE_URL bisa diganti, misal:
 *   set BASE_URL=http://localhost:8000 && npm run check
 */

const BASE_URL = (process.env.BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

let failed = 0;

function pass(name, detail) {
    console.log("  [OK]   " + name + (detail ? " -> " + detail : ""));
}

function fail(name, detail) {
    failed++;
    console.log("  [FAIL] " + name + (detail ? " -> " + detail : ""));
}

async function call(action, options = {}) {
    const res = await fetch(BASE_URL + "/api.php?action=" + encodeURIComponent(action), options);
    let body = null;

    try {
        body = await res.json();
    } catch {
        body = null;
    }

    return { status: res.status, body };
}

async function main() {
    console.log("Testing " + BASE_URL + "\n");

    // 1. Koneksi PHP + MySQL
    try {
        const { status, body } = await call("ping");

        if (status === 200 && body && body.ok) {
            pass("ping (PHP + database)", "PHP " + body.data.php + ", db " + body.data.database);
        } else {
            fail("ping (PHP + database)", "HTTP " + status);
        }
    } catch (err) {
        fail("ping (PHP + database)", err.message);
        console.log("\nServer belum jalan? Jalankan `npm start` dulu.");
        process.exit(1);
    }

    // 2. Soal terbaca dari tabel questions
    try {
        const { status, body } = await call("questions");

        if (status === 200 && body && body.ok && Array.isArray(body.data)) {
            pass("questions", body.data.length + " soal");
        } else {
            fail("questions", "HTTP " + status);
        }
    } catch (err) {
        fail("questions", err.message);
    }

    // 3. Login dengan password salah harus ditolak
    try {
        const { status, body } = await call("login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username: "__test__", password: "__salah__" })
        });

        if (status === 401 && body && body.ok === false) {
            pass("login menolak kredensial salah");
        } else {
            fail("login menolak kredensial salah", "HTTP " + status);
        }
    } catch (err) {
        fail("login menolak kredensial salah", err.message);
    }

    // 4. Endpoint yang butuh login harus 401
    try {
        const { status } = await call("dashboard");

        if (status === 401) {
            pass("dashboard menolak akses tanpa login");
        } else {
            fail("dashboard menolak akses tanpa login", "HTTP " + status);
        }
    } catch (err) {
        fail("dashboard menolak akses tanpa login", err.message);
    }

    // 5. Halaman login bisa diakses
    try {
        const res = await fetch(BASE_URL + "/login.html");

        if (res.status === 200) {
            pass("login.html", "HTTP 200");
        } else {
            fail("login.html", "HTTP " + res.status);
        }
    } catch (err) {
        fail("login.html", err.message);
    }

    console.log("");

    if (failed > 0) {
        console.log(failed + " pengecekan GAGAL.");
        process.exit(1);
    }

    console.log("Semua pengecekan berhasil.");
}

main();
