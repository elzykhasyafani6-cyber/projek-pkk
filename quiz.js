const currentUser = getCurrentUser();
let questions = [];
let currentIndex = 0;
let score = 0;
let correctCount = 0;
let answered = false;
let timeLeft = 300; // 5 menit
let timerInterval = null;
let finished = false;

const questionEl = document.getElementById("question");
const answersEl = document.getElementById("answers");
const questionNumberEl = document.getElementById("questionNumber");
const currentScoreEl = document.getElementById("currentScore");
const nextButton = document.getElementById("nextButton");
const progressBar = document.getElementById("progressBar");
const timerEl = document.getElementById("timer");

function startTimer() {
    clearInterval(timerInterval);

    timerInterval = setInterval(() => {
        timeLeft--;

        const minutes = String(Math.floor(Math.max(timeLeft, 0) / 60)).padStart(2, "0");
        const seconds = String(Math.max(timeLeft, 0) % 60).padStart(2, "0");

        if (timerEl) timerEl.textContent = minutes + ":" + seconds;

        if (timeLeft <= 0) {
            clearInterval(timerInterval);
            finishQuiz();
        }
    }, 1000);
}

function loadQuestion() {
    answered = false;

    if (!nextButton) return;
    nextButton.style.display = "none";

    if (currentIndex >= questions.length) {
        finishQuiz();
        return;
    }

    const q = questions[currentIndex];

    if (questionEl) questionEl.textContent = q.question;
    if (questionNumberEl) {
        questionNumberEl.textContent = `Soal ${currentIndex + 1} dari ${questions.length}`;
    }
    if (currentScoreEl) currentScoreEl.textContent = `Nilai: ${score}`;

    if (progressBar) {
        progressBar.style.width = (currentIndex / questions.length) * 100 + "%";
    }

    if (answersEl) {
        answersEl.innerHTML = "";

        q.answers.forEach((answer, idx) => {
            const btn = document.createElement("button");
            btn.className = "answer-btn";
            btn.type = "button";
            btn.textContent = String.fromCharCode(65 + idx) + ". " + answer;
            btn.onclick = () => selectAnswer(idx, btn);
            answersEl.appendChild(btn);
        });
    }
}

function selectAnswer(selectedIdx, btn) {
    if (answered) return;
    answered = true;

    const q = questions[currentIndex];

    document.querySelectorAll(".answer-btn").forEach((b, idx) => {
        b.disabled = true;
        if (idx === q.correct) b.classList.add("correct");
    });

    if (selectedIdx === q.correct) {
        score += 10;
        correctCount++;
        if (currentScoreEl) currentScoreEl.textContent = `Nilai: ${score}`;
    } else if (btn) {
        btn.classList.add("wrong");
    }

    if (nextButton) nextButton.style.display = "block";
}

function nextQuestion() {
    currentIndex++;
    loadQuestion();
}

async function finishQuiz() {
    if (finished) return;
    finished = true;

    clearInterval(timerInterval);

    const total = questions.length;

    if (total === 0) {
        window.location.href = "dashboard.html";
        return;
    }

    const wrongCount = total - correctCount;
    const finalScore = Math.round((correctCount / total) * 100);

    // Disimpan sementara untuk halaman hasil.
    localStorage.setItem("quizResult", JSON.stringify({
        score: finalScore,
        correct: correctCount,
        wrong: wrongCount,
        total: total
    }));

    try {
        await api("save_result", {
            method: "POST",
            body: {
                score: finalScore,
                correct: correctCount,
                total: total
            }
        });
    } catch (err) {
        // Kalau sesi habis, kembali ke login. Error lain tetap lanjut ke hasil.
        if (handleApiError(err)) return;
    }

    window.location.href = "hasil.html";
}

async function initQuiz() {
    try {
        questions = await api("questions");
    } catch (err) {
        handleApiError(err, questionEl);
        return;
    }

    if (!questions || questions.length === 0) {
        if (questionEl) questionEl.textContent = "Belum ada soal. Hubungi admin.";
        if (questionNumberEl) questionNumberEl.textContent = "";
        if (nextButton) nextButton.style.display = "none";
        return;
    }

    startTimer();
    loadQuestion();
}

if (!currentUser) {
    window.location.href = "login.html";
} else {
    document.addEventListener("DOMContentLoaded", function () {
        if (nextButton) {
            nextButton.style.display = "none";
            nextButton.addEventListener("click", nextQuestion);
        }

        initQuiz();
    });
}

window.nextQuestion = nextQuestion;
