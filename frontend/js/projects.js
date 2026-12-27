const API_URL = window.CAREERPILOT_API_URL || "http://localhost:5000/api";

const token = localStorage.getItem("token");

let editingProjectId = null;


// ======================================
// AUTH CHECK
// ======================================

if (!token) {

    window.location.href = "login.html";

}


// ======================================
// LOAD PROJECTS
// ======================================

async function loadProjects() {

    try {

        const response = await fetch(
            `${API_URL}/projects`,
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

        renderProjects(data.projects);

    } catch (error) {

        console.error(
            "Projects loading error:",
            error
        );

    }

}


// ======================================
// RENDER PROJECTS
// ======================================

function renderProjects(projects) {

    const container =
        document.getElementById(
            "projectsContainer"
        );

    container.innerHTML = "";


    if (projects.length === 0) {

        container.innerHTML = `

            <div class="col-12">

                <div class="card border-0 shadow-sm">

                    <div class="card-body text-center p-5">

                        <h5>
                            No projects yet 🚀
                        </h5>

                        <p class="text-secondary">
                            Add your first project to your career profile.
                        </p>

                    </div>

                </div>

            </div>

        `;

        return;
    }


    projects.forEach(project => {

        const card =
            document.createElement("div");

        card.className =
            "col-md-6 col-xl-4";


        const technologies =
            project.technologies
                ? escapeHtml(project.technologies)
                : "Not specified";


        card.innerHTML = `

            <div class="card border-0 shadow-sm h-100">

                <div class="card-body d-flex flex-column">

                    <h5 class="fw-bold">
                        ${escapeHtml(project.title)}
                    </h5>

                    <p class="text-secondary">
                        ${
                            escapeHtml(
                                project.description ||
                                "No description provided."
                            )
                        }
                    </p>

                    <div class="mb-3">

                        <small class="text-secondary">
                            Technologies
                        </small>

                        <div class="mt-1">
                            <span class="badge bg-light text-dark">
                                ${technologies}
                            </span>
                        </div>

                    </div>


                    <div class="mt-auto">

                        <div class="mb-3">

                            ${
                                project.github_url
                                ? `
                                    <a
                                        href="${escapeHtml(project.github_url)}"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        class="btn btn-sm btn-outline-dark me-2"
                                    >
                                        GitHub
                                    </a>
                                `
                                : ""
                            }


                            ${
                                project.live_url
                                ? `
                                    <a
                                        href="${escapeHtml(project.live_url)}"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        class="btn btn-sm btn-outline-primary"
                                    >
                                        Live Demo
                                    </a>
                                `
                                : ""
                            }

                        </div>


                        <button
                            class="btn btn-sm btn-outline-primary me-2"
                            onclick="editProject(${project.id})"
                        >
                            Edit
                        </button>

                        <button
                            class="btn btn-sm btn-outline-danger"
                            onclick="deleteProject(${project.id})"
                        >
                            Delete
                        </button>

                    </div>

                </div>

            </div>

        `;


        container.appendChild(card);

    });

}


// ======================================
// OPEN ADD PROJECT
// ======================================

function openAddProject() {

    editingProjectId = null;

    document.getElementById(
        "modalTitle"
    ).textContent = "Add Project";


    document.getElementById(
        "projectId"
    ).value = "";


    clearProjectForm();

}


// ======================================
// SAVE PROJECT
// ======================================

document
    .getElementById("saveProjectBtn")
    .addEventListener(
        "click",
        async () => {

            const title =
                document.getElementById(
                    "title"
                ).value.trim();


            const description =
                document.getElementById(
                    "description"
                ).value.trim();


            const technologies =
                document.getElementById(
                    "technologies"
                ).value.trim();


            const github_url =
                document.getElementById(
                    "github_url"
                ).value.trim();


            const live_url =
                document.getElementById(
                    "live_url"
                ).value.trim();


            if (!title) {

                showMessage(
                    "Project title is required.",
                    "danger"
                );

                return;
            }


            const projectData = {

                title,
                description,
                technologies,
                github_url,
                live_url

            };


            try {

                let response;


                // UPDATE

                if (editingProjectId) {

                    response =
                        await fetch(
                            `${API_URL}/projects/${editingProjectId}`,
                            {
                                method: "PUT",

                                headers: {

                                    "Content-Type":
                                        "application/json",

                                    Authorization:
                                        `Bearer ${token}`

                                },

                                body:
                                    JSON.stringify(
                                        projectData
                                    )
                            }
                        );

                }


                // CREATE

                else {

                    response =
                        await fetch(
                            `${API_URL}/projects`,
                            {
                                method: "POST",

                                headers: {

                                    "Content-Type":
                                        "application/json",

                                    Authorization:
                                        `Bearer ${token}`

                                },

                                body:
                                    JSON.stringify(
                                        projectData
                                    )
                            }
                        );

                }


                const data =
                    await response.json();


                if (!response.ok) {

                    showMessage(
                        data.error,
                        "danger"
                    );

                    return;
                }


                const modalElement =
                    document.getElementById(
                        "projectModal"
                    );


                const modal =
                    bootstrap.Modal.getInstance(
                        modalElement
                    );


                modal.hide();


                showMessage(
                    editingProjectId
                        ? "Project updated successfully! ✅"
                        : "Project added successfully! 🎉",
                    "success"
                );


                clearProjectForm();

                editingProjectId = null;

                loadProjects();

            } catch (error) {

                console.error(error);

                showMessage(
                    "Unable to connect to server.",
                    "danger"
                );

            }

        }
    );


// ======================================
// EDIT PROJECT
// ======================================

async function editProject(projectId) {

    try {

        const response =
            await fetch(
                `${API_URL}/projects/${projectId}`,
                {
                    headers: {
                        Authorization:
                            `Bearer ${token}`
                    }
                }
            );


        const project =
            await response.json();


        if (!response.ok) {

            showMessage(
                project.error,
                "danger"
            );

            return;
        }


        editingProjectId =
            projectId;


        document.getElementById(
            "modalTitle"
        ).textContent =
            "Edit Project";


        document.getElementById(
            "title"
        ).value =
            project.title || "";


        document.getElementById(
            "description"
        ).value =
            project.description || "";


        document.getElementById(
            "technologies"
        ).value =
            project.technologies || "";


        document.getElementById(
            "github_url"
        ).value =
            project.github_url || "";


        document.getElementById(
            "live_url"
        ).value =
            project.live_url || "";


        const modal =
            new bootstrap.Modal(
                document.getElementById(
                    "projectModal"
                )
            );


        modal.show();


    } catch (error) {

        console.error(error);

        showMessage(
            "Unable to load project.",
            "danger"
        );

    }

}


// ======================================
// DELETE PROJECT
// ======================================

async function deleteProject(projectId) {

    const confirmed =
        confirm(
            "Are you sure you want to delete this project?"
        );


    if (!confirmed) {
        return;
    }


    try {

        const response =
            await fetch(
                `${API_URL}/projects/${projectId}`,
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
            "Project deleted successfully.",
            "success"
        );


        loadProjects();


    } catch (error) {

        console.error(error);

        showMessage(
            "Unable to connect to server.",
            "danger"
        );

    }

}


// ======================================
// CLEAR FORM
// ======================================

function clearProjectForm() {

    document.getElementById(
        "title"
    ).value = "";


    document.getElementById(
        "description"
    ).value = "";


    document.getElementById(
        "technologies"
    ).value = "";


    document.getElementById(
        "github_url"
    ).value = "";


    document.getElementById(
        "live_url"
    ).value = "";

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


    setTimeout(() => {

        element.innerHTML = "";

    }, 3000);

}


// ======================================
// HTML ESCAPING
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

loadProjects();