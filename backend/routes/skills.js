const express = require("express");

const db = require("../database");
const authenticateToken = require("../middleware/authMiddleware");

const router = express.Router();


// ===============================
// ADD A SKILL TO GLOBAL SKILLS
// ===============================

router.post("/", authenticateToken, (req, res) => {

    const { skill_name } = req.body;

    if (!skill_name) {
        return res.status(400).json({
            error: "Skill name is required"
        });
    }

    db.run(
        `INSERT OR IGNORE INTO skills (skill_name) VALUES (?)`,
        [skill_name.trim()],
        function (error) {

            if (error) {
                return res.status(500).json({
                    error: error.message
                });
            }

            db.get(
                `SELECT id, skill_name FROM skills WHERE skill_name = ?`,
                [skill_name.trim()],
                (error, skill) => {

                    if (error) {
                        return res.status(500).json({
                            error: error.message
                        });
                    }

                    res.status(201).json({
                        message: "Skill created successfully",
                        skill
                    });
                }
            );
        }
    );
});


// ===============================
// ADD SKILL TO USER
// ===============================

router.post("/my-skills", authenticateToken, (req, res) => {

    const userId = req.user.userId;

    const {
        skill_id,
        proficiency
    } = req.body;

    if (!skill_id) {
        return res.status(400).json({
            error: "Skill ID is required"
        });
    }

    const level = proficiency || 1;

    if (level < 1 || level > 5) {
        return res.status(400).json({
            error: "Proficiency must be between 1 and 5"
        });
    }

    db.run(
        `
        INSERT INTO user_skills
        (user_id, skill_id, proficiency)
        VALUES (?, ?, ?)
        `,
        [userId, skill_id, level],
        function (error) {

            if (error) {

                if (error.message.includes("UNIQUE")) {
                    return res.status(409).json({
                        error: "Skill already added to your profile"
                    });
                }

                return res.status(500).json({
                    error: error.message
                });
            }

            res.status(201).json({
                message: "Skill added to your profile",
                userSkillId: this.lastID
            });
        }
    );
});


// ===============================
// GET USER SKILLS
// ===============================

router.get("/my-skills", authenticateToken, (req, res) => {

    const userId = req.user.userId;

    const query = `
        SELECT
            skills.id,
            skills.skill_name,
            user_skills.proficiency
        FROM user_skills
        INNER JOIN skills
        ON user_skills.skill_id = skills.id
        WHERE user_skills.user_id = ?
        ORDER BY skills.skill_name
    `;

    db.all(query, [userId], (error, skills) => {

        if (error) {
            return res.status(500).json({
                error: error.message
            });
        }

        res.json({
            count: skills.length,
            skills
        });
    });
});


// ===============================
// UPDATE PROFICIENCY
// ===============================

router.put("/my-skills/:skillId", authenticateToken, (req, res) => {

    const userId = req.user.userId;
    const skillId = req.params.skillId;

    const { proficiency } = req.body;

    if (!proficiency || proficiency < 1 || proficiency > 5) {
        return res.status(400).json({
            error: "Proficiency must be between 1 and 5"
        });
    }

    db.run(
        `
        UPDATE user_skills
        SET proficiency = ?
        WHERE user_id = ?
        AND skill_id = ?
        `,
        [proficiency, userId, skillId],
        function (error) {

            if (error) {
                return res.status(500).json({
                    error: error.message
                });
            }

            if (this.changes === 0) {
                return res.status(404).json({
                    error: "Skill not found in your profile"
                });
            }

            res.json({
                message: "Skill proficiency updated successfully"
            });
        }
    );
});


// ===============================
// DELETE USER SKILL
// ===============================

router.delete("/my-skills/:skillId", authenticateToken, (req, res) => {

    const userId = req.user.userId;
    const skillId = req.params.skillId;

    db.run(
        `
        DELETE FROM user_skills
        WHERE user_id = ?
        AND skill_id = ?
        `,
        [userId, skillId],
        function (error) {

            if (error) {
                return res.status(500).json({
                    error: error.message
                });
            }

            if (this.changes === 0) {
                return res.status(404).json({
                    error: "Skill not found"
                });
            }

            res.json({
                message: "Skill removed successfully"
            });
        }
    );
});


module.exports = router;