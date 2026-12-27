const express = require("express");

const db = require("../database");
const authenticateToken = require("../middleware/authMiddleware");

const router = express.Router();

const validStatuses = ["Upcoming", "Completed", "Cancelled"];

const dbGet = (sql, params = []) =>
    new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
    });

const dbAll = (sql, params = []) =>
    new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
    });

const dbRun = (sql, params = []) =>
    new Promise((resolve, reject) => {
        db.run(sql, params, function (err) {
            if (err) reject(err);
            else resolve(this);
        });
    });

function buildQuestionsForSkills(skills, jobTitle) {
    const roleLabel = jobTitle || "software engineering";
    const questions = [
        {
            question: `Walk me through a challenging project relevant to ${roleLabel} and how you measured its impact.`,
            category: "Behavioral",
            difficulty: "Medium"
        },
        {
            question: `How do you debug an unfamiliar production issue when logs are incomplete?`,
            category: "Problem Solving",
            difficulty: "Medium"
        }
    ];

    skills.slice(0, 4).forEach((skillName, index) => {
        const difficulty = index % 2 === 0 ? "Medium" : "Hard";
        questions.push({
            question: `In ${skillName}, what common performance pitfalls or architectural trade-offs do you watch out for?`,
            category: skillName,
            difficulty
        });
    });

    if (skills.length === 0) {
        questions.push(
            {
                question: "Explain the trade-offs between relational (SQL) and non-relational databases in a growing web app.",
                category: "System Design",
                difficulty: "Medium"
            },
            {
                question: "How do you structure REST APIs for maintainability, validation, and authentication?",
                category: "Backend",
                difficulty: "Easy"
            }
        );
    }

    return questions;
}

// ==========================================
// GET ALL USER INTERVIEWS (WITH QUESTIONS)
// ==========================================

