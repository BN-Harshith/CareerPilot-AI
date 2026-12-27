const API_URL = window.CAREERPILOT_API_URL || "http://localhost:5000/api";
const token = localStorage.getItem("token");

if (!token) {
    window.location.href = "login.html";
}

function showMessage(text, type = "info") {
    const el = document.getElementById("message");
    el.innerHTML = `<div class="alert alert-${type} mb-4">${text}</div>`;
    setTimeout(() => {
        el.innerHTML = "";
    }, 3500);
}

function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text || "";
    return div.innerHTML;
}

async function loadJobsForSelect() {
    try {
        const res = await fetch(`${API_URL}/jobs`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) return;
        const data = await res.json();
        const select = document.getElementById("interviewJobId");
        (data.jobs || []).forEach((job) => {
            const opt = document.createElement("option");
            opt.value = job.id;
            opt.textContent = `${job.job_title} — ${job.company}`;
            select.appendChild(opt);
        });
    } catch (err) {
        console.error(err);
    }
}

async function loadInterviews() {
    const container = document.getElementById("interviewsContainer");
    container.innerHTML = `
        <div class="col-12 text-center p-5">
            <div class="spinner-border text-primary"></div>
            <p class="text-secondary mt-3">Loading interview sessions...</p>
        </div>
    `;

    try {
        const res = await fetch(`${API_URL}/interviews`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        if (res.status === 401 || res.status === 403) {
            localStorage.clear();
            window.location.href = "login.html";
            return;
        }

        const data = await res.json();
        const interviews = data.interviews || [];

        if (interviews.length === 0) {
            container.innerHTML = `
                <div class="col-12">
                    <div class="card border-0">
                        <div class="card-body text-center p-5">
                            <div style="font-size:2.4rem;" class="mb-2">🎤</div>
                            <h5 class="fw-bold">No interviews scheduled yet</h5>
                            <p class="text-secondary mb-3">
                                Schedule an upcoming interview or mock session to auto-generate tailored practice questions.
                            </p>
                            <button class="btn btn-primary" data-bs-toggle="modal" data-bs-target="#scheduleInterviewModal">
                                + Schedule Your First Session
                            </button>
                        </div>
                    </div>
                </div>
            `;
            return;
        }

        container.innerHTML = "";
        interviews.forEach((item) => {
            const dateStr = item.scheduled_date
                ? new Date(item.scheduled_date).toLocaleString()
                : "Flexible / Self-Paced";
            const statusClass =
                item.status === "Completed"
                    ? "success"
                    : item.status === "Cancelled"
                    ? "danger"
                    : "info";

            const questionsHtml = (item.questions || [])
                .map(
                    (q) => `
                    <div class="mini-list-item mb-2">
                        <div class="d-flex justify-content-between align-items-center mb-1 gap-2">
                            <span class="badge bg-primary">${escapeHtml(q.category || "General")}</span>
                            <small class="text-secondary">${escapeHtml(q.difficulty || "Medium")}</small>
                        </div>
                        <div class="fw-semibold small mb-2">${escapeHtml(q.question)}</div>
                        <textarea
                            class="form-control form-control-sm mb-2 question-answer-input"
                            rows="2"
                            data-question-id="${q.id}"
                            placeholder="Draft your STAR or technical answer here..."
                        >${escapeHtml(q.answer || "")}</textarea>
                        <button
                            type="button"
                            class="btn btn-sm btn-outline-primary save-answer-btn"
                            data-question-id="${q.id}"
                        >
                            Save Answer
                        </button>
                    </div>
                `
                )
                .join("");

            const col = document.createElement("div");
            col.className = "col-12";
            col.innerHTML = `
                <div class="card border-0">
                    <div class="card-body p-4">
                        <div class="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
                            <div>
                                <div class="d-flex align-items-center gap-2 mb-1">
                                    <span class="badge bg-${statusClass}">${escapeHtml(item.status)}</span>
                                    <small class="text-secondary">${dateStr}</small>
                                </div>
                                <h4 class="fw-bold mb-1">
                                    ${escapeHtml(item.job_title || "Mock / General Interview")}
                                </h4>
                                <div class="text-secondary small">
                                    ${escapeHtml(item.company || "CareerPilot Prep Session")}
                                    ${item.notes ? ` · ${escapeHtml(item.notes)}` : ""}
                                </div>
                            </div>

                            <div class="d-flex flex-wrap gap-2">
                                <select class="form-select form-select-sm status-select" data-id="${item.id}" style="width:auto;">
                                    <option value="Upcoming" ${item.status === "Upcoming" ? "selected" : ""}>Upcoming</option>
                                    <option value="Completed" ${item.status === "Completed" ? "selected" : ""}>Completed</option>
                                    <option value="Cancelled" ${item.status === "Cancelled" ? "selected" : ""}>Cancelled</option>
                                </select>
                                <button type="button" class="btn btn-sm btn-outline-danger delete-interview-btn" data-id="${item.id}">
                                    Delete
                                </button>
                            </div>
                        </div>

                        <hr class="my-3">

                        <h6 class="fw-bold mb-3">🧠 Practice Questions (${(item.questions || []).length})</h6>
                        ${questionsHtml || `<p class="text-secondary small">No questions attached to this session.</p>`}
                    </div>
                </div>
            `;
            container.appendChild(col);
        });

        bindInterviewActions();
    } catch (err) {
        console.error(err);
        showMessage("Failed to load interviews.", "danger");
    }
}

function bindInterviewActions() {
    document.querySelectorAll(".save-answer-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const qId = btn.dataset.questionId;
            const textarea = document.querySelector(`.question-answer-input[data-question-id="${qId}"]`);
            btn.disabled = true;
            btn.textContent = "Saving...";

            try {
                const res = await fetch(`${API_URL}/interviews/questions/${qId}`, {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ answer: textarea.value })
                });
                if (!res.ok) throw new Error("Could not save answer");
                btn.textContent = "Saved ✓";
                setTimeout(() => {
                    btn.textContent = "Save Answer";
                    btn.disabled = false;
                }, 1200);
            } catch (err) {
                btn.textContent = "Save Answer";
                btn.disabled = false;
                showMessage(err.message, "danger");
            }
        });
    });

    document.querySelectorAll(".status-select").forEach((sel) => {
        sel.addEventListener("change", async () => {
            const id = sel.dataset.id;
            try {
                const res = await fetch(`${API_URL}/interviews/${id}`, {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ status: sel.value })
                });
                if (!res.ok) throw new Error("Status update failed");
                showMessage("Interview status updated.", "success");
                loadInterviews();
            } catch (err) {
                showMessage(err.message, "danger");
            }
        });
    });

    document.querySelectorAll(".delete-interview-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const id = btn.dataset.id;
            try {
                const res = await fetch(`${API_URL}/interviews/${id}`, {
                    method: "DELETE",
                    headers: { Authorization: `Bearer ${token}` }
                });
                if (!res.ok) throw new Error("Delete failed");
                showMessage("Interview removed.", "info");
                loadInterviews();
            } catch (err) {
                showMessage(err.message, "danger");
            }
        });
    });
}

