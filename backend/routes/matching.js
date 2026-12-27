const express = require("express");
const { PDFParse } = require("pdf-parse");
const fs = require("fs");
const path = require("path");

const db = require("../database");
const authenticateToken = require("../middleware/authMiddleware");

const router = express.Router();


// ======================================
// JOB MATCHING ENGINE
// ======================================

router.get("/:jobId", authenticateToken, (req, res) => {

    const userId = req.user.userId;
    const jobId = req.params.jobId;

    // Get job information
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


            // Get required job skills
            const jobSkillsQuery = `
                SELECT
                    skills.id,
                    skills.skill_name,
                    job_skills.required_level
                FROM job_skills
                INNER JOIN skills
                ON job_skills.skill_id = skills.id
                WHERE job_skills.job_id = ?
            `;


            db.all(
                jobSkillsQuery,
                [jobId],
                (error, jobSkills) => {

                    if (error) {
                        return res.status(500).json({
                            error: error.message
                        });
                    }


                    // Get user's skills
                    const userSkillsQuery = `
                        SELECT
                            skills.id,
                            skills.skill_name,
                            user_skills.proficiency
                        FROM user_skills
                        INNER JOIN skills
                        ON user_skills.skill_id = skills.id
                        WHERE user_skills.user_id = ?
                    `;


                    db.all(
                        userSkillsQuery,
                        [userId],
                        (error, userSkills) => {

                            if (error) {
                                return res.status(500).json({
                                    error: error.message
                                });
                            }


                            // Convert user skills into a Map
                            const userSkillMap = new Map();

                            userSkills.forEach(skill => {
                                userSkillMap.set(
                                    skill.id,
                                    skill
                                );
                            });


                            let totalScore = 0;

                            let matchedSkills = [];

                            let missingSkills = [];

                            let partialSkills = [];


                            // Calculate score
                            jobSkills.forEach(jobSkill => {

                                const userSkill =
                                    userSkillMap.get(jobSkill.id);


                                if (!userSkill) {

                                    missingSkills.push({
                                        skill: jobSkill.skill_name,
                                        required_level:
                                            jobSkill.required_level
                                    });

                                    return;
                                }


                                const required =
                                    jobSkill.required_level;

                                const userLevel =
                                    userSkill.proficiency;


                                // Full match
                                if (userLevel >= required) {

                                    totalScore += 100;

                                    matchedSkills.push({
                                        skill: jobSkill.skill_name,
                                        user_level: userLevel,
                                        required_level: required,
                                        score: 100
                                    });

                                }

                                // Partial match
                                else {

                                    const percentage =
                                        Math.round(
                                            (userLevel / required) * 100
                                        );

                                    totalScore += percentage;

                                    partialSkills.push({
                                        skill: jobSkill.skill_name,
                                        user_level: userLevel,
                                        required_level: required,
                                        score: percentage
                                    });
                                }
                            });


                            // Calculate final percentage
                            let matchScore = 0;

                            if (jobSkills.length > 0) {

                                matchScore = Math.round(
                                    totalScore /
                                    jobSkills.length
                                );
                            }


                            res.json({

                                job: {
                                    id: job.id,
                                    company: job.company,
                                    job_title: job.job_title,
                                    location: job.location
                                },

                                match_score: matchScore,

                                total_required_skills:
                                    jobSkills.length,

                                matched_skills:
                                    matchedSkills,

                                partial_skills:
                                    partialSkills,

                                missing_skills:
                                    missingSkills
                            });
                        }
                    );
                }
            );
        }
    );
});
// ======================================
// CAREER INTELLIGENCE ENGINE
// ======================================