router.get("/", authenticateToken, async (req, res) => {
    const userId = req.user.userId;

    try {
        const interviews = await dbAll(
            `SELECT i.*, j.company, j.job_title, j.location
             FROM interviews i
             LEFT JOIN jobs j ON i.job_id = j.id
             WHERE i.user_id = ?
             ORDER BY CASE WHEN i.status = 'Upcoming' THEN 0 ELSE 1 END, i.scheduled_date ASC`,
            [userId]
        );

        const questions = await dbAll(
            `SELECT iq.*
             FROM interview_questions iq
             INNER JOIN interviews i ON iq.interview_id = i.id
             WHERE i.user_id = ?
             ORDER BY iq.id ASC`,
            [userId]
        );

        const questionsByInterview = new Map();
        questions.forEach((q) => {
            if (!questionsByInterview.has(q.interview_id)) {
                questionsByInterview.set(q.interview_id, []);
            }
            questionsByInterview.get(q.interview_id).push(q);
        });

        const enriched = interviews.map((item) => ({
            ...item,
            questions: questionsByInterview.get(item.id) || []
        }));

        res.json({ count: enriched.length, interviews: enriched });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==========================================
// SCHEDULE INTERVIEW + AUTO-GENERATE PREP
// ==========================================

router.post("/", authenticateToken, async (req, res) => {
    const userId = req.user.userId;
    const { job_id, scheduled_date, status, notes, generate_questions } = req.body;

    const interviewStatus = status || "Upcoming";
    if (!validStatuses.includes(interviewStatus)) {
        return res.status(400).json({ error: "Invalid interview status" });
    }

    try {
        let job = null;
        if (job_id) {
            job = await dbGet(`SELECT id, company, job_title FROM jobs WHERE id = ?`, [job_id]);
            if (!job) {
                return res.status(404).json({ error: "Selected job not found" });
            }
        }

        const result = await dbRun(
            `INSERT INTO interviews (user_id, job_id, scheduled_date, status, notes)
             VALUES (?, ?, ?, ?, ?)`,
            [userId, job_id || null, scheduled_date || null, interviewStatus, notes || null]
        );

        const interviewId = result.lastID;

        if (generate_questions !== false) {
            let skillNames = [];
            if (job_id) {
                const jobSkills = await dbAll(
                    `SELECT s.skill_name FROM job_skills js
                     INNER JOIN skills s ON js.skill_id = s.id
                     WHERE js.job_id = ?`,
                    [job_id]
                );
                skillNames = jobSkills.map((s) => s.skill_name);
            }
            if (skillNames.length === 0) {
                const userSkills = await dbAll(
                    `SELECT s.skill_name FROM user_skills us
                     INNER JOIN skills s ON us.skill_id = s.id
                     WHERE us.user_id = ?
                     ORDER BY us.proficiency DESC`,
                    [userId]
                );
                skillNames = userSkills.map((s) => s.skill_name);
            }

            const generated = buildQuestionsForSkills(skillNames, job ? job.job_title : null);
            for (const q of generated) {
                await dbRun(
                    `INSERT INTO interview_questions (interview_id, question, category, difficulty)
                     VALUES (?, ?, ?, ?)`,
                    [interviewId, q.question, q.category, q.difficulty]
                );
            }
        }

        res.status(201).json({
            message: "Interview scheduled successfully",
            interviewId
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==========================================
// UPDATE INTERVIEW STATUS / NOTES / DATE
// ==========================================

router.put("/:id", authenticateToken, async (req, res) => {
    const userId = req.user.userId;
    const interviewId = req.params.id;
    const { scheduled_date, status, notes } = req.body;

    if (status && !validStatuses.includes(status)) {
        return res.status(400).json({ error: "Invalid interview status" });
    }

    try {
        const existing = await dbGet(
            `SELECT * FROM interviews WHERE id = ? AND user_id = ?`,
            [interviewId, userId]
        );
        if (!existing) {
            return res.status(404).json({ error: "Interview not found" });
        }

        await dbRun(
            `UPDATE interviews SET scheduled_date = ?, status = ?, notes = ? WHERE id = ? AND user_id = ?`,
            [
                scheduled_date !== undefined ? scheduled_date : existing.scheduled_date,
                status || existing.status,
                notes !== undefined ? notes : existing.notes,
                interviewId,
                userId
            ]
        );

        res.json({ message: "Interview updated successfully" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==========================================
// SAVE PRACTICE ANSWER FOR A QUESTION
// ==========================================

router.put("/questions/:questionId", authenticateToken, async (req, res) => {
    const userId = req.user.userId;
    const questionId = req.params.questionId;
    const { answer } = req.body;

    try {
        const question = await dbGet(
            `SELECT iq.id FROM interview_questions iq
             INNER JOIN interviews i ON iq.interview_id = i.id
             WHERE iq.id = ? AND i.user_id = ?`,
            [questionId, userId]
        );

        if (!question) {
            return res.status(404).json({ error: "Question not found" });
        }

        await dbRun(`UPDATE interview_questions SET answer = ? WHERE id = ?`, [
            answer || "",
            questionId
        ]);

        res.json({ message: "Practice answer saved" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==========================================
// ADD CUSTOM PREP QUESTION
// ==========================================

router.post("/:id/questions", authenticateToken, async (req, res) => {
    const userId = req.user.userId;
    const interviewId = req.params.id;
    const { question, category, difficulty } = req.body;

    if (!question || !question.trim()) {
        return res.status(400).json({ error: "Question text is required" });
    }

    try {
        const interview = await dbGet(
            `SELECT id FROM interviews WHERE id = ? AND user_id = ?`,
            [interviewId, userId]
        );
        if (!interview) {
            return res.status(404).json({ error: "Interview not found" });
        }

        const result = await dbRun(
            `INSERT INTO interview_questions (interview_id, question, category, difficulty)
             VALUES (?, ?, ?, ?)`,
            [interviewId, question.trim(), category || "Custom", difficulty || "Medium"]
        );

        res.status(201).json({
            message: "Question added",
            questionId: result.lastID
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==========================================
// DELETE INTERVIEW
// ==========================================

router.delete("/:id", authenticateToken, async (req, res) => {
    const userId = req.user.userId;
    const interviewId = req.params.id;

    try {
        const interview = await dbGet(
            `SELECT id FROM interviews WHERE id = ? AND user_id = ?`,
            [interviewId, userId]
        );
        if (!interview) {
            return res.status(404).json({ error: "Interview not found" });
        }

        await dbRun(`DELETE FROM interview_questions WHERE interview_id = ?`, [interviewId]);
        await dbRun(`DELETE FROM interviews WHERE id = ? AND user_id = ?`, [interviewId, userId]);

        res.json({ message: "Interview deleted successfully" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
