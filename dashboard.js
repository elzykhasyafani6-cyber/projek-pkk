const currentUser = getCurrentUser();

if (!currentUser || currentUser.role !== "user") {
    window.location.href = "login.html";
}

document.addEventListener("DOMContentLoaded", async function () {
    function showName(user) {
        const label = (user && (user.name || user.username)) || "";
        if (document.getElementById("userName")) {
            document.getElementById("userName").textContent = label;
        }
        if (document.getElementById("welcomeName")) {
            document.getElementById("welcomeName").textContent = label;
        }
    }

    showName(currentUser);

    // Sinkronkan nama/kelas terbaru dari database (mis. setelah admin mengubah data).
    try {
        const fresh = await api("me");
        if (fresh) {
            setCurrentUser(fresh);
            showName(fresh);
        }
    } catch {
        // Abaikan: tampilan tetap pakai data sesi lokal.
    }

    const totalQEl = document.getElementById("totalQuestions");
    const quizCountEl = document.getElementById("quizCount");
    const bestScoreEl = document.getElementById("bestScore");
    const historyTable = document.getElementById("historyTable");

    try {
        const data = await api("dashboard");

        if (totalQEl) totalQEl.textContent = data.total_questions;
        if (quizCountEl) quizCountEl.textContent = data.quiz_count;
        if (bestScoreEl) bestScoreEl.textContent = data.best_score;

        if (historyTable) {
            const history = data.history || [];

            if (history.length === 0) {
                historyTable.innerHTML = `
                    <tr>
                        <td colspan="4">Belum ada riwayat quiz.</td>
                    </tr>
                `;
            } else {
                historyTable.innerHTML = "";

                history.forEach((result, index) => {
                    const tr = document.createElement("tr");
                    tr.innerHTML = `
                        <td>${index + 1}</td>
                        <td><b>${result.score}</b></td>
                        <td>${result.correct}</td>
                        <td>${formatDate(result.date)}</td>
                    `;
                    historyTable.appendChild(tr);
                });
            }
        }
    } catch (err) {
        if (handleApiError(err, historyTable)) return;

        if (historyTable) {
            historyTable.innerHTML = `
                <tr>
                    <td colspan="4">Gagal memuat data. Pastikan Laragon (Apache & MySQL) menyala.</td>
                </tr>
            `;
        }
    }
});

function startQuiz() {
    window.location.href = "quiz.html";
}

window.startQuiz = startQuiz;