router.get(
    "/career-intelligence/:jobId",
    authenticateToken,
    async (req, res) => {

        const userId = req.user.userId;
        const jobId = req.params.jobId;


        try {

            // ==================================
            // GET JOB
            // ==================================

            const job = await new Promise(
                (resolve, reject) => {

                    db.get(
                        `
                        SELECT *
                        FROM jobs
                        WHERE id = ?
                        `,
                        [jobId],
                        (error, row) => {

                            if (error) {
                                reject(error);
                            } else {
                                resolve(row);
                            }

                        }
                    );

                }
            );


            if (!job) {

                return res.status(404).json({
                    error: "Job not found"
                });

            }


            // ==================================
            // GET JOB SKILLS
            // ==================================

            const jobSkills =
                await new Promise(
                    (resolve, reject) => {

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
                            (error, rows) => {

                                if (error) {
                                    reject(error);
                                } else {
                                    resolve(rows);
                                }

                            }
                        );

                    }
                );


            // ==================================
            // GET USER SKILLS
            // ==================================

            const userSkills =
                await new Promise(
                    (resolve, reject) => {

                        db.all(
                            `
                            SELECT
                                skills.id,
                                skills.skill_name,
                                user_skills.proficiency
                            FROM user_skills
                            INNER JOIN skills
                            ON user_skills.skill_id = skills.id
                            WHERE user_skills.user_id = ?
                            `,
                            [userId],
                            (error, rows) => {

                                if (error) {
                                    reject(error);
                                } else {
                                    resolve(rows);
                                }

                            }
                        );

                    }
                );


            // ==================================
            // GET USER RESUME
            // ==================================

            const resume =
                await new Promise(
                    (resolve, reject) => {

                        db.get(
                            `
                            SELECT *
                            FROM resumes
                            WHERE user_id = ?
                            `,
                            [userId],
                            (error, row) => {

                                if (error) {
                                    reject(error);
                                } else {
                                    resolve(row);
                                }

                            }
                        );

                    }
                );


            // ==================================
            // EXTRACT RESUME SKILLS
            // ==================================

            let resumeSkills = [];


            if (resume) {

                const uploadDirectory =
                    path.join(
                        __dirname,
                        "../uploads/resumes"
                    );


                const resumePath =
                    path.join(
                        uploadDirectory,
                        resume.file_name
                    );


                if (fs.existsSync(resumePath)) {

                    const pdfBuffer =
                        fs.readFileSync(
                            resumePath
                        );


                    const parser =
                        new PDFParse({
                            data: pdfBuffer
                        });


                    const pdfData =
                        await parser.getText();


                    await parser.destroy();


                    const resumeText =
                        pdfData.text.toLowerCase();


                    // Check job skills against resume
                    resumeSkills =
                        jobSkills
                            .filter(jobSkill => {

                                const skillName =
                                    jobSkill.skill_name
                                        .toLowerCase()
                                        .trim();

                                return resumeText.includes(
                                    skillName
                                );

                            })
                            .map(jobSkill =>
                                jobSkill.skill_name
                            );

                }

            }


            // ==================================
            // USER SKILL MAP
            // ==================================

            const userSkillMap =
                new Map();


            userSkills.forEach(skill => {

                userSkillMap.set(
                    skill.id,
                    skill
                );

            });


            // ==================================
            // CALCULATE INTELLIGENCE
            // ==================================

            const matchedSkills = [];
            const missingSkills = [];
            const partialSkills = [];


            let profileScore = 0;
            let resumeScore = 0;


            jobSkills.forEach(jobSkill => {

                const userSkill =
                    userSkillMap.get(
                        jobSkill.id
                    );


                const requiredLevel =
                    jobSkill.required_level;


                // ------------------------------
                // PROFILE SKILL
                // ------------------------------

                if (userSkill) {

                    const proficiency =
                        userSkill.proficiency;


                    if (
                        proficiency >=
                        requiredLevel
                    ) {

                        profileScore += 100;

                    } else {

                        profileScore +=
                            Math.round(
                                (
                                    proficiency /
                                    requiredLevel
                                ) * 100
                            );

                        partialSkills.push({

                            skill:
                                jobSkill.skill_name,

                            user_level:
                                proficiency,

                            required_level:
                                requiredLevel

                        });

                    }

                }


                // ------------------------------
                // RESUME SKILL
                // ------------------------------

                const resumeHasSkill =
                    resumeSkills.some(
                        skill =>
                            skill.toLowerCase() ===
                            jobSkill.skill_name.toLowerCase()
                    );


                if (resumeHasSkill) {

                    resumeScore += 100;

                }


                // ------------------------------
                // MISSING
                // ------------------------------

                if (
                    !userSkill &&
                    !resumeHasSkill
                ) {

                    missingSkills.push({

                        skill:
                            jobSkill.skill_name,

                        required_level:
                            requiredLevel

                    });

                }


                // ------------------------------
                // MATCHED
                // ------------------------------

                if (
                    userSkill &&
                    userSkill.proficiency >=
                        requiredLevel
                ) {

                    matchedSkills.push({

                        skill:
                            jobSkill.skill_name,

                        source:
                            "Profile",

                        user_level:
                            userSkill.proficiency,

                        required_level:
                            requiredLevel

                    });

                } else if (resumeHasSkill) {

                    matchedSkills.push({

                        skill:
                            jobSkill.skill_name,

                        source:
                            "Resume",

                        required_level:
                            requiredLevel

                    });

                }

            });


            // ==================================
            // FINAL SCORES
            // ==================================

            let profileMatch = 0;
            let resumeMatch = 0;


            if (jobSkills.length > 0) {

                profileMatch =
                    Math.round(
                        profileScore /
                        jobSkills.length
                    );


                resumeMatch =
                    Math.round(
                        resumeScore /
                        jobSkills.length
                    );

            }


            // Give more importance to actual
            // profile proficiency than resume text.

            const overallMatch =
                Math.round(
                    (
                        profileMatch * 0.6
                    ) +
                    (
                        resumeMatch * 0.4
                    )
                );


            // ==================================
            // RECOMMENDATIONS
            // ==================================

            const recommendations = [];


            if (missingSkills.length > 0) {

                recommendations.push(
                    `Focus on learning: ${missingSkills
                        .map(skill => skill.skill)
                        .join(", ")}`
                );

            }


            if (profileMatch < 60) {

                recommendations.push(
                    "Improve your proficiency in the skills required by this role."
                );

            }


            if (
                resume &&
                resumeMatch < profileMatch
            ) {

                recommendations.push(
                    "Consider adding your relevant skills and projects to your resume."
                );

            }


            if (overallMatch >= 80) {

                recommendations.push(
                    "You are a strong candidate for this role."
                );

            } else if (overallMatch >= 60) {

                recommendations.push(
                    "You have a reasonable match, but improving the missing skills could strengthen your application."
                );

            } else {

                recommendations.push(
                    "Build the missing technical skills before targeting this role."
                );

            }


            // ==================================
            // RESPONSE
            // ==================================

            res.json({

                job: {

                    id:
                        job.id,

                    company:
                        job.company,

                    job_title:
                        job.job_title,

                    location:
                        job.location

                },


                career_intelligence: {

                    overall_match:
                        overallMatch,

                    profile_match:
                        profileMatch,

                    resume_match:
                        resumeMatch,

                    total_required_skills:
                        jobSkills.length,

                    matched_skills:
                        matchedSkills,

                    partial_skills:
                        partialSkills,

                    missing_skills:
                        missingSkills,

                    resume_detected_job_skills:
                        resumeSkills,

                    recommendations

                }

            });


        } catch (error) {

            console.error(
                "Career intelligence error:",
                error
            );


            res.status(500).json({

                error:
                    "Failed to generate career intelligence."

            });

        }

    }
);

module.exports = router;