const express = require("express");
const multer = require("multer");
const { PDFParse } = require("pdf-parse");
const path = require("path");
const fs = require("fs");

const db = require("../database");
const authenticateToken = require("../middleware/authMiddleware");

const router = express.Router();


// ==========================================
// UPLOAD DIRECTORY
// ==========================================

const uploadDirectory = path.join(
    __dirname,
    "../uploads/resumes"
);

if (!fs.existsSync(uploadDirectory)) {
    fs.mkdirSync(uploadDirectory, {
        recursive: true
    });
}


// ==========================================
// MULTER CONFIGURATION
// ==========================================

const storage = multer.diskStorage({

    destination: (req, file, cb) => {
        cb(null, uploadDirectory);
    },

    filename: (req, file, cb) => {

        const extension =
            path.extname(file.originalname).toLowerCase();

        const fileName =
            `${req.user.userId}_${Date.now()}${extension}`;

        cb(null, fileName);
    }

});


const upload = multer({

    storage,

    limits: {
        fileSize: 5 * 1024 * 1024
    },

    fileFilter: (req, file, cb) => {

        const extension =
            path.extname(file.originalname).toLowerCase();

        if (extension !== ".pdf") {

            return cb(
                new Error("Only PDF files are allowed.")
            );
        }

        cb(null, true);
    }

});


// ==========================================
// UPLOAD RESUME
// ==========================================

router.post(
    "/upload",
    authenticateToken,
    upload.single("resume"),
    (req, res) => {

        if (!req.file) {

            return res.status(400).json({
                error: "Resume PDF is required."
            });

        }

        const userId =
            req.user.userId;

        const fileName =
            req.file.filename;

        const filePath =
            `/uploads/resumes/${fileName}`;


        // Check for existing resume
        db.get(
            `
            SELECT *
            FROM resumes
            WHERE user_id = ?
            `,
            [userId],
            (error, oldResume) => {

                if (error) {

                    return res.status(500).json({
                        error: error.message
                    });

                }


                // Delete old physical file
                if (oldResume) {

                    const oldFilePath =
                        path.join(
                            uploadDirectory,
                            oldResume.file_name
                        );

                    if (fs.existsSync(oldFilePath)) {
                        fs.unlinkSync(oldFilePath);
                    }
                }


                // Delete old database record
                db.run(
                    `
                    DELETE FROM resumes
                    WHERE user_id = ?
                    `,
                    [userId],
                    (error) => {

                        if (error) {

                            return res.status(500).json({
                                error: error.message
                            });

                        }


                        // Insert new resume
                        db.run(
                            `
                            INSERT INTO resumes
                            (
                                user_id,
                                file_name,
                                file_path
                            )
                            VALUES (?, ?, ?)
                            `,
                            [
                                userId,
                                fileName,
                                filePath
                            ],
                            function (error) {

                                if (error) {

                                    return res.status(500).json({
                                        error: error.message
                                    });

                                }


                                res.status(201).json({

                                    message:
                                        "Resume uploaded successfully.",

                                    resume: {

                                        id:
                                            this.lastID,

                                        file_name:
                                            fileName,

                                        file_path:
                                            filePath

                                    }

                                });

                            }
                        );

                    }
                );

            }
        );

    }
);


// ==========================================
// GET CURRENT USER RESUME
// ==========================================

router.get(
    "/",
    authenticateToken,
    (req, res) => {

        const userId =
            req.user.userId;

        db.get(
            `
            SELECT
                id,
                file_name,
                file_path,
                uploaded_at
            FROM resumes
            WHERE user_id = ?
            `,
            [userId],
            (error, resume) => {

                if (error) {

                    return res.status(500).json({
                        error: error.message
                    });

                }


                if (!resume) {

                    return res.status(404).json({
                        error: "No resume uploaded yet."
                    });

                }


                res.json({
                    resume
                });

            }
        );

    }
);


// ==========================================
// DELETE RESUME
// ==========================================

