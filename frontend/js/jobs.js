const API_URL = window.CAREERPILOT_API_URL || "http://localhost:5000/api";

const token = localStorage.getItem("token");

let selectedJobId = null;
let allJobsWithMatches = [];


// ======================================
// AUTH CHECK
// ======================================

if (!token) {

    window.location.href = "login.html";

}


// ======================================
// LOAD JOBS
// ======================================

async function loadJobs() {

    const container =
        document.getElementById("jobsContainer");

    container.innerHTML = `
        <div class="col-12 text-center p-5">
            <div class="spinner-border text-primary"></div>
            <p class="text-secondary mt-3">
                Loading opportunities...
            </p>
        </div>
    `;


    try {

        const response =
            await fetch(
                `${API_URL}/jobs`,
                {
                    headers: {
                        Authorization:
                            `Bearer ${token}`
                    }
                }
            );


        if (
            response.status === 401 ||
            response.status === 403
        ) {

            localStorage.clear();

            window.location.href =
                "login.html";

            return;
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


        if (data.jobs.length === 0) {

            container.innerHTML = `

                <div class="col-12">

                    <div class="card border-0 shadow-sm">

                        <div class="card-body text-center p-5">

                            <h5>
                                No jobs available
                            </h5>

                            <p class="text-secondary">
                                New opportunities will appear here.
                            </p>

                        </div>

                    </div>

                </div>

            `;

            return;
        }


        allJobsWithMatches = await Promise.all(
            data.jobs.map(async (job) => {
                let matchScore = 0;
                try {
                    const matchRes = await fetch(`${API_URL}/matching/${job.id}`, {
                        headers: { Authorization: `Bearer ${token}` }
                    });
                    if (matchRes.ok) {
                        const matchData = await matchRes.json();
                        matchScore = matchData.match_score || 0;
                    }
                } catch (err) {
                    console.error("Match calculation error:", err);
                }
                return { ...job, matchScore };
            })
        );

        filterAndRenderJobs();


    } catch (error) {

        console.error(error);

        showMessage(
            "Unable to load jobs.",
            "danger"
        );

    }

}


function filterAndRenderJobs() {
    const searchInput = document.getElementById("jobSearchInput");
    const typeSelect = document.getElementById("jobTypeFilter");
    const query = searchInput ? searchInput.value.trim().toLowerCase() : "";
    const jobType = typeSelect ? typeSelect.value : "All";

    const filtered = allJobsWithMatches.filter((job) => {
        const matchesQuery =
            !query ||
            (job.job_title || "").toLowerCase().includes(query) ||
            (job.company || "").toLowerCase().includes(query) ||
            (job.location || "").toLowerCase().includes(query);
        const matchesType =
            jobType === "All" ||
            (job.job_type || "Full-time").toLowerCase() === jobType.toLowerCase();
        return matchesQuery && matchesType;
    });

    const container = document.getElementById("jobsContainer");
    container.innerHTML = "";

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="col-12">
                <div class="card border-0">
                    <div class="card-body text-center p-5">
                        <h5>No matching jobs found</h5>
                        <p class="text-secondary mb-0">Try adjusting your search keywords or job type filter.</p>
                    </div>
                </div>
            </div>
        `;
        return;
    }

    filtered.forEach((job) => renderJob(job));
}

const jobSearchInput = document.getElementById("jobSearchInput");
if (jobSearchInput) {
    jobSearchInput.addEventListener("input", filterAndRenderJobs);
}

const jobTypeFilter = document.getElementById("jobTypeFilter");
if (jobTypeFilter) {
    jobTypeFilter.addEventListener("change", filterAndRenderJobs);
}


// ======================================
// RENDER JOB
// ======================================

function renderJob(job) {

    const container =
        document.getElementById(
            "jobsContainer"
        );


    const matchScore = job.matchScore || 0;
    const matchClass =
        matchScore >= 80
            ? "success"
            : matchScore >= 50
            ? "warning"
            : "danger";


    const card =
        document.createElement("div");


    card.className =
        "col-md-6 col-xl-4";


    card.innerHTML = `

        <div class="card border-0 shadow-sm h-100">

            <div class="card-body d-flex flex-column">

                <div class="d-flex justify-content-between">

                    <span class="badge bg-light text-dark">
                        ${escapeHtml(
                            job.job_type ||
                            "Full-time"
                        )}
                    </span>

                    <span class="badge bg-${matchClass}">
                        ${matchScore}% Match
                    </span>

                </div>


                <h5 class="fw-bold mt-3">
                    ${escapeHtml(job.job_title)}
                </h5>


                <p class="mb-1">
                    🏢 ${escapeHtml(job.company)}
                </p>


                <p class="text-secondary mb-1">
                    📍 ${
                        escapeHtml(
                            job.location ||
                            "Not specified"
                        )
                    }
                </p>


                <p class="text-secondary">
                    💰 ${
                        escapeHtml(
                            job.salary ||
                            "Salary not specified"
                        )
                    }
                </p>


                <p class="text-secondary">
                    ${
                        escapeHtml(
                            job.description ||
                            "No description available."
                        )
                    }
                </p>


                <div class="mt-auto">

                    <button
                        class="btn btn-outline-primary w-100"
                        onclick="viewJob(${job.id})"
                    >
                        View Details
                    </button>

                </div>

            </div>

        </div>

    `;


    container.appendChild(card);

}


// ======================================
// VIEW JOB
// ======================================

async function viewJob(jobId) {

    selectedJobId = jobId;


    try {

        const response =
            await fetch(
                `${API_URL}/jobs/${jobId}`,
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

            showMessage(
                data.error,
                "danger"
            );

            return;
        }


        const job =
            data.job;

        const skills =
            data.required_skills || [];


        document.getElementById(
            "jobModalTitle"
        ).textContent =
            `${job.job_title} — ${job.company}`;


        let skillsHTML = "";


        if (skills.length > 0) {

            skillsHTML = skills.map(
                skill => `

                    <span class="badge bg-light text-dark me-2 mb-2">

                        ${escapeHtml(
                            skill.skill_name
                        )}

                        · ${skill.required_level}/5

                    </span>

                `
            ).join("");

        } else {

            skillsHTML =
                `<span class="text-secondary">
                    No required skills listed.
                </span>`;

        }


        document.getElementById(
            "jobModalBody"
        ).innerHTML = `

            <p>
                <strong>Company:</strong>
                ${escapeHtml(job.company)}
            </p>

            <p>
                <strong>Location:</strong>
                ${escapeHtml(
                    job.location ||
                    "Not specified"
                )}
            </p>

            <p>
                <strong>Job Type:</strong>
                ${escapeHtml(
                    job.job_type ||
                    "Not specified"
                )}
            </p>

            <p>
                <strong>Salary:</strong>
                ${escapeHtml(
                    job.salary ||
                    "Not specified"
                )}
            </p>

            <hr>

            <h6 class="fw-bold">
                Description
            </h6>

            <p class="text-secondary">
                ${escapeHtml(
                    job.description ||
                    "No description available."
                )}
            </p>

            <h6 class="fw-bold mt-4">
                Required Skills
            </h6>

            <div class="mt-2">
                ${skillsHTML}
            </div>

        `;


        const modal =
            new bootstrap.Modal(
                document.getElementById(
                    "jobModal"
                )
            );


        modal.show();


    } catch (error) {

        console.error(error);

        showMessage(
            "Unable to load job details.",
            "danger"
        );

    }

}


// ======================================
// APPLY FOR JOB
// ======================================

document
    .getElementById("applyJobBtn")
    .addEventListener(
        "click",
        async () => {

            if (!selectedJobId) {
                return;
            }


            try {

                const response =
                    await fetch(
                        `${API_URL}/applications`,
                        {
                            method: "POST",

                            headers: {

                                "Content-Type":
                                    "application/json",

                                Authorization:
                                    `Bearer ${token}`

                            },

                            body: JSON.stringify({

                                job_id:
                                    selectedJobId,

                                status:
                                    "Applied",

                                notes:
                                    "Applied through CareerPilot AI."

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
                        "jobModal"
                    );


                const modal =
                    bootstrap.Modal.getInstance(
                        modalElement
                    );


                modal.hide();


                showMessage(
                    "Application submitted successfully! 🎉",
                    "success"
                );


            } catch (error) {

                console.error(error);

                showMessage(
                    "Unable to submit application.",
                    "danger"
                );

            }

        }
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

loadJobs();