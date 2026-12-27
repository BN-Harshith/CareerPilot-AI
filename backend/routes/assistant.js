const express = require("express");
const { GoogleGenAI } = require("@google/genai");

const db = require("../database");
const authenticateToken = require("../middleware/authMiddleware");

const router = express.Router();

const GEMINI_MODEL = "gemini-4-hydrogen";

const dbGet = (sql, params = []) =>
    new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
    });

const dbAll = (sql, params = []) =>
    new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
    });

function getGeminiClient() {
    const apiKey = (process.env.GEMINI_API_KEY || "").trim();
    if (!apiKey) return null;
    return new GoogleGenAI({ apiKey });
}

async function gatherUserCareerContext(userId) {
    const [user, profile, skills, projects, resumeAnalysis, applications, interviews, jobs, jobSkills] =
        await Promise.all([
            dbGet(`SELECT id, username, email, role FROM users WHERE id = ?`, [userId]),
            dbGet(`SELECT * FROM profiles WHERE user_id = ?`, [userId]),
            dbAll(
                `SELECT s.id, s.skill_name, us.proficiency
                 FROM user_skills us
                 INNER JOIN skills s ON us.skill_id = s.id
                 WHERE us.user_id = ?
                 ORDER BY us.proficiency DESC`,
                [userId]
            ),
            dbAll(`SELECT title, technologies, description FROM projects WHERE user_id = ?`, [userId]),
            dbGet(
                `SELECT r.file_name, ra.score, ra.strengths, ra.weaknesses, ra.suggestions
                 FROM resumes r
                 LEFT JOIN resume_analysis ra ON ra.resume_id = r.id
                 WHERE r.user_id = ?
                 ORDER BY ra.analyzed_at DESC
                 LIMIT 1`,
                [userId]
            ),
            dbAll(
                `SELECT a.status, j.company, j.job_title
                 FROM applications a
                 INNER JOIN jobs j ON a.job_id = j.id
                 WHERE a.user_id = ?`,
                [userId]
            ),
            dbAll(
                `SELECT i.status, i.scheduled_date, j.company, j.job_title
                 FROM interviews i
                 LEFT JOIN jobs j ON i.job_id = j.id
                 WHERE i.user_id = ?`,
                [userId]
            ),
            dbAll(`SELECT id, company, job_title, location, job_type, salary FROM jobs`),
            dbAll(
                `SELECT js.job_id, js.skill_id, js.required_level, s.skill_name
                 FROM job_skills js
                 INNER JOIN skills s ON js.skill_id = s.id`
            )
        ]);

    const userSkillMap = new Map(skills.map((s) => [s.id, Number(s.proficiency || 1)]));
    const skillsByJob = new Map();
    jobSkills.forEach((row) => {
        if (!skillsByJob.has(row.job_id)) skillsByJob.set(row.job_id, []);
        skillsByJob.get(row.job_id).push(row);
    });

    const missingDemand = new Map();
    const rankedJobs = jobs
        .map((job) => {
            const reqs = skillsByJob.get(job.id) || [];
            let scoreSum = 0;
            const missing = [];
            reqs.forEach((req) => {
                const level = userSkillMap.get(req.skill_id);
                if (!level) {
                    missing.push(req.skill_name);
                    missingDemand.set(req.skill_name, (missingDemand.get(req.skill_name) || 0) + 1);
                    return;
                }
                scoreSum +=
                    level >= req.required_level
                        ? 100
                        : Math.round((level / req.required_level) * 100);
            });
            return {
                ...job,
                match_score: reqs.length > 0 ? Math.round(scoreSum / reqs.length) : 0,
                missing_skills: missing
            };
        })
        .sort((a, b) => b.match_score - a.match_score);

    const topMissingSkills = [...missingDemand.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, count]) => ({ name, count }));

    return {
        user,
        profile,
        skills,
        projects,
        resumeAnalysis,
        applications,
        interviews,
        rankedJobs,
        topMissingSkills
    };
}

