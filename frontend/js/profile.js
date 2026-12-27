const API_URL = window.CAREERPILOT_API_URL || "http://localhost:5000/api";


// ======================================
// AUTH CHECK
// ======================================

const token = localStorage.getItem("token");

if (!token) {

    window.location.href = "login.html";

}


// ======================================
// LOAD PROFILE
// ======================================

async function loadProfile() {

    try {

        const response = await fetch(
            `${API_URL}/profile`,
            {
                method: "GET",

                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );


        if (response.status === 401 ||
            response.status === 403) {

            localStorage.clear();

            window.location.href = "login.html";

            return;
        }


        const data = await response.json();


        document.getElementById("full_name").value =
            data.full_name || "";

        document.getElementById("phone").value =
            data.phone || "";

        document.getElementById("location").value =
            data.location || "";

        document.getElementById("education").value =
            data.education || "";

        document.getElementById("career_goal").value =
            data.career_goal || "";

        document.getElementById("bio").value =
            data.bio || "";


    } catch (error) {

        console.error(
            "Profile loading error:",
            error
        );

    }

}


// ======================================
// SAVE PROFILE
// ======================================

document
    .getElementById("profileForm")
    .addEventListener("submit", async (event) => {

        event.preventDefault();


        const profileData = {

            full_name:
                document.getElementById("full_name").value.trim(),

            phone:
                document.getElementById("phone").value.trim(),

            location:
                document.getElementById("location").value.trim(),

            education:
                document.getElementById("education").value.trim(),

            career_goal:
                document.getElementById("career_goal").value.trim(),

            bio:
                document.getElementById("bio").value.trim()

        };


        const message =
            document.getElementById("message");


        try {

            const response = await fetch(
                `${API_URL}/profile`,
                {
                    method: "PUT",

                    headers: {

                        "Content-Type":
                            "application/json",

                        Authorization:
                            `Bearer ${token}`

                    },

                    body:
                        JSON.stringify(profileData)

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
                    Profile updated successfully! ✅
                </div>
            `;


        } catch (error) {

            message.innerHTML = `
                <div class="alert alert-danger">
                    Unable to connect to server.
                </div>
            `;

            console.error(error);

        }

    });


// ======================================
// LOGOUT
// ======================================

document
    .getElementById("logoutBtn")
    .addEventListener("click", () => {

        localStorage.clear();

        window.location.href =
            "login.html";

    });


// ======================================
// START
// ======================================

loadProfile();