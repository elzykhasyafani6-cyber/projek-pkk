const loginForm = document.getElementById("loginForm");
if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const usernameInput = document.getElementById("username");
        const passwordInput = document.getElementById("password");
        const messageEl = document.getElementById("loginMessage");
        const submitBtn = loginForm.querySelector("button[type='submit']");

        if (!usernameInput || !passwordInput) return;

        const username = usernameInput.value.trim();
        const password = passwordInput.value;

        if (messageEl) {
            messageEl.style.color = "";
            messageEl.textContent = "Memproses...";
        }
        if (submitBtn) submitBtn.disabled = true;

        try {
            const user = await api("login", {
                method: "POST",
                body: { username, password }
            });

            setCurrentUser(user);
            window.location.href =
                user.role === "admin" ? "dashboardadmin.html" : "dashboard.html";
        } catch (err) {
            if (messageEl) {
                messageEl.textContent = err.message || "Login gagal!";
            }
            if (submitBtn) submitBtn.disabled = false;
        }
    });
}

const registerForm = document.getElementById("registerForm");

if (registerForm) {
    registerForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const nameInput = document.getElementById("name");
        const usernameInput = document.getElementById("username");
        const kelasInput = document.getElementById("kelas");
        const passwordInput = document.getElementById("password");
        const messageEl = document.getElementById("registerMessage");
        const submitBtn = registerForm.querySelector("button[type='submit']");

        if (!nameInput || !usernameInput || !passwordInput) return;

        const name = nameInput.value.trim();
        const username = usernameInput.value.trim();
        const kelas = kelasInput ? kelasInput.value.trim() : "";
        const password = passwordInput.value;

        if (messageEl) {
            messageEl.style.color = "";
            messageEl.textContent = "Memproses...";
        }
        if (submitBtn) submitBtn.disabled = true;

        try {
            await api("register", {
                method: "POST",
                body: { name, username, kelas, password }
            });

            if (messageEl) {
                messageEl.style.color = "#16a34a";
                messageEl.textContent = "Pendaftaran berhasil! Silakan login.";
            }
            registerForm.reset();
        } catch (err) {
            if (messageEl) {
                messageEl.textContent = err.message || "Pendaftaran gagal!";
            }
        } finally {
            if (submitBtn) submitBtn.disabled = false;
        }
    });
}