function buildSystemInstruction(ctx) {
    const profileSummary = ctx.profile
        ? `Name: ${ctx.profile.full_name || ctx.user?.username}, Goal: ${ctx.profile.career_goal || "Not set"}, Education: ${ctx.profile.education || "Not set"}, Location: ${ctx.profile.location || "Not set"}, Bio: ${ctx.profile.bio || "Not set"}`
        : `Username: ${ctx.user?.username || "User"} (profile not filled yet)`;

    const skillsList = ctx.skills.length
        ? ctx.skills.map((s) => `${s.skill_name} (Lv.${s.proficiency}/5)`).join(", ")
        : "None added yet";

    const projectsList = ctx.projects.length
        ? ctx.projects.map((p) => `${p.title} [${p.technologies || "N/A"}]`).join("; ")
        : "None added yet";

    const resumeSummary = ctx.resumeAnalysis
        ? `File: ${ctx.resumeAnalysis.file_name}, Score: ${ctx.resumeAnalysis.score}/100, Weaknesses: ${ctx.resumeAnalysis.weaknesses || "[]"}`
        : "No resume uploaded yet";

    const jobsSummary = ctx.rankedJobs.length
        ? ctx.rankedJobs
              .slice(0, 5)
              .map(
                  (j) =>
                      `${j.job_title} at ${j.company} (${j.match_score}% match; missing: ${
                          j.missing_skills.join(", ") || "none"
                      })`
              )
              .join(" | ")
        : "No jobs posted";

    const appsSummary = ctx.applications.length
        ? ctx.applications.map((a) => `${a.job_title} at ${a.company} [${a.status}]`).join("; ")
        : "No applications yet";

    return [
        "You are CareerPilot Copilot, a concise, practical AI career coach embedded inside the CareerPilot AI web app.",
        "Always ground your guidance in the user's real database context below. Keep responses structured with short bullet points and bold headings (**Heading**). Do not invent jobs or scores that contradict the context.",
        "--- USER LIVE CAREER CONTEXT ---",
        `Profile: ${profileSummary}`,
        `Skills (${ctx.skills.length}): ${skillsList}`,
        `Projects (${ctx.projects.length}): ${projectsList}`,
        `Resume Analysis: ${resumeSummary}`,
        `Top Ranked Jobs: ${jobsSummary}`,
        `Applications (${ctx.applications.length}): ${appsSummary}`,
        `Scheduled Interviews (${ctx.interviews.length}): ${ctx.interviews.map((i) => `${i.job_title || "Mock"} (${i.status})`).join("; ") || "None"}`,
        `Most Requested Missing Skills: ${ctx.topMissingSkills.map((s) => `${s.name} (${s.count} jobs)`).join(", ") || "None"}`
    ].join("\n");
}

function suggestActionsForMessage(message) {
    const q = (message || "").toLowerCase();
    if (q.includes("resume") || q.includes("cv") || q.includes("ats")) {
        return [{ label: "Open Resume Intelligence", href: "resume.html" }];
    }
    if (q.includes("skill") || q.includes("learn") || q.includes("gap")) {
        return [
            { label: "Manage Skills", href: "skills.html" },
            { label: "View Jobs", href: "jobs.html" }
        ];
    }
    if (q.includes("job") || q.includes("match") || q.includes("apply")) {
        return [{ label: "Explore Jobs", href: "jobs.html" }];
    }
    if (q.includes("interview") || q.includes("question") || q.includes("prep")) {
        return [{ label: "Open Interview Prep", href: "interviews.html" }];
    }
    if (q.includes("pitch") || q.includes("bio") || q.includes("profile")) {
        return [{ label: "Update Profile", href: "profile.html" }];
    }
    return [
        { label: "View Dashboard", href: "dashboard.html" },
        { label: "Interview Prep", href: "interviews.html" }
    ];
}

