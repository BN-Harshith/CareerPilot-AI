const API_URL = window.CAREERPILOT_API_URL || "http://localhost:5000/api";

const token = localStorage.getItem("token");


// ======================================
// AUTH CHECK
// ======================================

if (!token) {

    window.location.href = "login.html";

}

const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
if (currentUser.role !== "admin" && currentUser.role !== "super_admin") {
    window.location.href = "dashboard.html";
}

if (currentUser.role === "super_admin") {
    const superLink = document.getElementById("superAdminSidebarLink");
    if (superLink) superLink.classList.remove("d-none");
}


// ======================================
// VARIABLES
// ======================================

let selectedSkills = [];


// ======================================
// ADD SKILL TO NEW JOB
// ======================================

document
    .getElementById("addSkillBtn")
    .addEventListener("click", () => {

        const skillInput =
            document.getElementById("skillNameInput");

        const levelSelect =
            document.getElementById("levelSelect");

        const skillName =
            skillInput.value.trim();

        const level =
            Number(levelSelect.value);


        if (!skillName) {

            showMessage(
                "Please enter a skill name.",
                "danger"
            );

            return;
        }


        const alreadyExists =
            selectedSkills.some(
                skill =>
                    skill.skill_name.toLowerCase() ===
                    skillName.toLowerCase()
            );


        if (alreadyExists) {

            showMessage(
                "This skill has already been added.",
                "warning"
            );

            return;
        }


        selectedSkills.push({

            skill_name: skillName,

            required_level: level

        });


        renderSelectedSkills();


        skillInput.value = "";

        skillInput.focus();

    });


// ======================================
// RENDER SELECTED SKILLS
// ======================================

function renderSelectedSkills() {

    const container =
        document.getElementById(
            "selectedSkills"
        );


    if (selectedSkills.length === 0) {

        container.innerHTML = `
            <p class="text-secondary">
                No required skills added yet.
            </p>
        `;

        return;
    }


    container.innerHTML = "";


    selectedSkills.forEach(
        (skill, index) => {

            const row =
                document.createElement(
                    "div"
                );


            row.className =
                "d-flex justify-content-between align-items-center border rounded p-3 mb-2";


            row.innerHTML = `

                <div>

                    <strong>
                        ${escapeHtml(
                            skill.skill_name
                        )}
                    </strong>

                    <span class="text-secondary ms-2">
                        Level ${skill.required_level}/5
                    </span>

                </div>


                <button
                    type="button"
                    class="btn btn-sm btn-outline-danger"
                    onclick="removeSkill(${index})"
                >
                    Remove
                </button>

            `;


            container.appendChild(row);

        }
    );

}


// ======================================
// REMOVE SKILL FROM NEW JOB
// ======================================

function removeSkill(index) {

    selectedSkills.splice(
        index,
        1
    );


    renderSelectedSkills();

}


// ======================================
// CREATE NEW JOB
// ======================================

document
    .getElementById("jobForm")
    .addEventListener(
        "submit",
        async (event) => {

            event.preventDefault();


            const createButton =
                document.getElementById(
                    "createJobBtn"
                );


            createButton.disabled = true;

            createButton.textContent =
                "Creating...";


            try {

                // ==================================
                // CREATE JOB
                // ==================================

                const jobResponse =
                    await fetch(
                        `${API_URL}/admin/jobs`,
                        {

                            method: "POST",

                            headers: {

                                "Content-Type":
                                    "application/json",

                                Authorization:
                                    `Bearer ${token}`

                            },

                            body: JSON.stringify({

                                company:
                                    document.getElementById(
                                        "company"
                                    ).value.trim(),

                                job_title:
                                    document.getElementById(
                                        "jobTitle"
                                    ).value.trim(),

                                description:
                                    document.getElementById(
                                        "description"
                                    ).value.trim(),

                                location:
                                    document.getElementById(
                                        "location"
                                    ).value.trim(),

                                job_type:
                                    document.getElementById(
                                        "jobType"
                                    ).value,

                                salary:
                                    document.getElementById(
                                        "salary"
                                    ).value.trim()

                            })

                        }
                    );


                const jobData =
                    await jobResponse.json();


                if (!jobResponse.ok) {

                    throw new Error(
                        jobData.error ||
                        "Failed to create job."
                    );

                }


                const jobId =
                    jobData.job_id;


                // ==================================
                // ADD REQUIRED SKILLS
                // ==================================

                for (
                    const skill
                    of selectedSkills
                ) {

                    // Create or get global skill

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

                                body:
                                    JSON.stringify({

                                        skill_name:
                                            skill.skill_name

                                    })

                            }
                        );


                    const skillData =
                        await skillResponse.json();


                    if (!skillResponse.ok) {

                        throw new Error(
                            skillData.error ||
                            "Failed to create skill."
                        );

                    }


                    const skillId =
                        skillData.skill.id;


                    // Add skill to job

                    const jobSkillResponse =
                        await fetch(
                            `${API_URL}/admin/jobs/${jobId}/skills`,
                            {

                                method: "POST",

                                headers: {

                                    "Content-Type":
                                        "application/json",

                                    Authorization:
                                        `Bearer ${token}`

                                },

                                body:
                                    JSON.stringify({

                                        skill_id:
                                            skillId,

                                        required_level:
                                            skill.required_level

                                    })

                            }
                        );


                    const jobSkillData =
                        await jobSkillResponse.json();


                    if (!jobSkillResponse.ok) {

                        throw new Error(
                            jobSkillData.error ||
                            "Failed to add required skill."
                        );

                    }

                }


                // ==================================
                // SUCCESS
                // ==================================

                showMessage(
                    "Job created successfully! 🎉",
                    "success"
                );


                document
                    .getElementById("jobForm")
                    .reset();


                selectedSkills = [];


                renderSelectedSkills();


                await loadJobs();


            } catch (error) {

                console.error(
                    "Create job error:",
                    error
                );


                showMessage(
                    error.message,
                    "danger"
                );


            } finally {

                createButton.disabled =
                    false;

                createButton.textContent =
                    "Create Job";

            }

        }
    );


