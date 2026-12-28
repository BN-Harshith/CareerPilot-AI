const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const db = require("../database");

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || "careerpilot_secret_key";


// ===============================
// REGISTER
// ===============================

router.post("/register", async (req, res) => {
    try {
        const { username, email, password } = req.body;

        // Validate input
        if (!username || !email || !password) {
            return res.status(400).json({
                error: "Username, email and password are required"
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                error: "Password must contain at least 6 characters"
            });
        }

        // Check existing user
        db.get(
            `SELECT id FROM users WHERE username = ? OR email = ?`,
            [username, email],
            async (error, user) => {

                if (error) {
                    return res.status(500).json({
                        error: error.message
                    });
                }

                if (user) {
                    return res.status(409).json({
                        error: "Username or email already exists"
                    });
                }

                // Hash password
                const hashedPassword = await bcrypt.hash(password, 10);

                // Insert user (public registration always creates a standard 'user' account)
                db.run(
                    `INSERT INTO users 
                    (username, email, password, role)
                    VALUES (?, ?, ?, 'user')`,
                    [username.trim(), email.trim(), hashedPassword],
                    function (error) {

                        if (error) {
                            return res.status(500).json({
                                error: error.message
                            });
                        }

                        res.status(201).json({
                            message: "User registered successfully",
                            userId: this.lastID
                        });
                    }
                );
            }
        );

    } catch (error) {
        res.status(500).json({
            error: "Server error"
        });
    }
});


// ===============================
// LOGIN
// ===============================

router.post("/login", (req, res) => {

    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({
            error: "Email and password are required"
        });
    }

    db.get(
        `SELECT * FROM users WHERE email = ?`,
        [email],
        async (error, user) => {

            if (error) {
                return res.status(500).json({
                    error: error.message
                });
            }

            if (!user) {
                return res.status(401).json({
                    error: "Invalid email or password"
                });
            }

            const passwordMatch = await bcrypt.compare(
                password,
                user.password
            );

            if (!passwordMatch) {
                return res.status(401).json({
                    error: "Invalid email or password"
                });
            }
            const role = user.role || "user";
            const token = jwt.sign(
                {
                    userId: user.id,
                    email: user.email,
                    role
                },
                JWT_SECRET,
                {
                    expiresIn: "1d"
                }
            );

            res.json({
                message: "Login successful",
                token: token,
                user: {
                    id: user.id,
                    username: user.username,
                    email: user.email,
                    role
                }
            });
        }
    );
});


module.exports = router;