const express = require("express");

const db = require("../database");
const authenticateToken = require("../middleware/authMiddleware");

const router = express.Router();


// ===============================
// GET PROFILE
// ===============================

router.get("/", authenticateToken, (req, res) => {

    const userId = req.user.userId;

    const query = `
        SELECT
            users.id,
            users.username,
            users.email,
            profiles.full_name,
            profiles.phone,
            profiles.location,
            profiles.education,
            profiles.career_goal,
            profiles.bio
        FROM users
        LEFT JOIN profiles
        ON users.id = profiles.user_id
        WHERE users.id = ?
    `;

    db.get(query, [userId], (error, user) => {

        if (error) {
            return res.status(500).json({
                error: error.message
            });
        }

        if (!user) {
            return res.status(404).json({
                error: "User not found"
            });
        }

        res.json(user);
    });
});


// ===============================
// CREATE / UPDATE PROFILE
// ===============================

router.put("/", authenticateToken, (req, res) => {

    const userId = req.user.userId;

    const {
        full_name,
        phone,
        location,
        education,
        career_goal,
        bio
    } = req.body;

    const query = `
        INSERT INTO profiles
        (
            user_id,
            full_name,
            phone,
            location,
            education,
            career_goal,
            bio
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id)
        DO UPDATE SET
            full_name = excluded.full_name,
            phone = excluded.phone,
            location = excluded.location,
            education = excluded.education,
            career_goal = excluded.career_goal,
            bio = excluded.bio
    `;

    db.run(
        query,
        [
            userId,
            full_name,
            phone,
            location,
            education,
            career_goal,
            bio
        ],
        function (error) {

            if (error) {
                return res.status(500).json({
                    error: error.message
                });
            }

            res.json({
                message: "Profile updated successfully"
            });
        }
    );
});


module.exports = router;