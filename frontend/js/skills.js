const API_URL = window.CAREERPILOT_API_URL || "http://localhost:5000/api";

const token = localStorage.getItem("token");


// ======================================
// AUTH CHECK
// ======================================

if (!token) {

    window.location.href = "login.html";

}


// ======================================
// LOAD USER SKILLS
// ======================================

async function loadSkills() {

    try {

        const response = await fetch(
            `${API_URL}/skills/my-skills`,
            {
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

        renderSkills(data.skills);

    } catch (error) {

        console.error(
            "Skills loading error:",
            error
        );

    }

}


// ======================================
// DISPLAY SKILLS
// ======================================

function renderSkills(skills) {

    const container =
        document.getElementById(
            "skillsContainer"
        );

    container.innerHTML = "";


    if (skills.length === 0) {

        container.innerHTML = `

            <div class="col-12">

                <div class="card border-0 shadow-sm">

                    <div class="card-body text-center p-5">

                        <h5>
                            No skills added yet
                        </h5>

                        <p class="text-secondary">
                            Add your first skill to start
                            building your career profile.
                        </p>

                    </div>

                </div>

            </div>

        `;

        return;
    }


    skills.forEach(skill => {

        const percentage =
            skill.proficiency * 20;


        const card = document.createElement("div");

        card.className =
            "col-md-6 col-lg-4";


        card.innerHTML = `

            <div class="card border-0 shadow-sm h-100">

                <div class="card-body">

                    <div class="d-flex justify-content-between align-items-center">

                        <h5 class="fw-bold mb-0">
                            ${escapeHtml(skill.skill_name)}
                        </h5>

                        <span class="badge bg-primary">
                            ${skill.proficiency}/5
                        </span>

                    </div>


                    <div class="progress mt-3">

                        <div
                            class="progress-bar"
                            style="width: ${percentage}%"
                        ></div>

                    </div>


                    <div class="d-flex justify-content-between mt-3">

                        <button
                            class="btn btn-sm btn-outline-primary"
                            onclick="updateSkill(${skill.id}, ${skill.proficiency})"
                        >
                            Update
                        </button>

                        <button
                            class="btn btn-sm btn-outline-danger"
                            onclick="deleteSkill(${skill.id})"
                        >
                            Remove
                        </button>

                    </div>

                </div>

            </div>

        `;


        container.appendChild(card);

    });

}


// ======================================
// ADD SKILL
// ======================================

document
    .getElementById("saveSkillBtn")
    .addEventListener("click", async () => {

        const skillName =
            document
                .getElementById("skillName")
                .value
                .trim();

        const proficiency =
            Number(
                document
                    .getElementById("skillProficiency")
                    .value
            );


        if (!skillName) {

            showMessage(
                "Please enter a skill name.",
                "danger"
            );

            return;
        }


        try {

            // Step 1:
            // Create/find global skill

            const skillResponse =
                await fetch(
                    `${API_URL}/skills`,
                    {
                        method: "POST",

                        headers: {
                            "Content-Type":
                                "application/json",

                            Authorization:
                                `Bearer ${token}`
                        },

                        body: JSON.stringify({
                            skill_name: skillName
                        })
                    }
                );


            const skillData =
                await skillResponse.json();


            if (!skillResponse.ok) {

                showMessage(
                    skillData.error,
                    "danger"
                );

                return;
            }


            const skillId =
                skillData.skill.id;


            // Step 2:
            // Add skill to current user

            const userSkillResponse =
                await fetch(
                    `${API_URL}/skills/my-skills`,
                    {
                        method: "POST",

                        headers: {
                            "Content-Type":
                                "application/json",

                            Authorization:
                                `Bearer ${token}`
                        },

                        body: JSON.stringify({
                            skill_id: skillId,
                            proficiency
                        })
                    }
                );


            const userSkillData =
                await userSkillResponse.json();


            if (!userSkillResponse.ok) {

                showMessage(
                    userSkillData.error,
                    "danger"
                );

                return;
            }


            document
                .getElementById("skillName")
                .value = "";


            const modalElement =
                document.getElementById(
                    "addSkillModal"
                );

            const modal =
                bootstrap.Modal.getInstance(
                    modalElement
                );

            modal.hide();


            showMessage(
                "Skill added successfully! 🎉",
                "success"
            );


            loadSkills();


        } catch (error) {

            console.error(error);

            showMessage(
                "Unable to connect to server.",
                "danger"
            );

        }

    });


// ======================================
// UPDATE SKILL
// ======================================

async function updateSkill(
    skillId,
    currentLevel
) {

    const newLevel =
        prompt(
            "Enter proficiency level (1-5):",
            currentLevel
        );


    if (newLevel === null) {
        return;
    }


    const level =
        Number(newLevel);


    if (
        !Number.isInteger(level) ||
        level < 1 ||
        level > 5
    ) {

        showMessage(
            "Proficiency must be between 1 and 5.",
            "danger"
        );

        return;
    }


    try {

        const response =
            await fetch(
                `${API_URL}/skills/my-skills/${skillId}`,
                {
                    method: "PUT",

                    headers: {
                        "Content-Type":
                            "application/json",

                        Authorization:
                            `Bearer ${token}`
                    },

                    body: JSON.stringify({
                        proficiency: level
                    })
                }
            );


        const data =
            await response.json();


        if (!response.ok) {

            showMessage(
                data.error,
                "danger"
            );

            return;
        }


        showMessage(
            "Proficiency updated successfully!",
            "success"
        );


        loadSkills();


    } catch (error) {

        console.error(error);

        showMessage(
            "Unable to connect to server.",
            "danger"
        );

    }

}


// ======================================
// DELETE SKILL
// ======================================

async function deleteSkill(skillId) {

    const confirmed =
        confirm(
            "Are you sure you want to remove this skill?"
        );


    if (!confirmed) {
        return;
    }


    try {

        const response =
            await fetch(
                `${API_URL}/skills/my-skills/${skillId}`,
                {
                    method: "DELETE",

                    headers: {
                        Authorization:
                            `Bearer ${token}`
                    }
                }
            );


        const data =
            await response.json();


        if (!response.ok) {

            showMessage(
                data.error,
                "danger"
            );

            return;
        }


        showMessage(
            "Skill removed successfully.",
            "success"
        );


        loadSkills();


    } catch (error) {

        console.error(error);

        showMessage(
            "Unable to connect to server.",
            "danger"
        );

    }

}


// ======================================
// MESSAGE
// ======================================

function showMessage(
    message,
    type
) {

    const element =
        document.getElementById("message");


    element.innerHTML = `

        <div class="alert alert-${type}">
            ${escapeHtml(message)}
        </div>

    `;


    setTimeout(() => {

        element.innerHTML = "";

    }, 3000);

}


// ======================================
// BASIC HTML ESCAPING
// ======================================

function escapeHtml(value) {

    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");

}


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

loadSkills();