function generateLocalFallbackReply(message, ctx) {
    const q = (message || "").toLowerCase();
    const name = (ctx.profile && ctx.profile.full_name) || (ctx.user && ctx.user.username) || "there";
    const goal = (ctx.profile && ctx.profile.career_goal) || "your target role";

    if (q.includes("resume") || q.includes("cv") || q.includes("ats")) {
        if (!ctx.resumeAnalysis) {
            return {
                reply: `Hi ${name}! You haven't uploaded a resume yet.\n\n**Next Steps:**\n• Upload a PDF resume on the **Resume Intelligence** page.\n• Include clear sections: **Education, Experience, Projects, Skills, and Certifications**.\n• Mention your top skills (${ctx.skills.slice(0, 4).map((s) => s.skill_name).join(", ") || "add skills first"}) and quantified impact metrics.`,
                actions: [{ label: "Open Resume Intelligence", href: "resume.html" }]
            };
        }

        const weaknesses = JSON.parse(ctx.resumeAnalysis.weaknesses || "[]");
        const suggestions = JSON.parse(ctx.resumeAnalysis.suggestions || "[]");
        const score = ctx.resumeAnalysis.score ?? 0;

        return {
            reply: `Your latest resume (**${ctx.resumeAnalysis.file_name}**) scored **${score}/100**.\n\n**Key Improvements:**\n${
                weaknesses.length
                    ? weaknesses.map((w) => `• ${w}`).join("\n")
                    : "• Structure looks solid! Focus on tailoring keywords to specific job descriptions."
            }\n\n**Actionable Tips:**\n${suggestions.slice(0, 3).map((s) => `• ${s}`).join("\n")}`,
            actions: [{ label: "Review Resume Analysis", href: "resume.html" }]
        };
    }

    if (q.includes("skill") || q.includes("learn") || q.includes("gap") || q.includes("roadmap")) {
        const current = ctx.skills.slice(0, 5).map((s) => `${s.skill_name} (Lv.${s.proficiency})`).join(", ");
        const gaps = ctx.topMissingSkills;

        return {
            reply: `Here is your **Skill Gap Analysis** for **${goal}**:\n\n• **Current Top Skills (${ctx.skills.length} total):** ${current || "None added yet"}\n${
                gaps.length
                    ? `• **High-Demand Skills Missing from Your Profile:**\n${gaps.map((g) => `  - **${g.name}** (requested by ${g.count} open role${g.count > 1 ? "s" : ""})`).join("\n")}`
                    : "• **Great coverage!** Keep pushing your existing skills to Level 4–5 and build portfolio projects around them."
            }`,
            actions: [
                { label: "Manage Skills", href: "skills.html" },
                { label: "View Jobs", href: "jobs.html" }
            ]
        };
    }

    if (q.includes("job") || q.includes("match") || q.includes("apply") || q.includes("role")) {
        if (ctx.rankedJobs.length === 0) {
            return {
                reply: `There are currently no jobs posted in the database. Once jobs are added, I can rank them against your **${ctx.skills.length}** skills!`,
                actions: [{ label: "Open Jobs", href: "jobs.html" }]
            };
        }

        const top = ctx.rankedJobs.slice(0, 3);
        return {
            reply: `Based on your **${ctx.skills.length} skills**, here are your **Top Matched Opportunities**:\n\n${top
                .map(
                    (j, idx) =>
                        `${idx + 1}. **${j.job_title}** at **${j.company}** — **${j.match_score}% match**${
                            j.missing_skills.length ? ` (Missing: ${j.missing_skills.join(", ")})` : " (All required skills matched!)"
                        }`
                )
                .join("\n")}\n\nFocus on applying to roles above **70% match** while closing 1–2 missing skills.`,
            actions: [{ label: "Explore Jobs", href: "jobs.html" }]
        };
    }

    if (q.includes("interview") || q.includes("question") || q.includes("prep")) {
        const topSkills = ctx.skills.slice(0, 3).map((s) => s.skill_name);
        const upcoming = ctx.interviews.filter((i) => i.status === "Upcoming").length;

        return {
            reply: `You currently have **${upcoming} upcoming interview${upcoming === 1 ? "" : "s"}**. Here is a tailored prep set for **${goal}**:\n\n1. **System & Architecture:** Walk through how you designed **${(ctx.projects[0] && ctx.projects[0].title) || "your flagship project"}** and what you would scale differently.\n2. **Technical Deep-Dive:** ${
                topSkills.length
                    ? `Be ready to explain internals and real edge cases in **${topSkills.join(", ")}**.`
                    : "Add your core technical skills so I can tailor deeper technical questions."
            }\n3. **Behavioral (STAR):** Tell me about a tight deadline or bug where you had to prioritize ruthlessly.\n\nUse the **Interviews** workspace to schedule sessions and save your practice answers!`,
            actions: [{ label: "Open Interview Prep", href: "interviews.html" }]
        };
    }

    if (q.includes("pitch") || q.includes("bio") || q.includes("cover") || q.includes("summary")) {
        const topSkillNames = ctx.skills.slice(0, 4).map((s) => s.skill_name).join(", ") || "modern full-stack development";
        const projectName = ctx.projects[0] ? ctx.projects[0].title : "end-to-end software applications";
        return {
            reply: `Here is a tailored **Elevator Pitch / Profile Summary** you can copy:\n\n> "Hi, I'm **${name}**, focused on **${goal}**. I specialize in **${topSkillNames}**, and recently built **${projectName}** to solve real-world workflow challenges with clean, scalable architecture. I'm excited to bring strong ownership and rapid execution to your engineering team."`,
            actions: [{ label: "Update Profile Bio", href: "profile.html" }]
        };
    }

    const readinessItems = [
        `• **Profile:** ${ctx.profile && ctx.profile.career_goal ? `Target set to **${ctx.profile.career_goal}**` : "Missing career goal / bio — complete your profile"}`,
        `• **Skills:** ${ctx.skills.length} skill${ctx.skills.length === 1 ? "" : "s"} tracked`,
        `• **Projects:** ${ctx.projects.length} project${ctx.projects.length === 1 ? "" : "s"} showcased`,
        `• **Resume:** ${ctx.resumeAnalysis ? `Scored **${ctx.resumeAnalysis.score}/100**` : "Not uploaded yet"}`,
        `• **Pipeline:** ${ctx.applications.length} application${ctx.applications.length === 1 ? "" : "s"}, ${ctx.interviews.length} interview${ctx.interviews.length === 1 ? "" : "s"}`
    ];

    return {
        reply: `Hello **${name}**! I'm **CareerPilot Copilot**. Here's your live career snapshot:\n\n${readinessItems.join("\n")}\n\nAsk me about **resume improvements**, **skill gaps**, **best job matches**, **interview prep**, or **writing an elevator pitch**!`,
        actions: [
            { label: "View Dashboard", href: "dashboard.html" },
            { label: "Interview Prep", href: "interviews.html" }
        ]
    };
}