// ======================================
// LOAD EXISTING JOBS
// ======================================

async function loadJobs() {

    const container =
        document.getElementById(
            "jobsContainer"
        );


    try {

        const response =
            await fetch(
                `${API_URL}/admin/jobs`,
                {

                    headers: {

                        Authorization:
                            `Bearer ${token}`

                    }

                }
            );


        const data =
            await response.json();


        if (!response.ok) {

            throw new Error(
                data.error ||
                "Unable to load jobs."
            );

        }


        if (
            !data.jobs ||
            data.jobs.length === 0
        ) {

            container.innerHTML = `
                <p class="text-secondary">
                    No jobs created yet.
                </p>
            `;

            return;

        }


        container.innerHTML = "";


        for (
            const job
            of data.jobs
        ) {

            const card =
                document.createElement(
                    "div"
                );


            card.className =
                "border rounded p-3 mb-3";


            card.innerHTML = `

                <div class="d-flex justify-content-between align-items-start">

                    <div>

                        <h5 class="fw-bold mb-1">
                            ${escapeHtml(
                                job.job_title
                            )}
                        </h5>

                        <p class="mb-1">
                            🏢 ${escapeHtml(
                                job.company
                            )}
                        </p>

                        <p class="text-secondary mb-1">
                            📍 ${escapeHtml(
                                job.location ||
                                "Not specified"
                            )}
                        </p>

                        <p class="text-secondary mb-2">
                            ${escapeHtml(
                                job.job_type ||
                                "Full-time"
                            )}
                        </p>

                    </div>


                    <button
                        class="btn btn-sm btn-outline-danger"
                        onclick="deleteJob(${job.id})"
                    >
                        Delete
                    </button>

                </div>


                <div
                    id="skills-${job.id}"
                    class="mt-3"
                >

                    <span class="text-secondary">
                        Loading skills...
                    </span>

                </div>

            `;


            container.appendChild(card);


            await loadJobSkills(job.id);

        }


    } catch (error) {

        console.error(
            "Load jobs error:",
            error
        );


        container.innerHTML = `
            <p class="text-danger">
                ${escapeHtml(
                    error.message
                )}
            </p>
        `;

    }

}


// ======================================
// LOAD SKILLS FOR EXISTING JOB
// ======================================

async function loadJobSkills(jobId) {

    try {

        const response =
            await fetch(
                `${API_URL}/admin/jobs/${jobId}/skills`,
                {

                    headers: {

                        Authorization:
                            `Bearer ${token}`

                    }

                }
            );


        const data =
            await response.json();


        const container =
            document.getElementById(
                `skills-${jobId}`
            );


        if (!container) {

            return;

        }


        if (!response.ok) {

            container.innerHTML = `
                <span class="text-danger">
                    Unable to load skills.
                </span>
            `;

            return;

        }


        let skillsHTML = "";


        if (
            data.skills &&
            data.skills.length > 0
        ) {

            skillsHTML =
                data.skills.map(
                    skill => `

                        <div class="d-flex justify-content-between align-items-center border rounded p-2 mb-2">

                            <div>

                                <strong>
                                    ${escapeHtml(
                                        skill.skill_name
                                    )}
                                </strong>

                                <span class="text-secondary ms-2">
                                    Level ${skill.required_level}/5
                                </span>

                            </div>


                            <button
                                class="btn btn-sm btn-outline-danger"
                                onclick="removeJobSkill(
                                    ${jobId},
                                    ${skill.id}
                                )"
                            >
                                Remove
                            </button>

                        </div>

                    `
                ).join("");

        } else {

            skillsHTML = `
                <p class="text-secondary mb-2">
                    No required skills added.
                </p>
            `;

        }


        container.innerHTML = `

            <div class="mb-3">

                <strong>
                    Required Skills
                </strong>

            </div>


            ${skillsHTML}


            <div class="border rounded p-3 mt-3">

                <h6 class="fw-bold">
                    + Add Required Skill
                </h6>


                <div class="row g-2">

                    <div class="col-md-6">

                        <input
                            type="text"
                            id="skill-input-${jobId}"
                            class="form-control"
                            placeholder="e.g. Docker"
                        >

                    </div>


                    <div class="col-md-4">

                        <select
                            id="skill-level-${jobId}"
                            class="form-select"
                        >

                            <option value="1">
                                Level 1
                            </option>

                            <option value="2">
                                Level 2
                            </option>

                            <option value="3" selected>
                                Level 3
                            </option>

                            <option value="4">
                                Level 4
                            </option>

                            <option value="5">
                                Level 5
                            </option>

                        </select>

                    </div>


                    <div class="col-md-2">

                        <button
                            type="button"
                            class="btn btn-primary w-100"
                            onclick="addSkillToExistingJob(${jobId})"
                        >
                            Add
                        </button>

                    </div>

                </div>

            </div>

        `;


    } catch (error) {

        console.error(
            "Load job skills error:",
            error
        );

    }

}


