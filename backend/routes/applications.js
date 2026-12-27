const express = require("express");

const db = require("../database");
const authenticateToken = require("../middleware/authMiddleware");

const router = express.Router();

const validStatuses = [
    "Saved",
    "Applied",
    "Assessment",
    "Interview",
    "Selected",
    "Rejected"
];


// ===============================
// APPLY FOR / SAVE A JOB
// ===============================

router.post("/", authenticateToken, (req, res) => {

    const userId = req.user.userId;

    const {
        job_id,
        status,
        notes
    } = req.body;

    if (!job_id) {
        return res.status(400).json({
            error: "Job ID is required"
        });
    }

    const applicationStatus = status || "Applied";

    if (!validStatuses.includes(applicationStatus)) {
        return res.status(400).json({
            error: "Invalid application status",
            valid_statuses: validStatuses
        });
    }

    // Check job exists
    db.get(
        `SELECT id FROM jobs WHERE id = ?`,
        [job_id],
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

            // Check duplicate application
            db.get(
                `
                SELECT id
                FROM applications
                WHERE user_id = ?
                AND job_id = ?
                `,
                [userId, job_id],
                (error, existingApplication) => {

                    if (error) {
                        return res.status(500).json({
                            error: error.message
                        });
                    }

                    if (existingApplication) {
                        return res.status(409).json({
                            error: "You already have an application for this job"
                        });
                    }

                    // Create application
                    db.run(
                        `
                        INSERT INTO applications
                        (
                            user_id,
                            job_id,
                            status,
                            notes
                        )
                        VALUES (?, ?, ?, ?)
                        `,
                        [
                            userId,
                            job_id,
                            applicationStatus,
                            notes || null
                        ],
                        function (error) {

                            if (error) {
                                return res.status(500).json({
                                    error: error.message
                                });
                            }

                            res.status(201).json({
                                message: "Application created successfully",
                                applicationId: this.lastID
                            });
                        }
                    );
                }
            );
        }
    );
});


// ===============================
// GET ALL USER APPLICATIONS
// ===============================

router.get("/", authenticateToken, (req, res) => {

    const userId = req.user.userId;

    const query = `
        SELECT
            applications.id,
            applications.status,
            applications.applied_date,
            applications.notes,
            jobs.id AS job_id,
            jobs.company,
            jobs.job_title,
            jobs.location,
            jobs.job_type,
            jobs.salary
        FROM applications
        INNER JOIN jobs
        ON applications.job_id = jobs.id
        WHERE applications.user_id = ?
        ORDER BY applications.applied_date DESC
    `;

    db.all(
        query,
        [userId],
        (error, applications) => {

            if (error) {
                return res.status(500).json({
                    error: error.message
                });
            }

            res.json({
                count: applications.length,
                applications
            });
        }
    );
});


// ===============================
// GET SINGLE APPLICATION
// ===============================

router.get("/:id", authenticateToken, (req, res) => {

    const userId = req.user.userId;
    const applicationId = req.params.id;

    const query = `
        SELECT
            applications.id,
            applications.status,
            applications.applied_date,
            applications.notes,
            jobs.id AS job_id,
            jobs.company,
            jobs.job_title,
            jobs.description,
            jobs.location,
            jobs.job_type,
            jobs.salary
        FROM applications
        INNER JOIN jobs
        ON applications.job_id = jobs.id
        WHERE applications.id = ?
        AND applications.user_id = ?
    `;

    db.get(
        query,
        [applicationId, userId],
        (error, application) => {

            if (error) {
                return res.status(500).json({
                    error: error.message
                });
            }

            if (!application) {
                return res.status(404).json({
                    error: "Application not found"
                });
            }

            res.json(application);
        }
    );
});


// ===============================
// UPDATE APPLICATION
// ===============================

router.put("/:id", authenticateToken, (req, res) => {

    const userId = req.user.userId;
    const applicationId = req.params.id;

    const {
        status,
        notes
    } = req.body;

    if (!status) {
        return res.status(400).json({
            error: "Status is required"
        });
    }

    if (!validStatuses.includes(status)) {
        return res.status(400).json({
            error: "Invalid application status",
            valid_statuses: validStatuses
        });
    }

    db.run(
        `
        UPDATE applications
        SET
            status = ?,
            notes = ?
        WHERE id = ?
        AND user_id = ?
        `,
        [
            status,
            notes || null,
            applicationId,
            userId
        ],
        function (error) {

            if (error) {
                return res.status(500).json({
                    error: error.message
                });
            }

            if (this.changes === 0) {
                return res.status(404).json({
                    error: "Application not found"
                });
            }

            res.json({
                message: "Application updated successfully"
            });
        }
    );
});


// ===============================
// DELETE APPLICATION
// ===============================

router.delete("/:id", authenticateToken, (req, res) => {

    const userId = req.user.userId;
    const applicationId = req.params.id;

    db.run(
        `
        DELETE FROM applications
        WHERE id = ?
        AND user_id = ?
        `,
        [applicationId, userId],
        function (error) {

            if (error) {
                return res.status(500).json({
                    error: error.message
                });
            }

            if (this.changes === 0) {
                return res.status(404).json({
                    error: "Application not found"
                });
            }

            res.json({
                message: "Application deleted successfully"
            });
        }
    );
});


module.exports = router;