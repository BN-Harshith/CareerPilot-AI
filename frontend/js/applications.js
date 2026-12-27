const API_URL = window.CAREERPILOT_API_URL || "http://localhost:5000/api";

const token = localStorage.getItem("token");

let applications = [];


// ======================================
// AUTH CHECK
// ======================================

if (!token) {

    window.location.href = "login.html";

}


// ======================================
// LOAD APPLICATIONS
// ======================================

async function loadApplications() {

    try {

        const response = await fetch(
            `${API_URL}/applications`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );


        if (
            response.status === 401 ||
            response.status === 403
        ) {

            localStorage.clear();

            window.location.href = "login.html";

            return;
        }


        const data = await response.json();


        if (!response.ok) {

            showMessage(
                data.error,
                "danger"
            );

            return;
        }


        applications = data.applications;

        renderApplications();


    } catch (error) {

        console.error(error);

        showMessage(
            "Unable to load applications.",
            "danger"
        );

    }

}


// ======================================
// RENDER APPLICATIONS
// ======================================

function renderApplications() {

    const container =
        document.getElementById(
            "applicationsContainer"
        );


    const filter =
        document.getElementById(
            "statusFilter"
        ).value;


    let filtered =
        applications;


    if (filter !== "All") {

        filtered =
            applications.filter(
                application =>
                    application.status === filter
            );

    }


    container.innerHTML = "";


    if (filtered.length === 0) {

        container.innerHTML = `

            <div class="col-12">

                <div class="card border-0 shadow-sm">

                    <div class="card-body text-center p-5">

                        <h5>
                            No applications found
                        </h5>

                        <p class="text-secondary">
                            Apply for jobs to start tracking
                            your career progress.
                        </p>

                    </div>

                </div>

            </div>

        `;

        return;
    }


    filtered.forEach(application => {

        const card =
            document.createElement("div");


        card.className =
            "col-md-6 col-xl-4";


        const statusClass =
            getStatusClass(
                application.status
            );


        const appliedDate =
            application.applied_date
                ? new Date(
                    application.applied_date
                ).toLocaleDateString()
                : "N/A";


        card.innerHTML = `

            <div class="card border-0 shadow-sm h-100">

                <div class="card-body d-flex flex-column">

                    <div class="d-flex justify-content-between">

                        <span class="badge bg-${statusClass}">
                            ${escapeHtml(
                                application.status
                            )}
                        </span>

                        <small class="text-secondary">
                            ${appliedDate}
                        </small>

                    </div>


                    <h5 class="fw-bold mt-3">
                        ${escapeHtml(
                            application.job_title
                        )}
                    </h5>


                    <p class="mb-1">
                        🏢 ${escapeHtml(
                            application.company
                        )}
                    </p>


                    <p class="text-secondary">
                        📍 ${
                            escapeHtml(
                                application.location ||
                                "Not specified"
                            )
                        }
                    </p>


                    ${
                        application.notes
                        ? `
                            <div class="alert alert-light small">
                                ${escapeHtml(
                                    application.notes
                                )}
                            </div>
                        `
                        : ""
                    }


                    <div class="mt-auto">

                        <button
                            class="btn btn-sm btn-outline-primary me-2"
                            onclick="editApplication(${application.id})"
                        >
                            Update
                        </button>

                        <button
                            class="btn btn-sm btn-outline-danger"
                            onclick="deleteApplication(${application.id})"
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
// UPDATE APPLICATION
// ======================================

async function editApplication(
    applicationId
) {

    try {

        const response =
            await fetch(
                `${API_URL}/applications/${applicationId}`,
                {
                    headers: {
                        Authorization:
                            `Bearer ${token}`
                    }
                }
            );


        const application =
            await response.json();


        if (!response.ok) {

            showMessage(
                application.error,
                "danger"
            );

            return;
        }


        document.getElementById(
            "applicationId"
        ).value =
            application.id;


        document.getElementById(
            "applicationStatus"
        ).value =
            application.status;


        document.getElementById(
            "applicationNotes"
        ).value =
            application.notes || "";


        const modal =
            new bootstrap.Modal(
                document.getElementById(
                    "statusModal"
                )
            );


        modal.show();


    } catch (error) {

        console.error(error);

        showMessage(
            "Unable to load application.",
            "danger"
        );

    }

}


// ======================================
// SAVE STATUS
// ======================================

document
    .getElementById("saveStatusBtn")
    .addEventListener(
        "click",
        async () => {

            const applicationId =
                document.getElementById(
                    "applicationId"
                ).value;


            const status =
                document.getElementById(
                    "applicationStatus"
                ).value;


            const notes =
                document.getElementById(
                    "applicationNotes"
                ).value.trim();


            try {

                const response =
                    await fetch(
                        `${API_URL}/applications/${applicationId}`,
                        {
                            method: "PUT",

                            headers: {

                                "Content-Type":
                                    "application/json",

                                Authorization:
                                    `Bearer ${token}`

                            },

                            body: JSON.stringify({
                                status,
                                notes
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


                const modalElement =
                    document.getElementById(
                        "statusModal"
                    );


                const modal =
                    bootstrap.Modal.getInstance(
                        modalElement
                    );


                modal.hide();


                showMessage(
                    "Application updated successfully! ✅",
                    "success"
                );


                loadApplications();


            } catch (error) {

                console.error(error);

                showMessage(
                    "Unable to update application.",
                    "danger"
                );

            }

        }
    );


// ======================================
// DELETE APPLICATION
// ======================================

async function deleteApplication(
    applicationId
) {

    const confirmed =
        confirm(
            "Delete this application?"
        );


    if (!confirmed) {
        return;
    }


    try {

        const response =
            await fetch(
                `${API_URL}/applications/${applicationId}`,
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
            "Application deleted successfully.",
            "success"
        );


        loadApplications();


    } catch (error) {

        console.error(error);

        showMessage(
            "Unable to delete application.",
            "danger"
        );

    }

}


// ======================================
// STATUS COLORS
// ======================================

function getStatusClass(status) {

    const classes = {

        Saved: "secondary",

        Applied: "primary",

        Assessment: "info",

        Interview: "warning",

        Selected: "success",

        Rejected: "danger"

    };


    return classes[status] || "secondary";

}


// ======================================
// FILTER
// ======================================

document
    .getElementById("statusFilter")
    .addEventListener(
        "change",
        renderApplications
    );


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

loadApplications();