document.getElementById("saveInterviewBtn").addEventListener("click", async () => {
    const jobId = document.getElementById("interviewJobId").value || null;
    const scheduledDate = document.getElementById("interviewDate").value || null;
    const notes = document.getElementById("interviewNotes").value.trim();
    const generateQuestions = document.getElementById("generateQuestionsCheck").checked;

    const btn = document.getElementById("saveInterviewBtn");
    btn.disabled = true;
    btn.textContent = "Scheduling...";

    try {
        const res = await fetch(`${API_URL}/interviews`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
                job_id: jobId ? Number(jobId) : null,
                scheduled_date: scheduledDate,
                notes,
                generate_questions: generateQuestions
            })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to schedule interview");

        const modalEl = document.getElementById("scheduleInterviewModal");
        const modal = bootstrap.Modal.getInstance(modalEl);
        if (modal) modal.hide();

        document.getElementById("interviewNotes").value = "";
        showMessage("Interview scheduled with practice questions! 🎤", "success");
        loadInterviews();
    } catch (err) {
        showMessage(err.message, "danger");
    } finally {
        btn.disabled = false;
        btn.textContent = "Schedule & Generate";
    }
});

document.getElementById("logoutBtn").addEventListener("click", () => {
    localStorage.clear();
    window.location.href = "login.html";
});

loadJobsForSelect();
loadInterviews();
