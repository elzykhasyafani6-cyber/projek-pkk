const currentUser = getCurrentUser();

if (!currentUser || currentUser.role !== "admin") {
    window.location.href = "login.html";
}

/** Escape teks sebelum dimasukkan ke innerHTML. */
function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

document.addEventListener("DOMContentLoaded", function () {
    const totalUsersEl = document.getElementById("totalUsers");
    const totalQuestionsEl = document.getElementById("totalQuestions");
    const totalResultsEl = document.getElementById("totalResults");
    const questionForm = document.getElementById("questionForm");
    const questionList = document.getElementById("questionList");
    const resultTable = document.getElementById("resultTable");
    const userTable = document.getElementById("userTable");
    const loginLogTable = document.getElementById("loginLogTable");
    const recapStatsEl = document.getElementById("recapStats");
    const classSummaryTable = document.getElementById("classSummaryTable");
    const studentRecapTable = document.getElementById("studentRecapTable");
    const recapSearch = document.getElementById("recapSearch");
    const recapClassFilter = document.getElementById("recapClassFilter");
    const recapSort = document.getElementById("recapSort");

    let questions = [];
    let recapClasses = [];

    function renderQuestions() {
        if (!questionList) return;

        questionList.innerHTML = "";

        if (questions.length === 0) {
            questionList.innerHTML = "<p>Belum ada soal.</p>";
            return;
        }

        questions.forEach((q, idx) => {
            const div = document.createElement("div");
            div.className = "question-admin";
            div.innerHTML = `
                <p><strong>${idx + 1}. ${escapeHtml(q.question)}</strong></p>
                <ul class="question-answers">
                    <li>A. ${escapeHtml(q.answers[0])} ${q.correct === 0 ? "(Benar)" : ""}</li>
                    <li>B. ${escapeHtml(q.answers[1])} ${q.correct === 1 ? "(Benar)" : ""}</li>
                    <li>C. ${escapeHtml(q.answers[2])} ${q.correct === 2 ? "(Benar)" : ""}</li>
                    <li>D. ${escapeHtml(q.answers[3])} ${q.correct === 3 ? "(Benar)" : ""}</li>
                </ul>
                <button class="delete-btn" type="button" onclick="deleteQuestion(${q.id})">Hapus</button>
            `;
            questionList.appendChild(div);
        });
    }

    function renderUsers(users) {
        if (!userTable) return;

        userTable.innerHTML = "";

        if (!users || users.length === 0) {
            userTable.innerHTML = `<tr><td colspan="7">Belum ada akun.</td></tr>`;
            return;
        }

        users.forEach((u) => {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${escapeHtml(u.name)}</td>
                <td>${escapeHtml(u.username)}</td>
                <td>${escapeHtml(u.kelas || "-")}</td>
                <td>${escapeHtml(u.role)}</td>
                <td>${u.quiz_count}</td>
                <td>${scoreBadge(u.best_score, u.quiz_count > 0)}</td>
                <td>${formatDate(u.created_at)}</td>
            `;
            userTable.appendChild(tr);
        });
    }

    function renderLoginLogs(logs) {
        if (!loginLogTable) return;

        loginLogTable.innerHTML = "";

        if (!logs || logs.length === 0) {
            loginLogTable.innerHTML = `<tr><td colspan="4">Belum ada riwayat login.</td></tr>`;
            return;
        }

        logs.forEach((log) => {
            const tr = document.createElement("tr");
            const status = log.status === "success"
                ? '<span class="status success">Berhasil</span>'
                : '<span class="status failed">Gagal</span>';

            tr.innerHTML = `
                <td>${formatDate(log.date)}</td>
                <td>${escapeHtml(log.username)}</td>
                <td>${status}</td>
                <td>${escapeHtml(log.ip_address || "-")}</td>
            `;
            loginLogTable.appendChild(tr);
        });
    }

    function renderResults(results) {
        if (!resultTable) return;

        resultTable.innerHTML = "";

        if (!results || results.length === 0) {
            resultTable.innerHTML = `<tr><td colspan="5">Belum ada hasil quiz.</td></tr>`;
            return;
        }

        results.forEach((r) => {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${escapeHtml(r.username || r.name || "-")}</td>
                <td>${escapeHtml(r.kelas || "-")}</td>
                <td>${scoreBadge(r.score, true)}</td>
                <td>${r.correct}/${r.total}</td>
                <td>${formatDate(r.date)}</td>
            `;
            resultTable.appendChild(tr);
        });
    }

    function scoreBadge(score, hasQuiz) {
        if (!hasQuiz) {
            return '<span class="score-badge none">-</span>';
        }

        const value = Number(score) || 0;
        const level = value >= 80 ? "good" : value >= 60 ? "mid" : "low";

        return `<span class="score-badge ${level}">${value}</span>`;
    }

    function renderRecapStats(classes) {
        if (!recapStatsEl) return;

        const students = classes.reduce((total, c) => total + c.student_count, 0);
        const participants = classes.reduce((total, c) => total + c.participant_count, 0);
        const scored = classes.filter((c) => c.participant_count > 0);
        const scoreWeight = scored.reduce((total, c) => total + c.participant_count, 0);
        const average = scoreWeight
            ? (scored.reduce((total, c) => total + c.avg_score * c.participant_count, 0) / scoreWeight).toFixed(1)
            : "0";
        const highest = classes.reduce((max, c) => Math.max(max, c.best_score), 0);

        const items = [
            ["Total siswa", students],
            ["Sudah kuis", participants],
            ["Rata-rata nilai", average],
            ["Nilai tertinggi", highest],
        ];

        recapStatsEl.innerHTML = items.map(([label, value]) => `
            <div class="recap-stat">
                <span>${label}</span>
                <strong>${value}</strong>
            </div>
        `).join("");
    }

    function renderClassSummary(classes) {
        if (!classSummaryTable) return;

        if (classes.length === 0) {
            classSummaryTable.innerHTML =
                `<tr><td colspan="6" class="recap-empty">Belum ada siswa untuk direkap.</td></tr>`;
            return;
        }

        classSummaryTable.innerHTML = classes.map((c) => `
            <tr>
                <td><span class="class-pill">${escapeHtml(c.kelas)}</span></td>
                <td>${c.student_count}</td>
                <td>${c.participant_count}</td>
                <td>${c.participant_count ? c.avg_score : '<span class="muted">-</span>'}</td>
                <td>${scoreBadge(c.best_score, c.total_attempts > 0)}</td>
                <td>${c.total_attempts}</td>
            </tr>
        `).join("");
    }

    function renderClassFilter(classes) {
        if (!recapClassFilter) return;

        const selected = recapClassFilter.value;
        recapClassFilter.innerHTML =
            '<option value="">Semua kelas</option>' +
            classes.map((c) =>
                `<option value="${escapeHtml(c.kelas)}">${escapeHtml(c.kelas)}</option>`
            ).join("");

        recapClassFilter.value = classes.some((c) => c.kelas === selected) ? selected : "";
    }

    function renderStudentRows() {
        if (!studentRecapTable) return;

        const query = (recapSearch ? recapSearch.value : "").trim().toLowerCase();
        const filter = recapClassFilter ? recapClassFilter.value : "";
        const sort = recapSort ? recapSort.value : "best_desc";
        const rows = [];

        recapClasses.forEach((c) => {
            if (filter && c.kelas !== filter) return;

            c.students.forEach((siswa) => {
                const cocok = !query ||
                    String(siswa.name || "").toLowerCase().includes(query) ||
                    String(siswa.username || "").toLowerCase().includes(query) ||
                    String(c.kelas || "").toLowerCase().includes(query);
                if (!cocok) return;

                rows.push({
                    kelas: c.kelas,
                    name: siswa.name,
                    username: siswa.username,
                    quiz_count: siswa.quiz_count,
                    best_score: siswa.best_score,
                    latest_score: siswa.latest_score,
                });
            });
        });

        rows.sort((a, b) => {
            if (sort === "best_desc") {
                return b.best_score - a.best_score || b.latest_score - a.latest_score || a.name.localeCompare(b.name, "id");
            }
            if (sort === "latest_desc") {
                return b.latest_score - a.latest_score || b.best_score - a.best_score || a.name.localeCompare(b.name, "id");
            }
            if (sort === "name_asc") {
                return a.name.localeCompare(b.name, "id") || a.kelas.localeCompare(b.kelas, "id");
            }
            if (sort === "quiz_desc") {
                return b.quiz_count - a.quiz_count || b.best_score - a.best_score || a.name.localeCompare(b.name, "id");
            }
            return a.kelas.localeCompare(b.kelas, "id") || b.best_score - a.best_score || a.name.localeCompare(b.name, "id");
        });

        studentRecapTable.innerHTML = rows.length
            ? rows.map((siswa) => `
                <tr>
                    <td><span class="class-pill">${escapeHtml(siswa.kelas)}</span></td>
                    <td>${escapeHtml(siswa.name)}</td>
                    <td>${escapeHtml(siswa.username)}</td>
                    <td>${siswa.quiz_count}</td>
                    <td>${scoreBadge(siswa.best_score, siswa.quiz_count > 0)}</td>
                    <td>${scoreBadge(siswa.latest_score, siswa.quiz_count > 0)}</td>
                </tr>
            `).join("")
            : `<tr><td colspan="6" class="recap-empty">Tidak ada siswa yang cocok.</td></tr>`;
    }

    function renderRecap(classes) {
        recapClasses = classes || [];
        renderRecapStats(recapClasses);
        renderClassSummary(recapClasses);
        renderClassFilter(recapClasses);
        renderStudentRows();
    }

    if (recapSearch) recapSearch.addEventListener("input", renderStudentRows);
    if (recapClassFilter) recapClassFilter.addEventListener("change", renderStudentRows);
    if (recapSort) recapSort.addEventListener("change", renderStudentRows);

    async function refreshStats() {
        const stats = await api("stats");

        if (totalUsersEl) totalUsersEl.textContent = stats.total_users;
        if (totalQuestionsEl) totalQuestionsEl.textContent = stats.total_questions;
        if (totalResultsEl) totalResultsEl.textContent = stats.total_results;
    }

    async function loadData() {
        try {
            const [stats, questionData, resultData, userData, loginLogs, classData] =
                await Promise.all([
                    api("stats"),
                    api("questions"),
                    api("results"),
                    api("users"),
                    api("login_logs"),
                    api("class_results")
                ]);

            if (totalUsersEl) totalUsersEl.textContent = stats.total_users;
            if (totalQuestionsEl) totalQuestionsEl.textContent = stats.total_questions;
            if (totalResultsEl) totalResultsEl.textContent = stats.total_results;

            questions = questionData;
            renderQuestions();
            renderResults(resultData);
            renderUsers(userData);
            renderLoginLogs(loginLogs);
            renderRecap(classData);
        } catch (err) {
            if (handleApiError(err)) return;

            if (questionList) {
                questionList.innerHTML = `<p>Gagal memuat data: ${err.message}</p>`;
            }
        }
    }

    if (questionForm) {
        questionForm.addEventListener("submit", async function (e) {
            e.preventDefault();

            const submitBtn = questionForm.querySelector("button[type='submit']");
            const newQuestion = {
                question: document.getElementById("questionInput").value.trim(),
                answers: [
                    document.getElementById("answerA").value.trim(),
                    document.getElementById("answerB").value.trim(),
                    document.getElementById("answerC").value.trim(),
                    document.getElementById("answerD").value.trim()
                ],
                correct: parseInt(document.getElementById("correctAnswer").value, 10)
            };

            if (submitBtn) submitBtn.disabled = true;

            try {
                await api("add_question", { method: "POST", body: newQuestion });

                questionForm.reset();

                questions = await api("questions");
                renderQuestions();
                await refreshStats();
            } catch (err) {
                handleApiError(err, questionList);
                alert(err.message || "Gagal menambah soal.");
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
        });
    }

    window.deleteQuestion = async function (id) {
        if (!confirm("Hapus soal ini?")) return;

        try {
            await api("delete_question", { method: "POST", body: { id } });

            questions = await api("questions");
            renderQuestions();
            await refreshStats();
        } catch (err) {
            if (handleApiError(err)) return;
            alert(err.message || "Gagal menghapus soal.");
        }
    };

    loadData();
});
