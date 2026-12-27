const express = require("express");

const db = require("../database");
const authenticateToken = require("../middleware/authMiddleware");

const router = express.Router();


// ===============================
// CREATE PROJECT
// ===============================

router.post("/", authenticateToken, (req, res) => {

    const userId = req.user.userId;

    const {
        title,
        description,
        technologies,
        github_url,
        live_url
    } = req.body;

    if (!title) {
        return res.status(400).json({
            error: "Project title is required"
        });
    }

    const query = `
        INSERT INTO projects
        (
            user_id,
            title,
            description,
            technologies,
            github_url,
            live_url
        )
        VALUES (?, ?, ?, ?, ?, ?)
    `;

    db.run(
        query,
        [
            userId,
            title,
            description || null,
            technologies || null,
            github_url || null,
            live_url || null
        ],
        function (error) {

            if (error) {
                return res.status(500).json({
                    error: error.message
                });
            }

            res.status(201).json({
                message: "Project created successfully",
                projectId: this.lastID
            });
        }
    );
});


// ===============================
// GET ALL USER PROJECTS
// ===============================

router.get("/", authenticateToken, (req, res) => {

    const userId = req.user.userId;

    db.all(
        `
        SELECT *
        FROM projects
        WHERE user_id = ?
        ORDER BY id DESC
        `,
        [userId],
        (error, projects) => {

            if (error) {
                return res.status(500).json({
                    error: error.message
                });
            }

            res.json({
                count: projects.length,
                projects
            });
        }
    );
});


// ===============================
// GET SINGLE PROJECT
// ===============================

router.get("/:id", authenticateToken, (req, res) => {

    const userId = req.user.userId;
    const projectId = req.params.id;

    db.get(
        `
        SELECT *
        FROM projects
        WHERE id = ?
        AND user_id = ?
        `,
        [projectId, userId],
        (error, project) => {

            if (error) {
                return res.status(500).json({
                    error: error.message
                });
            }

            if (!project) {
                return res.status(404).json({
                    error: "Project not found"
                });
            }

            res.json(project);
        }
    );
});


// ===============================
// UPDATE PROJECT
// ===============================

router.put("/:id", authenticateToken, (req, res) => {

    const userId = req.user.userId;
    const projectId = req.params.id;

    const {
        title,
        description,
        technologies,
        github_url,
        live_url
    } = req.body;

    if (!title) {
        return res.status(400).json({
            error: "Project title is required"
        });
    }

    db.run(
        `
        UPDATE projects
        SET
            title = ?,
            description = ?,
            technologies = ?,
            github_url = ?,
            live_url = ?
        WHERE id = ?
        AND user_id = ?
        `,
        [
            title,
            description || null,
            technologies || null,
            github_url || null,
            live_url || null,
            projectId,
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
                    error: "Project not found"
                });
            }

            res.json({
                message: "Project updated successfully"
            });
        }
    );
});


// ===============================
// DELETE PROJECT
// ===============================

router.delete("/:id", authenticateToken, (req, res) => {

    const userId = req.user.userId;
    const projectId = req.params.id;

    db.run(
        `
        DELETE FROM projects
        WHERE id = ?
        AND user_id = ?
        `,
        [projectId, userId],
        function (error) {

            if (error) {
                return res.status(500).json({
                    error: error.message
                });
            }

            if (this.changes === 0) {
                return res.status(404).json({
                    error: "Project not found"
                });
            }

            res.json({
                message: "Project deleted successfully"
            });
        }
    );
});


module.exports = router;