// ==========================================
// QUICK INSIGHTS FOR COPILOT GREETING
// ==========================================

router.get("/insights", authenticateToken, async (req, res) => {
    try {
        const ctx = await gatherUserCareerContext(req.user.userId);
        const overview = generateLocalFallbackReply("overview", ctx);
        const geminiConfigured = Boolean((process.env.GEMINI_API_KEY || "").trim());

        res.json({
            reply: overview.reply,
            actions: overview.actions,
            mode: geminiConfigured ? "gemini" : "local",
            model: geminiConfigured ? GEMINI_MODEL : "local-career-engine",
            quick_prompts: [
                "Review my career readiness",
                "Which jobs match me best?",
                "What skills should I learn next?",
                "How can I improve my resume?",
                "Give me interview prep questions",
                "Write my elevator pitch"
            ]
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==========================================
// CHAT WITH CAREER COPILOT (GEMINI + FALLBACK)
// ==========================================

router.post("/chat", authenticateToken, async (req, res) => {
    const { message, previous_interaction_id } = req.body;
    if (!message || !String(message).trim()) {
        return res.status(400).json({ error: "Message is required" });
    }

    try {
        const ctx = await gatherUserCareerContext(req.user.userId);
        const client = getGeminiClient();

        if (client) {
            try {
                const interaction = await client.interactions.create({
                    model: GEMINI_MODEL,
                    system_instruction: buildSystemInstruction(ctx),
                    input: String(message).trim(),
                    ...(previous_interaction_id ? { previous_interaction_id } : {})
                });

                if (interaction && interaction.output_text) {
                    return res.json({
                        reply: interaction.output_text,
                        interaction_id: interaction.id || null,
                        mode: "gemini",
                        model: GEMINI_MODEL,
                        actions: suggestActionsForMessage(message)
                    });
                }
            } catch (geminiError) {
                console.warn(
                    "Gemini API unavailable, falling back to local career engine:",
                    geminiError.message || geminiError
                );
            }
        }

        const fallback = generateLocalFallbackReply(message, ctx);
        res.json({
            ...fallback,
            mode: "local",
            model: "local-career-engine"
        });
    } catch (error) {
        console.error("Assistant error:", error);
        res.status(500).json({ error: "Failed to generate assistant response." });
    }
});

module.exports = router;
