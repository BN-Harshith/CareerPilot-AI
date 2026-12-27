const express = require("express");

const db = require("../database");
const authenticateToken = require("../middleware/authMiddleware");
const requireAdmin = require("../middleware/adminMiddleware");

const router = express.Router();


// ======================================
// CREATE JOB
// ======================================

router.post(
    "/",
    authenticateToken,
    requireAdmin,
    (req, res) => {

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
                error: "Company and job title are required."
            });

        }


        db.run(
            `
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
            `,
            [
                company,
                job_title,
                description || "",
                location || "",
                job_type || "",
                salary || ""
            ],
            function (error) {

                if (error) {

                    return res.status(500).json({
                        error: error.message
                    });

                }


                res.status(201).json({

                    message:
                        "Job created successfully.",

                    job_id:
                        this.lastID

                });

            }
        );

    }
);


// ======================================
// GET ALL JOBS - ADMIN
// ======================================

router.get(
    "/",
    authenticateToken,
    requireAdmin,
    (req, res) => {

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
                    jobs
                });

            }
        );

    }
);


// ======================================
// UPDATE JOB
// ======================================

router.put(
    "/:jobId",
    authenticateToken,
    requireAdmin,
    (req, res) => {

        const jobId =
            req.params.jobId;


        const {
            company,
            job_title,
            description,
            location,
            job_type,
            salary
        } = req.body;


        db.run(
            `
            UPDATE jobs
            SET
                company = ?,
                job_title = ?,
                description = ?,
                location = ?,
                job_type = ?,
                salary = ?
            WHERE id = ?
            `,
            [
                company,
                job_title,
                description,
                location,
                job_type,
                salary,
                jobId
            ],
            function (error) {

                if (error) {

                    return res.status(500).json({
                        error: error.message
                    });

                }


                if (this.changes === 0) {

                    return res.status(404).json({
                        error: "Job not found."
                    });

                }


                res.json({
                    message:
                        "Job updated successfully."
                });

            }
        );

    }
);


// ======================================
// DELETE JOB
// ======================================

router.delete(
    "/:jobId",
    authenticateToken,
    requireAdmin,
    (req, res) => {

        const jobId =
            req.params.jobId;


        // Delete job skills first
        db.run(
            `
            DELETE FROM job_skills
            WHERE job_id = ?
            `,
            [jobId],
            (skillError) => {

                if (skillError) {

                    return res.status(500).json({
                        error: skillError.message
                    });

                }


                // Delete job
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
                                error: "Job not found."
                            });

                        }


                        res.json({
                            message:
                                "Job deleted successfully."
                        });

                    }
                );

            }
        );

    }
);


// ======================================
// ADD REQUIRED SKILL
// ======================================

router.post(
    "/:jobId/skills",
    authenticateToken,
    requireAdmin,
    (req, res) => {

        const jobId =
            req.params.jobId;


        const {
            skill_id,
            required_level
        } = req.body;


        if (!skill_id || !required_level) {

            return res.status(400).json({
                error:
                    "skill_id and required_level are required."
            });

        }


        db.run(
            `
            INSERT INTO job_skills
            (
                job_id,
                skill_id,
                required_level
            )
            VALUES (?, ?, ?)
            `,
            [
                jobId,
                skill_id,
                required_level
            ],
            function (error) {

                if (error) {

                    if (
                        error.message.includes(
                            "UNIQUE constraint failed"
                        )
                    ) {

                        return res.status(409).json({
                            error:
                                "This skill is already required for this job."
                        });

                    }


                    return res.status(500).json({
                        error: error.message
                    });

                }


                res.status(201).json({

                    message:
                        "Required skill added successfully.",

                    job_skill_id:
                        this.lastID

                });

            }
        );

    }
);


// ======================================
// GET JOB REQUIRED SKILLS
// ======================================

router.get(
    "/:jobId/skills",
    authenticateToken,
    requireAdmin,
    (req, res) => {

        const jobId =
            req.params.jobId;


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

            ORDER BY skills.skill_name
            `,
            [jobId],
            (error, skills) => {

                if (error) {

                    return res.status(500).json({
                        error: error.message
                    });

                }


                res.json({
                    skills
                });

            }
        );

    }
);


// ======================================
// DELETE REQUIRED SKILL
// ======================================

router.delete(
    "/:jobId/skills/:skillId",
    authenticateToken,
    requireAdmin,
    (req, res) => {

        const {
            jobId,
            skillId
        } = req.params;


        db.run(
            `
            DELETE FROM job_skills
            WHERE job_id = ?
            AND skill_id = ?
            `,
            [
                jobId,
                skillId
            ],
            function (error) {

                if (error) {

                    return res.status(500).json({
                        error: error.message
                    });

                }


                if (this.changes === 0) {

                    return res.status(404).json({
                        error:
                            "Required skill not found."
                    });

                }


                res.json({
                    message:
                        "Required skill removed successfully."
                });

            }
        );

    }
);


module.exports = router;