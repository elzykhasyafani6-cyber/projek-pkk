/**
 * pkk1.js
 * Helper bersama: akses API (fetch), sesi user, dan logout.
 * Dimuat di semua halaman sebelum file JS halamannya.
 */

const API_URL = "api.php";

/**
 * Panggil api.php?action=...
 * @param {string} action
 * @param {{method?: string, body?: object}} options
 * @returns {Promise<any>} isi dari JSON "data"
 */
async function api(action, options = {}) {
    if (window.location.protocol === "file:") {
        throw new Error(
            "Halaman dibuka lewat file://. Jalankan lewat http://localhost/... agar bisa terhubung ke database."
        );
    }

    const init = {
        method: options.method || "GET",
        headers: {}
    };

    if (options.body !== undefined) {
        init.headers["Content-Type"] = "application/json";
        init.body = JSON.stringify(options.body);
    }

    const res = await fetch(
        API_URL + "?action=" + encodeURIComponent(action),
        init
    );

    let json;
    try {
        json = await res.json();
    } catch {
        throw new Error("Respons server tidak valid (bukan JSON).");
    }

    if (!json.ok) {
        const err = new Error(json.message || "Terjadi kesalahan.");
        err.status = res.status;
        throw err;
    }

    return json.data;
}

/* ---------------- Sesi user (di localStorage) ---------------- */

function getCurrentUser() {
    try {
        return JSON.parse(localStorage.getItem("currentUser"));
    } catch {
        return null;
    }
}

function setCurrentUser(user) {
    localStorage.setItem("currentUser", JSON.stringify(user));
}

function clearCurrentUser() {
    localStorage.removeItem("currentUser");
    localStorage.removeItem("quizResult");
}

/**
 * Redirect ke login kalau belum login / role tidak sesuai.
 * @param {"admin"|"user"|null} role
 */
function requireRole(role = null) {
    const user = getCurrentUser();

    if (!user || (role && user.role !== role)) {
        window.location.href = "login.html";
        return null;
    }

    return user;
}

/* ---------------- Utilitas tampilan ---------------- */

function formatDate(value) {
    if (!value) return "-";

    const date = new Date(String(value).replace(" ", "T"));

    return isNaN(date.getTime()) ? String(value) : date.toLocaleString("id-ID");
}

/**
 * Tampilkan error. Kalau 401 (sesi habis), langsung ke halaman login.
 * @returns {boolean} true kalau user diarahkan ke login
 */
function handleApiError(err, targetEl = null) {
    console.error(err);

    if (err && err.status === 401) {
        clearCurrentUser();
        window.location.href = "login.html";
        return true;
    }

    if (targetEl) {
        targetEl.textContent = err && err.message ? err.message : "Terjadi kesalahan.";
    }

    return false;
}

/* ---------------- Logout ---------------- */

async function logout() {
    try {
        await api("logout", { method: "POST" });
    } catch {
        /* tetap logout di sisi browser walau server tidak merespons */
    }

    clearCurrentUser();
    window.location.href = "login.html";
}

window.logout = logout;
