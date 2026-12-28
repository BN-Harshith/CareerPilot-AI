const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const bcrypt = require("bcrypt");
const db = require("./database");

const dbGet = (sql, params = []) =>
    new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
    });

const dbRun = (sql, params = []) =>
    new Promise((resolve, reject) => {
        db.run(sql, params, function (err) {
            if (err) reject(err);
            else resolve(this);
        });
    });

const SEED_SKILLS = [
    "JavaScript",
    "TypeScript",
    "Node.js",
    "Express",
    "React",
    "Python",
    "FastAPI",
    "SQL",
    "SQLite",
    "PostgreSQL",
    "HTML",
    "CSS",
    "Tailwind CSS",
    "Git",
    "Docker",
    "AWS",
    "REST APIs",
    "System Design",
    "Machine Learning",
    "Data Structures",
    "CI/CD",
    "Linux"
];

const SEED_JOBS = [
    {
        company: "Nebula Cloud Systems",
        job_title: "Backend Software Engineer",
        location: "Bangalore (Hybrid)",
        job_type: "Full-time",
        salary: "10–14 LPA",
        description:
            "Build scalable REST APIs, design relational database schemas, and optimize distributed backend services powering real-time developer analytics.",
        skills: [
            { name: "Node.js", level: 4 },
            { name: "Express", level: 4 },
            { name: "SQL", level: 4 },
            { name: "REST APIs", level: 4 },
            { name: "Docker", level: 3 }
        ]
    },
    {
        company: "Aether AI Labs",
        job_title: "Junior Python & AI Engineer",
        location: "Remote",
        job_type: "Full-time",
        salary: "8–12 LPA",
        description:
            "Develop LLM-assisted microservices, build document parsing pipelines, and integrate evaluation workflows into production APIs.",
        skills: [
            { name: "Python", level: 4 },
            { name: "FastAPI", level: 3 },
            { name: "Machine Learning", level: 3 },
            { name: "REST APIs", level: 3 },
            { name: "Git", level: 3 }
        ]
    },
    {
        company: "Cobalt Digital",
        job_title: "Full-Stack Web Developer",
        location: "Hyderabad",
        job_type: "Full-time",
        salary: "9–13 LPA",
        description:
            "Own end-to-end feature delivery across modern React interfaces and Node.js backend APIs backed by PostgreSQL.",
        skills: [
            { name: "JavaScript", level: 4 },
            { name: "React", level: 4 },
            { name: "Node.js", level: 3 },
            { name: "PostgreSQL", level: 3 },
            { name: "HTML", level: 4 },
            { name: "CSS", level: 4 }
        ]
    },
    {
        company: "Vanguard FinTech",
        job_title: "Frontend UI Engineer",
        location: "Pune (Hybrid)",
        job_type: "Full-time",
        salary: "7–11 LPA",
        description:
            "Craft responsive, accessible, high-motion financial dashboards using TypeScript, React, and modern CSS design systems.",
        skills: [
            { name: "TypeScript", level: 4 },
            { name: "React", level: 4 },
            { name: "JavaScript", level: 4 },
            { name: "CSS", level: 4 },
            { name: "Tailwind CSS", level: 3 }
        ]
    },
    {
        company: "Stratos Infrastructure",
        job_title: "Cloud & DevOps Intern",
        location: "Remote",
        job_type: "Internship",
        salary: "30k / month",
        description:
            "Automate CI/CD pipelines, containerize microservices with Docker, and monitor Linux workloads on AWS.",
        skills: [
            { name: "Docker", level: 3 },
            { name: "AWS", level: 2 },
            { name: "Linux", level: 3 },
            { name: "CI/CD", level: 3 },
            { name: "Git", level: 3 }
        ]
    },
    {
        company: "Pulse Metrics",
        job_title: "Data & SQL Analyst",
        location: "Mumbai",
        job_type: "Full-time",
        salary: "6–9 LPA",
        description:
            "Analyze product funnels, write optimized SQL queries, and automate reporting scripts in Python.",
        skills: [
            { name: "SQL", level: 4 },
            { name: "Python", level: 3 },
            { name: "SQLite", level: 3 },
            { name: "Data Structures", level: 3 }
        ]
    }
];

async function seedDatabase() {
    // 1. Seed skills
    const skillIdMap = new Map();
    for (const skillName of SEED_SKILLS) {
        await dbRun(`INSERT OR IGNORE INTO skills (skill_name) VALUES (?)`, [skillName]);
        const row = await dbGet(`SELECT id, skill_name FROM skills WHERE skill_name = ?`, [skillName]);
        if (row) skillIdMap.set(skillName, row.id);
    }

    // 2. Seed jobs + job_skills
    let jobsCreated = 0;
    for (const job of SEED_JOBS) {
        let existing = await dbGet(
            `SELECT id FROM jobs WHERE company = ? AND job_title = ?`,
            [job.company, job.job_title]
        );

        let jobId;
        if (!existing) {
            const res = await dbRun(
                `INSERT INTO jobs (company, job_title, description, location, job_type, salary)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [job.company, job.job_title, job.description, job.location, job.job_type, job.salary]
            );
            jobId = res.lastID;
            jobsCreated += 1;
        } else {
            jobId = existing.id;
        }

        for (const reqSkill of job.skills) {
            let skillId = skillIdMap.get(reqSkill.name);
            if (!skillId) {
                await dbRun(`INSERT OR IGNORE INTO skills (skill_name) VALUES (?)`, [reqSkill.name]);
                const row = await dbGet(`SELECT id FROM skills WHERE skill_name = ?`, [reqSkill.name]);
                skillId = row.id;
                skillIdMap.set(reqSkill.name, skillId);
            }
            await dbRun(
                `INSERT OR IGNORE INTO job_skills (job_id, skill_id, required_level) VALUES (?, ?, ?)`,
                [jobId, skillId, reqSkill.level]
            );
        }
    }

    // 3. Seed Super Admin user (can create/manage Admins & Users)
    const superAdminEmail = process.env.SUPER_ADMIN_EMAIL || "superadmin@careerpilot.ai";
    const superAdminPassword = process.env.SUPER_ADMIN_PASSWORD || "SuperAdmin@123";
    const existingSuperAdmin = await dbGet(`SELECT id, role FROM users WHERE email = ?`, [
        superAdminEmail
    ]);

    let superAdminCreated = false;
    if (!existingSuperAdmin) {
        const hashed = await bcrypt.hash(superAdminPassword, 10);
        await dbRun(
            `INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, 'super_admin')`,
            ["superadmin", superAdminEmail, hashed]
        );
        superAdminCreated = true;
    } else if (existingSuperAdmin.role !== "super_admin") {
        await dbRun(`UPDATE users SET role = 'super_admin' WHERE id = ?`, [existingSuperAdmin.id]);
    }

    return {
        skillsSeeded: SEED_SKILLS.length,
        jobsCreated,
        superAdminEmail,
        superAdminCreated
    };
}

if (require.main === module) {
    // Allow database.js serialize queue to finish before seeding
    setTimeout(async () => {
        try {
            const summary = await seedDatabase();
            console.log("Seed completed:", summary);
            process.exit(0);
        } catch (err) {
            console.error("Seed failed:", err);
            process.exit(1);
        }
    }, 400);
}

module.exports = { seedDatabase };
