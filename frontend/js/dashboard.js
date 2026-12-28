const API_URL = window.CAREERPILOT_API_URL || "http://localhost:5000/api";

// ======================================
// AUTH CHECK
// ======================================

const token = localStorage.getItem("token");
if (!token) {
    window.location.href = "login.html";
}

const user = JSON.parse(localStorage.getItem("user") || "{}");

if (user.username) {
    document.getElementById("usernameDisplay").textContent = user.username;
    document.getElementById("welcomeMessage").textContent = `Welcome back, ${user.username}! 👋`;
}

if (user.role === "admin" || user.role === "super_admin") {
    const adminLink = document.getElementById("adminSidebarLink");
    if (adminLink) adminLink.classList.remove("d-none");
}

if (user.role === "super_admin") {
    const superLink = document.getElementById("superAdminSidebarLink");
    if (superLink) superLink.classList.remove("d-none");
}

// ======================================
// SMOOTH NUMBER COUNT-UP
// ======================================

function animateCounter(el, target, suffix = "") {
    const end = Number(target) || 0;
    const duration = 650;
    const startTime = performance.now();

    function step(now) {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(eased * end);
        el.textContent = `${current}${suffix}`;
        if (progress < 1) requestAnimationFrame(step);
    }

    requestAnimationFrame(step);
}

// ======================================
// STATUS BADGE COLOR
// ======================================

function getStatusBadgeStyle(status) {
    const map = {
        Saved: "background:rgba(100,116,139,0.25);color:#cbd5e1;",
        Applied: "background:rgba(59,130,246,0.22);color:#93c5fd;",
        Assessment: "background:rgba(245,158,11,0.22);color:#fcd34d;",
        Interview: "background:rgba(6,182,212,0.22);color:#67e8f9;",
        Selected: "background:rgba(16,185,129,0.22);color:#6ee7b7;",
        Rejected: "background:rgba(244,63,94,0.22);color:#fda4af;",
        Upcoming: "background:rgba(6,182,212,0.22);color:#67e8f9;",
        Completed: "background:rgba(16,185,129,0.22);color:#6ee7b7;",
        Cancelled: "background:rgba(244,63,94,0.22);color:#fda4af;"
    };
    return map[status] || "background:rgba(59,130,246,0.22);color:#93c5fd;";
}

// ======================================
// LOAD ENHANCED ANALYTICS
// ======================================

