const API_URL = window.CAREERPILOT_API_URL || "http://localhost:5000/api";


// ======================================
// REGISTER
// ======================================

const registerForm = document.getElementById("registerForm");

if (registerForm) {

    registerForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        const username =
            document.getElementById("username").value.trim();

        const email =
            document.getElementById("email").value.trim();

        const password =
            document.getElementById("password").value;


        const message =
            document.getElementById("message");


        try {

            const response = await fetch(
                `${API_URL}/auth/register`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        username,
                        email,
                        password
                    })
                }
            );


            const data = await response.json();


            if (!response.ok) {

                message.innerHTML = `
                    <div class="alert alert-danger">
                        ${data.error}
                    </div>
                `;

                return;
            }


            message.innerHTML = `
                <div class="alert alert-success">
                    Account created successfully!
                    Redirecting to login...
                </div>
            `;


            setTimeout(() => {

                window.location.href = "login.html";

            }, 1500);


        } catch (error) {

            message.innerHTML = `
                <div class="alert alert-danger">
                    Unable to connect to server.
                </div>
            `;

            console.error(error);
        }

    });

}

// ======================================
// LOGIN
// ======================================

const loginForm = document.getElementById("loginForm");

if (loginForm) {

    loginForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        const email =
            document.getElementById("email").value.trim();

        const password =
            document.getElementById("password").value;

        const message =
            document.getElementById("message");


        try {

            const response = await fetch(
                `${API_URL}/auth/login`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        email,
                        password
                    })
                }
            );


            const data = await response.json();


            if (!response.ok) {

                message.innerHTML = `
                    <div class="alert alert-danger">
                        ${data.error}
                    </div>
                `;

                return;
            }


            // Store authentication information
            localStorage.setItem("token", data.token);

            localStorage.setItem(
                "user",
                JSON.stringify(data.user)
            );


            message.innerHTML = `
                <div class="alert alert-success">
                    Login successful! Redirecting...
                </div>
            `;


            setTimeout(() => {

                if (data.user && data.user.role === "admin") {
                    window.location.href = "admin-jobs.html";
                } else {
                    window.location.href = "dashboard.html";
                }

            }, 800);


        } catch (error) {

            message.innerHTML = `
                <div class="alert alert-danger">
                    Unable to connect to server.
                </div>
            `;

            console.error(error);
        }

    });

}

// ======================================
// QUICK ADMIN DEMO FILL
// ======================================

const fillAdminBtn = document.getElementById("fillAdminBtn");
if (fillAdminBtn) {
    fillAdminBtn.addEventListener("click", () => {
        const emailEl = document.getElementById("email");
        const passEl = document.getElementById("password");
        if (emailEl) emailEl.value = "admin@careerpilot.ai";
        if (passEl) passEl.value = "Admin@123";
    });
}