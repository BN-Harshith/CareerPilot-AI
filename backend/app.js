const express = require("express");
const cors = require("cors");
require("dotenv").config();
const db = require("./database");
const { seedDatabase } = require("./seed");
const authRoutes = require("./routes/auth");
const profileRoutes = require("./routes/profile");
const skillsRoutes = require("./routes/skills");
const projectsRoutes = require("./routes/projects");
const jobsRoutes = require("./routes/jobs");
const matchingRoutes = require("./routes/matching");
const applicationsRoutes = require("./routes/applications");
const analyticsRoutes = require("./routes/analytics");
const resumesRoutes = require("./routes/resumes");
const adminJobsRoutes = require("./routes/adminJobs");
const interviewsRoutes = require("./routes/interviews");
const assistantRoutes = require("./routes/assistant");
const superAdminRoutes = require("./routes/superAdmin");


const app = express();

const PORT = process.env.PORT || 5000;

// Middleware
const allowedOrigins = (process.env.CORS_ORIGIN || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

app.use(
    cors({
        origin: allowedOrigins.length > 0 ? allowedOrigins : true,
        credentials: true
    })
);
app.use(express.json());

// Authentication routes
app.use("/api/auth", authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/skills", skillsRoutes);
app.use("/api/projects", projectsRoutes);
app.use("/api/jobs", jobsRoutes);
app.use("/api/matching", matchingRoutes);
app.use("/api/applications", applicationsRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/resumes", resumesRoutes);
app.use("/api/admin/jobs", adminJobsRoutes);
app.use("/api/interviews", interviewsRoutes);
app.use("/api/assistant", assistantRoutes);
app.use("/api/super-admin", superAdminRoutes);

// Test & health check routes
app.get("/", (req, res) => {
    res.json({
        message: "CareerPilot AI Backend is running 🚀"
    });
});

app.get("/api/health", (req, res) => {
    res.json({
        status: "ok",
        timestamp: new Date().toISOString()
    });
});

// Start server after ensuring seed data exists
db.serialize(() => {
    seedDatabase()
        .then((summary) => {
            console.log("Database seed ready:", summary);
        })
        .catch((err) => {
            console.error("Database auto-seed error:", err.message);
        });
});

app.listen(PORT, () => {
    console.log(`CareerPilot AI server running on port ${PORT}`);
});