router.delete(
    "/",
    authenticateToken,
    (req, res) => {

        const userId =
            req.user.userId;


        db.get(
            `
            SELECT file_name
            FROM resumes
            WHERE user_id = ?
            `,
            [userId],
            (error, resume) => {

                if (error) {

                    return res.status(500).json({
                        error: error.message
                    });

                }


                if (!resume) {

                    return res.status(404).json({
                        error: "Resume not found."
                    });

                }


                const filePath =
                    path.join(
                        uploadDirectory,
                        resume.file_name
                    );


                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                }


                db.run(
                    `
                    DELETE FROM resumes
                    WHERE user_id = ?
                    `,
                    [userId],
                    function (error) {

                        if (error) {

                            return res.status(500).json({
                                error: error.message
                            });

                        }


                        res.json({
                            message:
                                "Resume deleted successfully."
                        });

                    }
                );

            }
        );

    }
);
// ==========================================
// ANALYZE RESUME
// ==========================================

// ==========================================
// ANALYZE RESUME
// ==========================================

router.post(
    "/analyze",
    authenticateToken,
    async (req, res) => {

        const userId = req.user.userId;

        try {

            // ==========================================
            // GET USER RESUME
            // ==========================================

            db.get(
                `
                SELECT *
                FROM resumes
                WHERE user_id = ?
                `,
                [userId],
                async (error, resume) => {

                    if (error) {

                        return res.status(500).json({
                            error: error.message
                        });

                    }


                    if (!resume) {

                        return res.status(404).json({
                            error: "Please upload a resume first."
                        });

                    }


                    // ==========================================
                    // RESUME FILE
                    // ==========================================

                    const fullPath =
                        path.join(
                            uploadDirectory,
                            resume.file_name
                        );


                    if (!fs.existsSync(fullPath)) {

                        return res.status(404).json({
                            error: "Resume file not found."
                        });

                    }


                    // ==========================================
                    // READ PDF
                    // ==========================================

                    const pdfBuffer =
                        fs.readFileSync(fullPath);


                    // ==========================================
                    // EXTRACT TEXT
                    // ==========================================

                    const parser =
                        new PDFParse({
                            data: pdfBuffer
                        });


                    const pdfData =
                        await parser.getText();


                    await parser.destroy();


                    const resumeText =
                        pdfData.text.trim();


                    if (!resumeText) {

                        return res.status(400).json({
                            error:
                                "Could not extract text from this PDF."
                        });

                    }


                    const text =
                        resumeText.toLowerCase();


                    // ==========================================
                    // GET SKILLS FROM DATABASE
                    // ==========================================

                    db.all(
                        `
                        SELECT id, skill_name
                        FROM skills
                        ORDER BY skill_name
                        `,
                        [],
                        (skillError, skillRows) => {

                            if (skillError) {

                                return res.status(500).json({
                                    error:
                                        skillError.message
                                });

                            }


                            // ==========================================
                            // DETECT SKILLS
                            // ==========================================

                            const detectedSkillRows =
                                skillRows.filter(skill => {

                                    const skillName =
                                        skill.skill_name
                                            .toLowerCase()
                                            .trim();

                                    if (!skillName) {
                                        return false;
                                    }


                                    return text.includes(
                                        skillName
                                    );

                                });


                            const detectedSkills =
                                detectedSkillRows.map(
                                    skill =>
                                        skill.skill_name
                                );


                            // ==========================================
                            // CALCULATE SCORE
                            // ==========================================

                            let score = 0;


                            // Resume content
                            if (
                                resumeText.length >= 500
                            ) {

                                score += 20;

                            }


                            if (
                                resumeText.length >= 1000
                            ) {

                                score += 10;

                            }


                            // Skills
                            score += Math.min(
                                detectedSkills.length * 3,
                                30
                            );


                            // ==========================================
                            // DETECT SECTIONS
                            // ==========================================

                            const sections = [

                                "education",

                                "experience",

                                "project",

                                "skill",

                                "certification"

                            ];


                            const sectionsFound =
                                sections.filter(
                                    section =>
                                        text.includes(
                                            section
                                        )
                                );


                            score += Math.min(
                                sectionsFound.length * 5,
                                25
                            );


                            // Contact information
                            if (
                                text.includes("@")
                            ) {

                                score += 5;

                            }


                            // Maximum score
                            score =
                                Math.min(
                                    score,
                                    100
                                );


                            // ==========================================
                            // STRENGTHS
                            // ==========================================

                            const strengths = [];


                            if (
                                detectedSkills.length > 0
                            ) {

                                strengths.push(
                                    `Technical skills detected: ${detectedSkills.join(", ")}`
                                );

                            }


                            if (
                                text.includes("project")
                            ) {

                                strengths.push(
                                    "Projects section detected."
                                );

                            }


                            if (
                                text.includes("education")
                            ) {

                                strengths.push(
                                    "Education section detected."
                                );

                            }


                            if (
                                text.includes("experience")
                            ) {

                                strengths.push(
                                    "Experience section detected."
                                );

                            }


                            // ==========================================
                            // WEAKNESSES
                            // ==========================================

                            const weaknesses = [];


                            if (
                                !text.includes("experience")
                            ) {

                                weaknesses.push(
                                    "Experience section is missing or unclear."
                                );

                            }


                            if (
                                !text.includes("project")
                            ) {

                                weaknesses.push(
                                    "Projects section is missing or unclear."
                                );

                            }


                            if (
                                detectedSkills.length < 3
                            ) {

                                weaknesses.push(
                                    "Resume contains relatively few identifiable technical skills."
                                );

                            }


                            if (
                                resumeText.length < 500
                            ) {

                                weaknesses.push(
                                    "Resume content appears too short."
                                );

                            }


                            // ==========================================
                            // SUGGESTIONS
                            // ==========================================

                            const suggestions = [

                                "Add measurable achievements to projects.",

                                "Use clear technical keywords relevant to your target roles.",

                                "Keep project descriptions focused on your contribution and results."

                            ];


                            // ==========================================
                            // SAVE ANALYSIS
                            // ==========================================

                            const strengthsJSON =
                                JSON.stringify(
                                    strengths
                                );


                            const weaknessesJSON =
                                JSON.stringify(
                                    weaknesses
                                );


                            const missingSkillsJSON =
                                JSON.stringify([]);


                            const suggestionsJSON =
                                JSON.stringify(
                                    suggestions
                                );


                            // Delete previous analysis
                            db.run(
                                `
                                DELETE FROM resume_analysis
                                WHERE resume_id = ?
                                `,
                                [resume.id],
                                (deleteError) => {

                                    if (deleteError) {

                                        return res.status(500).json({
                                            error:
                                                deleteError.message
                                        });

                                    }


                                    // ==========================================
                                    // INSERT NEW ANALYSIS
                                    // ==========================================

                                    db.run(
                                        `
                                        INSERT INTO resume_analysis
                                        (
                                            resume_id,
                                            score,
                                            strengths,
                                            weaknesses,
                                            missing_skills,
                                            suggestions
                                        )
                                        VALUES (?, ?, ?, ?, ?, ?)
                                        `,
                                        [
                                            resume.id,
                                            score,
                                            strengthsJSON,
                                            weaknessesJSON,
                                            missingSkillsJSON,
                                            suggestionsJSON
                                        ],
                                        function (insertError) {

                                            if (insertError) {

                                                return res.status(500).json({
                                                    error:
                                                        insertError.message
                                                });

                                            }


                                            // ==========================================
                                            // RESPONSE
                                            // ==========================================

                                            res.json({

                                                message:
                                                    "Resume analyzed successfully.",

                                                analysis: {

                                                    score,

                                                    detected_skills:
                                                        detectedSkills,

                                                    sections_found:
                                                        sectionsFound,

                                                    strengths,

                                                    weaknesses,

                                                    suggestions,

                                                    extracted_text_length:
                                                        resumeText.length

                                                }

                                            });

                                        }
                                    );

                                }
                            );

                        }
                    );

                }
            );

        } catch (error) {

            console.error(
                "Resume analysis error:",
                error
            );


            return res.status(500).json({

                error:
                    "Failed to analyze resume."

            });

        }

    }
);

module.exports = router;