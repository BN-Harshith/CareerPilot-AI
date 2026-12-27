const express = require("express");

const db = require("../database");
const authenticateToken = require("../middleware/authMiddleware");

const router = express.Router();


// ===============================
// CREATE JOB
// ===============================

router.post("/", authenticateToken, (req, res) => {

    const {
        company,
        job_title,
        description,
        location,
        job_type,
        salary
    } = req.body;

    if (!company || !job_title) {
        return res.status(400).json({
            error: "Company and job title are required"
        });
    }

    const query = `
        INSERT INTO jobs
        (
            company,
            job_title,
            description,
            location,
            job_type,
            salary
        )
        VALUES (?, ?, ?, ?, ?, ?)
    `;

    db.run(
        query,
        [
            company,
            job_title,
            description || null,
            location || null,
            job_type || null,
            salary || null
        ],
        function (error) {

            if (error) {
                return res.status(500).json({
                    error: error.message
                });
            }

            res.status(201).json({
                message: "Job created successfully",
                jobId: this.lastID
            });
        }
    );
});


// ===============================
// GET ALL JOBS
// ===============================

router.get("/", authenticateToken, (req, res) => {

    db.all(
        `
        SELECT *
        FROM jobs
        ORDER BY created_at DESC
        `,
        [],
        (error, jobs) => {

            if (error) {
                return res.status(500).json({
                    error: error.message
                });
            }

            res.json({
                count: jobs.length,
                jobs
            });
        }
    );
});


// ===============================
// GET SINGLE JOB
// ===============================

router.get("/:id", authenticateToken, (req, res) => {

    const jobId = req.params.id;

    db.get(
        `
        SELECT *
        FROM jobs
        WHERE id = ?
        `,
        [jobId],
        (error, job) => {

            if (error) {
                return res.status(500).json({
                    error: error.message
                });
            }

            if (!job) {
                return res.status(404).json({
                    error: "Job not found"
                });
            }

            db.all(
                `
                SELECT
                    skills.id,
                    skills.skill_name,
                    job_skills.required_level
                FROM job_skills
                INNER JOIN skills
                ON job_skills.skill_id = skills.id
                WHERE job_skills.job_id = ?
                `,
                [jobId],
                (error, skills) => {

                    if (error) {
                        return res.status(500).json({
                            error: error.message
                        });
                    }

                    res.json({
                        job,
                        required_skills: skills
                    });
                }
            );
        }
    );
});


// ===============================
// ADD REQUIRED SKILL TO JOB
// ===============================

router.post("/:id/skills", authenticateToken, (req, res) => {

    const jobId = req.params.id;

    const {
        skill_id,
        required_level
    } = req.body;

    if (!skill_id) {
        return res.status(400).json({
            error: "Skill ID is required"
        });
    }

    const level = required_level || 1;

    if (level < 1 || level > 5) {
        return res.status(400).json({
            error: "Required level must be between 1 and 5"
        });
    }

    db.get(
        `SELECT id FROM jobs WHERE id = ?`,
        [jobId],
        (error, job) => {

            if (error) {
                return res.status(500).json({
                    error: error.message
                });
            }

            if (!job) {
                return res.status(404).json({
                    error: "Job not found"
                });
            }

            db.run(
                `
                INSERT INTO job_skills
                (job_id, skill_id, required_level)
                VALUES (?, ?, ?)
                `,
                [jobId, skill_id, level],
                function (error) {

                    if (error) {

                        if (error.message.includes("UNIQUE")) {
                            return res.status(409).json({
                                error: "Skill already added to this job"
                            });
                        }

                        return res.status(500).json({
                            error: error.message
                        });
                    }

                    res.status(201).json({
                        message: "Required skill added successfully",
                        jobSkillId: this.lastID
                    });
                }
            );
        }
    );
});


// ===============================
// DELETE JOB
// ===============================

router.delete("/:id", authenticateToken, (req, res) => {

    const jobId = req.params.id;

    db.run(
        `
        DELETE FROM job_skills
        WHERE job_id = ?
        `,
        [jobId],
        function (error) {

            if (error) {
                return res.status(500).json({
                    error: error.message
                });
            }

            db.run(
                `
                DELETE FROM jobs
                WHERE id = ?
                `,
                [jobId],
                function (error) {

                    if (error) {
                        return res.status(500).json({
                            error: error.message
                        });
                    }

                    if (this.changes === 0) {
                        return res.status(404).json({
                            error: "Job not found"
                        });
                    }

                    res.json({
                        message: "Job deleted successfully"
                    });
                }
            );
        }
    );
});


module.exports = router;