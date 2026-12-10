/**
 * server.js
 * Menjalankan PHP built-in server untuk testing localhost.
 *
 *   npm start          -> http://127.0.0.1:8000
 *   PORT=8080 npm start
 *
 * PHP dicari otomatis: PHP_BINARY -> Laragon -> PATH.
 */

const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = __dirname;
const HOST = process.env.HOST || "127.0.0.1";
const PORT = process.env.PORT || "8000";

function findPhp() {
    if (process.env.PHP_BINARY) {
        return process.env.PHP_BINARY;
    }

    const laragonPhp = "C:\\laragon\\bin\\php";

    if (fs.existsSync(laragonPhp)) {
        const versions = fs
            .readdirSync(laragonPhp)
            .filter((dir) => dir.toLowerCase().startsWith("php-"))
            .sort()
            .reverse();

        for (const version of versions) {
            const exe = path.join(laragonPhp, version, "php.exe");
            if (fs.existsSync(exe)) {
                return exe;
            }
        }
    }

    return "php"; // harus ada di PATH
}

const phpBinary = findPhp();

console.log("======================================");
console.log(" Quiz Kimia - projek PKK");
console.log("======================================");
console.log(" PHP    : " + phpBinary);
console.log(" Folder : " + ROOT);
console.log(" URL    : http://" + HOST + ":" + PORT + "/login.html");
console.log(" API    : http://" + HOST + ":" + PORT + "/api.php?action=ping");
console.log(" Stop   : Ctrl + C");
console.log("======================================");

const php = spawn(phpBinary, ["-S", HOST + ":" + PORT, "-t", ROOT], {
    stdio: "inherit"
});

php.on("error", (err) => {
    if (err.code === "ENOENT") {
        console.error("\n[ERROR] PHP tidak ditemukan.");
        console.error("Pastikan Laragon terpasang atau set PHP_BINARY,");
        console.error("contoh: set PHP_BINARY=C:\\laragon\\bin\\php\\php-8.1.10-Win32-vs16-x64\\php.exe");
    } else {
        console.error("\n[ERROR] Gagal menjalankan PHP:", err.message);
    }
    process.exit(1);
});

php.on("exit", (code, signal) => {
    if (signal) {
        console.log("\nServer dihentikan (" + signal + ").");
    } else if (code !== 0) {
        console.error("\nPHP berhenti dengan kode " + code + ".");
        console.error("Kalau port " + PORT + " sudah dipakai, jalankan: set PORT=8080 && npm start");
    }
    process.exit(code === null ? 0 : code);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => {
        php.kill();
        process.exit(0);
    });
}
