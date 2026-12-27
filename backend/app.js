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


const app = express();

const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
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

// Test route
app.get("/", (req, res) => {
    res.json({
        message: "CareerPilot AI Backend is running 🚀"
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