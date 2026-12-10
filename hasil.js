const currentUser = getCurrentUser();

if (!currentUser) {
    window.location.href = "login.html";
}

document.addEventListener("DOMContentLoaded", async function () {
    let result = null;

    try {
        result = JSON.parse(localStorage.getItem("quizResult"));
    } catch {
        result = null;
    }

    // Kalau localStorage kosong (misal halaman dibuka ulang),
    // ambil hasil terakhir dari database.
    if (!result) {
        try {
            const history = await api("my_results");
            result = history && history.length > 0 ? history[0] : null;
        } catch (err) {
            if (handleApiError(err)) return;
        }
    }

    if (!result) {
        window.location.href = "dashboard.html";
        return;
    }

    const finalScoreEl = document.getElementById("finalScore");
    const correctAnswerEl = document.getElementById("correctAnswer");
    const wrongAnswerEl = document.getElementById("wrongAnswer");
    const resultMessageEl = document.getElementById("resultMessage");

    if (finalScoreEl) finalScoreEl.textContent = result.score;
    if (correctAnswerEl) correctAnswerEl.textContent = result.correct;
    if (wrongAnswerEl) wrongAnswerEl.textContent = result.wrong;

    if (resultMessageEl) {
        if (result.score >= 80) {
            resultMessageEl.textContent = "Luar biasa! Kamu sangat paham!";
        } else if (result.score >= 70) {
            resultMessageEl.textContent = "Bagus! Terus tingkatkan ya!";
        } else if (result.score >= 60) {
            resultMessageEl.textContent = "Cukup baik, masih bisa belajar lagi!";
        } else {
            resultMessageEl.textContent = "Jangan menyerah, ayo belajar lagi!";
        }
    }
});
