const express = require("express");
const bcrypt = require("bcrypt");

const db = require("../database");
const authenticateToken = require("../middleware/authMiddleware");
const { requireSuperAdmin } = require("../middleware/adminMiddleware");

const router = express.Router();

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

// Protect all routes in this router with JWT + Super Admin RBAC
router.use(authenticateToken, requireSuperAdmin);

// ==========================================
// LIST ALL ACCOUNTS (SUPER ADMIN)
// ==========================================

router.get("/users", async (req, res) => {
    try {
        const users = await dbAll(
            `SELECT id, username, email, COALESCE(role, 'user') AS role, created_at
             FROM users
             ORDER BY
                CASE COALESCE(role, 'user')
                    WHEN 'super_admin' THEN 0
                    WHEN 'admin' THEN 1
                    ELSE 2
                END,
                created_at DESC`
        );

        const summary = {
            total: users.length,
            super_admins: users.filter((u) => u.role === "super_admin").length,
            admins: users.filter((u) => u.role === "admin").length,
            users: users.filter((u) => u.role === "user").length
        };

        res.json({ summary, users });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==========================================
// CREATE ADMIN OR USER (SUPER ADMIN ONLY)
// ==========================================

router.post("/users", async (req, res) => {
    const { username, email, password, role } = req.body;

    if (!username || !email || !password) {
        return res.status(400).json({
            error: "Username, email, and password are required."
        });
    }

    if (String(password).length < 6) {
        return res.status(400).json({
            error: "Password must contain at least 6 characters."
        });
    }

    const targetRole = role === "user" ? "user" : "admin";
    if (role && !["admin", "user"].includes(role)) {
        return res.status(400).json({
            error: "Role must be 'admin' or 'user'."
        });
    }

    try {
        const existing = await dbGet(
            `SELECT id FROM users WHERE username = ? OR email = ?`,
            [username.trim(), email.trim().toLowerCase()]
        );

        if (existing) {
            return res.status(409).json({
                error: "Username or email already exists."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const result = await dbRun(
            `INSERT INTO users (username, email, password, role)
             VALUES (?, ?, ?, ?)`,
            [username.trim(), email.trim().toLowerCase(), hashedPassword, targetRole]
        );

        res.status(201).json({
            message: `${targetRole === "admin" ? "Admin" : "User"} account created successfully.`,
            user: {
                id: result.lastID,
                username: username.trim(),
                email: email.trim().toLowerCase(),
                role: targetRole
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==========================================
// UPDATE ACCOUNT ROLE (ADMIN <-> USER)
// ==========================================

router.put("/users/:id/role", async (req, res) => {
    const targetId = Number(req.params.id);
    const { role } = req.body;

    if (!["admin", "user"].includes(role)) {
        return res.status(400).json({ error: "Role must be 'admin' or 'user'." });
    }

    if (targetId === req.user.userId) {
        return res.status(400).json({ error: "You cannot change your own Super Admin role." });
    }

    try {
        const target = await dbGet(`SELECT id, role FROM users WHERE id = ?`, [targetId]);
        if (!target) {
            return res.status(404).json({ error: "Account not found." });
        }

        if (target.role === "super_admin") {
            return res.status(403).json({ error: "Cannot modify another Super Admin account." });
        }

        await dbRun(`UPDATE users SET role = ? WHERE id = ?`, [role, targetId]);
        res.json({ message: `Account role updated to ${role}.` });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==========================================
// DELETE ACCOUNT (SUPER ADMIN ONLY)
// ==========================================

router.delete("/users/:id", async (req, res) => {
    const targetId = Number(req.params.id);

    if (targetId === req.user.userId) {
        return res.status(400).json({ error: "You cannot delete your own Super Admin account." });
    }

    try {
        const target = await dbGet(`SELECT id, role FROM users WHERE id = ?`, [targetId]);
        if (!target) {
            return res.status(404).json({ error: "Account not found." });
        }

        if (target.role === "super_admin") {
            return res.status(403).json({ error: "Cannot delete another Super Admin account." });
        }

        // Clean up dependent records safely
        await dbRun(
            `DELETE FROM interview_questions WHERE interview_id IN (SELECT id FROM interviews WHERE user_id = ?)`,
            [targetId]
        );
        await dbRun(`DELETE FROM interviews WHERE user_id = ?`, [targetId]);
        await dbRun(
            `DELETE FROM resume_analysis WHERE resume_id IN (SELECT id FROM resumes WHERE user_id = ?)`,
            [targetId]
        );
        await dbRun(`DELETE FROM resumes WHERE user_id = ?`, [targetId]);
        await dbRun(`DELETE FROM applications WHERE user_id = ?`, [targetId]);
        await dbRun(`DELETE FROM projects WHERE user_id = ?`, [targetId]);
        await dbRun(`DELETE FROM user_skills WHERE user_id = ?`, [targetId]);
        await dbRun(`DELETE FROM profiles WHERE user_id = ?`, [targetId]);
        await dbRun(`DELETE FROM users WHERE id = ?`, [targetId]);

        res.json({ message: "Account deleted successfully." });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