async function loadAnalytics() {
    try {
        const response = await fetch(`${API_URL}/analytics`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        if (response.status === 401 || response.status === 403) {
            localStorage.clear();
            window.location.href = "login.html";
            return;
        }

        const data = await response.json();
        const a = data.analytics;

        // Hero Banner: Career Goal + Profile Readiness Ring
        const goalEl = document.getElementById("careerGoalBadge");
        goalEl.textContent = a.career_goal
            ? `🎯 Goal: ${a.career_goal}`
            : "🎯 Goal: Set your career goal";

        const pct = Number(a.profile_completeness) || 0;
        document.getElementById("readinessRing").style.setProperty("--pct", pct);
        animateCounter(document.getElementById("readinessPctText"), pct, "%");
        document.getElementById("readinessLabel").textContent =
            pct >= 80 ? "Interview Ready" : pct >= 50 ? "Strong Progress" : "Building Profile";

        // KPI Counters
        animateCounter(document.getElementById("applicationsCount"), a.total_applications);
        animateCounter(document.getElementById("interviewsCount"), a.total_interviews);
        animateCounter(document.getElementById("selectedCount"), a.selected);
        document.getElementById("successRate").textContent = `${a.success_rate}%`;

        const resumeEl = document.getElementById("resumeScoreStat");
        if (a.resume_score !== null && a.resume_score !== undefined) {
            animateCounter(resumeEl, a.resume_score, "/100");
        } else {
            resumeEl.textContent = "N/A";
        }
        document.getElementById("portfolioMeta").textContent =
            `${a.skills_count} skills · ${a.projects_count} projects`;

        // Application Pipeline
        const pipeline = document.getElementById("pipelineContainer");
        pipeline.innerHTML = "";

        if (!a.applications_by_status || a.applications_by_status.length === 0) {
            pipeline.innerHTML = `
                <div class="col-12">
                    <div class="mini-list-item text-center text-secondary p-4">
                        No applications tracked yet. <a href="jobs.html">Explore matching jobs →</a>
                    </div>
                </div>
            `;
        } else {
            a.applications_by_status.forEach((item) => {
                pipeline.innerHTML += `
                    <div class="col-6 col-sm-4 col-md-4">
                        <div class="pipeline-card text-center">
                            <h4 class="fw-bold metric-number mb-1">${item.count}</h4>
                            <span class="badge" style="${getStatusBadgeStyle(item.status)}">${item.status}</span>
                        </div>
                    </div>
                `;
            });
        }

        // Recent Applications
        const recentEl = document.getElementById("recentApplicationsList");
        if (!a.recent_applications || a.recent_applications.length === 0) {
            recentEl.innerHTML = `<div class="text-secondary small">Your recent job applications will appear here.</div>`;
        } else {
            recentEl.innerHTML = a.recent_applications
                .map(
                    (app) => `
                    <div class="mini-list-item d-flex justify-content-between align-items-center gap-2">
                        <div>
                            <div class="fw-semibold">${app.job_title}</div>
                            <small class="text-secondary">${app.company}${app.location ? ` · ${app.location}` : ""}</small>
                        </div>
                        <span class="badge" style="${getStatusBadgeStyle(app.status)}">${app.status}</span>
                    </div>
                `
                )
                .join("");
        }

        // Top Skills
        const skillsEl = document.getElementById("topSkillsContainer");
        document.getElementById("avgProficiencyBadge").textContent = `${a.avg_proficiency} / 5`;

        if (!a.top_skills || a.top_skills.length === 0) {
            skillsEl.innerHTML = `
                <div class="mini-list-item text-center text-secondary p-3">
                    No skills added yet. <a href="skills.html">Add your technical skills →</a>
                </div>
            `;
        } else {
            skillsEl.innerHTML = a.top_skills
                .map((skill) => {
                    const width = Math.min(100, Math.round((Number(skill.proficiency) / 5) * 100));
                    return `
                        <div>
                            <div class="d-flex justify-content-between small mb-1">
                                <span class="fw-semibold">${skill.skill_name}</span>
                                <span class="metric-number text-info">Lv.${skill.proficiency}/5</span>
                            </div>
                            <div class="progress" style="height: 8px;">
                                <div class="progress-bar" style="width: ${width}%"></div>
                            </div>
                        </div>
                    `;
                })
                .join("");
        }

        // Recommended Jobs
        const jobsEl = document.getElementById("recommendedJobsContainer");
        if (!a.recommended_jobs || a.recommended_jobs.length === 0) {
            jobsEl.innerHTML = `
                <div class="mini-list-item text-center text-secondary p-3">
                    No jobs available right now. Check back soon!
                </div>
            `;
        } else {
            jobsEl.innerHTML = a.recommended_jobs
                .map((job) => {
                    const badgeStyle =
                        job.match_score >= 75
                            ? "background:rgba(16,185,129,0.22);color:#6ee7b7;"
                            : job.match_score >= 45
                            ? "background:rgba(245,158,11,0.22);color:#fcd34d;"
                            : "background:rgba(59,130,246,0.22);color:#93c5fd;";
                    return `
                        <div class="mini-list-item d-flex justify-content-between align-items-center gap-3">
                            <div>
                                <div class="fw-bold">${job.job_title}</div>
                                <small class="text-secondary">${job.company}${job.location ? ` · ${job.location}` : ""}${job.salary ? ` · ${job.salary}` : ""}</small>
                                ${
                                    job.missing_skills && job.missing_skills.length
                                        ? `<div class="mt-1 small text-secondary">Gap: ${job.missing_skills.join(", ")}</div>`
                                        : ""
                                }
                            </div>
                            <div class="text-end flex-shrink-0">
                                <span class="badge metric-number px-3 py-2" style="${badgeStyle}">${job.match_score}% Match</span>
                            </div>
                        </div>
                    `;
                })
                .join("");
        }

        // Upcoming Interviews
        const interviewsEl = document.getElementById("upcomingInterviewsContainer");
        if (!a.upcoming_interviews || a.upcoming_interviews.length === 0) {
            interviewsEl.innerHTML = `
                <div class="mini-list-item text-center text-secondary p-4">
                    No interviews scheduled yet.<br>
                    <a href="interviews.html" class="d-inline-block mt-2">Schedule &amp; generate prep questions →</a>
                </div>
            `;
        } else {
            interviewsEl.innerHTML = a.upcoming_interviews
                .map((item) => {
                    const dateText = item.scheduled_date
                        ? new Date(item.scheduled_date).toLocaleString()
                        : "Date TBD";
                    return `
                        <div class="mini-list-item">
                            <div class="d-flex justify-content-between align-items-start gap-2">
                                <div>
                                    <div class="fw-semibold">${item.job_title || "Interview Session"}</div>
                                    <small class="text-secondary">${item.company || "Practice Session"} · ${dateText}</small>
                                </div>
                                <span class="badge" style="${getStatusBadgeStyle(item.status)}">${item.status}</span>
                            </div>
                        </div>
                    `;
                })
                .join("");
        }
    } catch (error) {
        console.error("Analytics error:", error);
    }
}

// ======================================
// COPILOT SHORTCUT BUTTONS
// ======================================

const openCopilotHeaderBtn = document.getElementById("openCopilotHeaderBtn");
if (openCopilotHeaderBtn) {
    openCopilotHeaderBtn.addEventListener("click", () => {
        if (window.openCareerCopilot) window.openCareerCopilot();
    });
}

const askCopilotBannerBtn = document.getElementById("askCopilotBannerBtn");
if (askCopilotBannerBtn) {
    askCopilotBannerBtn.addEventListener("click", () => {
        if (window.openCareerCopilot) {
            window.openCareerCopilot("Review my career readiness");
        }
    });
}

// ======================================
// LOGOUT
// ======================================

document.getElementById("logoutBtn").addEventListener("click", () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "login.html";
});

// ======================================
// START
// ======================================

loadAnalytics();