// ======================================
// ADD SKILL TO EXISTING JOB
// ======================================

async function addSkillToExistingJob(jobId) {

    const skillInput =
        document.getElementById(
            `skill-input-${jobId}`
        );


    const levelInput =
        document.getElementById(
            `skill-level-${jobId}`
        );


    const skillName =
        skillInput.value.trim();


    const requiredLevel =
        Number(levelInput.value);


    if (!skillName) {

        showMessage(
            "Please enter a skill name.",
            "danger"
        );

        return;

    }


    try {

        // ==================================
        // CREATE OR GET GLOBAL SKILL
        // ==================================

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

                        skill_name:
                            skillName

                    })

                }
            );


        const skillData =
            await skillResponse.json();


        if (!skillResponse.ok) {

            throw new Error(
                skillData.error ||
                "Unable to create skill."
            );

        }


        if (
            !skillData.skill ||
            !skillData.skill.id
        ) {

            throw new Error(
                "Skill ID was not returned."
            );

        }


        const skillId =
            skillData.skill.id;


        // ==================================
        // ADD SKILL TO JOB
        // ==================================

        const jobSkillResponse =
            await fetch(
                `${API_URL}/admin/jobs/${jobId}/skills`,
                {

                    method: "POST",

                    headers: {

                        "Content-Type":
                            "application/json",

                        Authorization:
                            `Bearer ${token}`

                    },

                    body: JSON.stringify({

                        skill_id:
                            skillId,

                        required_level:
                            requiredLevel

                    })

                }
            );


        const jobSkillData =
            await jobSkillResponse.json();


        if (!jobSkillResponse.ok) {

            throw new Error(
                jobSkillData.error ||
                "Unable to add skill to job."
            );

        }


        skillInput.value = "";


        levelInput.value = "3";


        showMessage(
            `${skillName} added to the job successfully! 🎉`,
            "success"
        );


        await loadJobSkills(jobId);


    } catch (error) {

        console.error(
            "Add skill to existing job error:",
            error
        );


        showMessage(
            error.message,
            "danger"
        );

    }

}


// ======================================
// REMOVE SKILL FROM EXISTING JOB
// ======================================

async function removeJobSkill(
    jobId,
    skillId
) {

    const confirmed =
        confirm(
            "Remove this required skill from the job?"
        );


    if (!confirmed) {

        return;

    }


    try {

        const response =
            await fetch(
                `${API_URL}/admin/jobs/${jobId}/skills/${skillId}`,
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

            throw new Error(
                data.error ||
                "Unable to remove skill."
            );

        }


        showMessage(
            "Required skill removed successfully.",
            "success"
        );


        await loadJobSkills(jobId);


    } catch (error) {

        console.error(
            "Remove skill error:",
            error
        );


        showMessage(
            error.message,
            "danger"
        );

    }

}


// ======================================
// DELETE JOB
// ======================================

async function deleteJob(jobId) {

    const confirmed =
        confirm(
            "Are you sure you want to delete this job?"
        );


    if (!confirmed) {

        return;

    }


    try {

        const response =
            await fetch(
                `${API_URL}/admin/jobs/${jobId}`,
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

            throw new Error(
                data.error ||
                "Failed to delete job."
            );

        }


        showMessage(
            "Job deleted successfully.",
            "success"
        );


        await loadJobs();


    } catch (error) {

        console.error(
            "Delete job error:",
            error
        );


        showMessage(
            error.message,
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
        document.getElementById(
            "message"
        );


    element.innerHTML = `

        <div class="alert alert-${type}">
            ${escapeHtml(message)}
        </div>

    `;


    setTimeout(
        () => {

            element.innerHTML = "";

        },
        4000
    );

}


// ======================================
// HTML ESCAPING
// ======================================

function escapeHtml(value) {

    return String(value)
        .replaceAll(
            "&",
            "&amp;"
        )
        .replaceAll(
            "<",
            "&lt;"
        )
        .replaceAll(
            ">",
            "&gt;"
        )
        .replaceAll(
            '"',
            "&quot;"
        )
        .replaceAll(
            "'",
            "&#039;"
        );

}


// ======================================
// LOGOUT
// ======================================

document
    .getElementById("logoutBtn")
    .addEventListener(
        "click",
        () => {

            localStorage.clear();

            window.location.href =
                "login.html";

        }
    );


// ======================================
// START
// ======================================

loadJobs();