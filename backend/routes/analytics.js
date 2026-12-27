const express = require("express");

const db = require("../database");
const authenticateToken = require("../middleware/authMiddleware");

const router = express.Router();

const dbGet = (sql, params = []) =>
    new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
    });

const dbAll = (sql, params = []) =>
    new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
    });

// ==========================================
// CAREER ANALYTICS (ENHANCED)
// ==========================================

router.get("/", authenticateToken, async (req, res) => {
    const userId = req.user.userId;

    try {
        const [
            totalAppsRow,
            statuses,
            totalInterviewsRow,
            selectedRow,
            rejectedRow,
            profileRow,
            userSkills,
            projectsRow,
            latestResume,
            recentApplications,
            upcomingInterviews,
            jobs,
            jobSkillsRows
        ] = await Promise.all([
            dbGet(`SELECT COUNT(*) AS total FROM applications WHERE user_id = ?`, [userId]),
            dbAll(
                `SELECT status, COUNT(*) AS count FROM applications WHERE user_id = ? GROUP BY status`,
                [userId]
            ),
            dbGet(`SELECT COUNT(*) AS total FROM interviews WHERE user_id = ?`, [userId]),
            dbGet(
                `SELECT COUNT(*) AS total FROM applications WHERE user_id = ? AND status = 'Selected'`,
                [userId]
            ),
            dbGet(
                `SELECT COUNT(*) AS total FROM applications WHERE user_id = ? AND status = 'Rejected'`,
                [userId]
            ),
            dbGet(`SELECT * FROM profiles WHERE user_id = ?`, [userId]),
            dbAll(
                `SELECT skills.id, skills.skill_name, user_skills.proficiency
                 FROM user_skills
                 INNER JOIN skills ON user_skills.skill_id = skills.id
                 WHERE user_skills.user_id = ?
                 ORDER BY user_skills.proficiency DESC, skills.skill_name ASC`,
                [userId]
            ),
            dbGet(`SELECT COUNT(*) AS total FROM projects WHERE user_id = ?`, [userId]),
            dbGet(
                `SELECT r.file_name, r.uploaded_at, ra.score, ra.analyzed_at
                 FROM resumes r
                 LEFT JOIN resume_analysis ra ON ra.resume_id = r.id
                 WHERE r.user_id = ?
                 ORDER BY ra.analyzed_at DESC, r.uploaded_at DESC
                 LIMIT 1`,
                [userId]
            ),
            dbAll(
                `SELECT a.id, a.status, a.applied_date, j.company, j.job_title, j.location
                 FROM applications a
                 INNER JOIN jobs j ON a.job_id = j.id
                 WHERE a.user_id = ?
                 ORDER BY a.applied_date DESC
                 LIMIT 5`,
                [userId]
            ),
            dbAll(
                `SELECT i.id, i.scheduled_date, i.status, i.notes, j.company, j.job_title
                 FROM interviews i
                 LEFT JOIN jobs j ON i.job_id = j.id
                 WHERE i.user_id = ?
                 ORDER BY CASE WHEN i.status = 'Upcoming' THEN 0 ELSE 1 END, i.scheduled_date ASC
                 LIMIT 4`,
                [userId]
            ),
            dbAll(`SELECT id, company, job_title, location, job_type, salary FROM jobs ORDER BY created_at DESC`),
            dbAll(
                `SELECT js.job_id, js.skill_id, js.required_level, s.skill_name
                 FROM job_skills js
                 INNER JOIN skills s ON js.skill_id = s.id`
            )
        ]);

        const totalApplications = totalAppsRow.total;
        const selected = selectedRow.total;
        const successRate =
            totalApplications > 0
                ? Math.round((selected / totalApplications) * 100)
                : 0;

        // Compute profile completeness across profile fields + portfolio signals
        const profileFields = profileRow
            ? [
                  profileRow.full_name,
                  profileRow.phone,
                  profileRow.location,
                  profileRow.education,
                  profileRow.career_goal,
                  profileRow.bio
              ]
            : [];
        const filledFields = profileFields.filter((v) => v && String(v).trim().length > 0).length;
        const skillsCount = userSkills.length;
        const projectsCount = projectsRow.total;
        const hasResume = Boolean(latestResume);

        // Weighted out of 100: profile fields (40%), skills >= 3 (25%), projects >= 1 (20%), resume (15%)
        const fieldScore = Math.round((filledFields / 6) * 40);
        const skillScore = Math.min(skillsCount, 3) >= 3 ? 25 : Math.round((skillsCount / 3) * 25);
        const projectScore = projectsCount >= 1 ? 20 : 0;
        const resumePresenceScore = hasResume ? 15 : 0;
        const profileCompleteness = Math.min(
            100,
            fieldScore + skillScore + projectScore + resumePresenceScore
        );

        const avgProficiency =
            skillsCount > 0
                ? Number(
                      (
                          userSkills.reduce((sum, s) => sum + Number(s.proficiency || 0), 0) /
                          skillsCount
                      ).toFixed(1)
                  )
                : 0;

        // Score recommended jobs against user's skills
        const userSkillMap = new Map(userSkills.map((s) => [s.id, Number(s.proficiency || 1)]));
        const skillsByJob = new Map();
        jobSkillsRows.forEach((row) => {
            if (!skillsByJob.has(row.job_id)) skillsByJob.set(row.job_id, []);
            skillsByJob.get(row.job_id).push(row);
        });

        const recommendedJobs = jobs
            .map((job) => {
                const reqSkills = skillsByJob.get(job.id) || [];
                let total = 0;
                const missing = [];
                reqSkills.forEach((reqSkill) => {
                    const userLevel = userSkillMap.get(reqSkill.skill_id);
                    if (!userLevel) {
                        missing.push(reqSkill.skill_name);
                        return;
                    }
                    total +=
                        userLevel >= reqSkill.required_level
                            ? 100
                            : Math.round((userLevel / reqSkill.required_level) * 100);
                });
                const matchScore = reqSkills.length > 0 ? Math.round(total / reqSkills.length) : 0;
                return {
                    ...job,
                    match_score: matchScore,
                    required_skills_count: reqSkills.length,
                    missing_skills: missing.slice(0, 3)
                };
            })
            .sort((a, b) => b.match_score - a.match_score)
            .slice(0, 3);

        res.json({
            analytics: {
                total_applications: totalApplications,
                applications_by_status: statuses,
                total_interviews: totalInterviewsRow.total,
                selected,
                rejected: rejectedRow.total,
                success_rate: successRate,
                skills_count: skillsCount,
                projects_count: projectsCount,
                avg_proficiency: avgProficiency,
                resume_score: latestResume && latestResume.score !== null ? latestResume.score : null,
                resume_file: latestResume ? latestResume.file_name : null,
                career_goal: profileRow ? profileRow.career_goal : null,
                profile_completeness: profileCompleteness,
                top_skills: userSkills.slice(0, 6),
                recent_applications: recentApplications,
                upcoming_interviews: upcomingInterviews,
                recommended_jobs: recommendedJobs
            }
        });
    } catch (error) {
        console.error("Analytics error:", error);
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
