# 🚀 CareerPilot AI

An AI-powered career command center built with **Node.js, Express, SQLite, Vanilla JavaScript, Bootstrap 5**, and the **Google Gemini API (`@google/genai`)**—designed to help job seekers track skills, analyze resumes, discover skill-matched opportunities, prepare for interviews, and get personalized career guidance.

---

## ✨ Key Features

- **Career Command Dashboard** — Live profile readiness ring, KPI metrics (applications, interviews, offers, success rate, resume score), visual application pipeline, skill strength bars, top AI-matched jobs, and upcoming interviews.
- **✨ AI Career Copilot** — Context-aware floating assistant powered by **Gemini 4 (`gemini-4-hydrogen`)** via the `@google/genai` Interactions API with multi-turn memory (`previous_interaction_id`), grounded in your live SQLite profile, skills, resume analysis, and job matches—with an automatic deterministic local fallback if no API key is configured.
- **📄 Resume Intelligence** — Upload PDF resumes (`multer` + `pdf-parse`) for automated ATS scoring (0–100), section detection, technical skill extraction, strengths/weaknesses breakdown, and actionable recommendations.
- **🎯 Job Matching & Career Intelligence Engine** — Compares user skill proficiencies (`user_skills`) and PDF-extracted resume skills against job requirements (`job_skills`) to compute weighted match scores and surface skill gaps.
- **🎤 Interview Prep & Tracker** — Schedule interviews, auto-generate role- and skill-tailored practice questions, draft/save STAR & technical answers, and track session status.
- **📋 Application Pipeline & Portfolio** — Manage user profile, technical skills (1–5 proficiency), projects, and job applications across stages (`Saved`, `Applied`, `Assessment`, `Interview`, `Selected`, `Rejected`).
- **🛡️ Admin Job Management (RBAC)** — Role-based admin portal (`requireAdmin` middleware) to create, edit, and delete jobs along with required skills and target proficiency levels.

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Backend** | Node.js (CommonJS), Express 5 |
| **Database** | SQLite 3 (`sqlite3`, 12 relational tables) |
| **AI / LLM** | Google `@google/genai` SDK (`gemini-4-hydrogen` Interactions API) + Local Career Engine fallback |
| **Auth & Security** | JWT (`jsonwebtoken`), `bcrypt` password hashing, Role-Based Access Control (RBAC) |
| **File & PDF Processing** | `multer` (5 MB PDF uploads), `pdf-parse` |
| **Frontend** | HTML5, CSS3 (Midnight Sapphire dark-blue glassmorphic theme), Vanilla JavaScript, Bootstrap 5.3.3 |

---

## 📁 Project Structure

```text
CareerPilot-AI/
├── backend/
│   ├── middleware/
│   │   ├── adminMiddleware.js      # RBAC check (role === 'admin')
│   │   └── authMiddleware.js       # JWT verification
│   ├── routes/
│   │   ├── adminJobs.js            # Admin job & required-skill CRUD
│   │   ├── analytics.js            # Dashboard metrics, readiness & job recommendations
│   │   ├── applications.js         # Application pipeline tracking
│   │   ├── assistant.js            # Gemini AI Copilot + local fallback
│   │   ├── auth.js                 # Register & JWT login
│   │   ├── interviews.js           # Interview scheduling & prep question generator
│   │   ├── jobs.js                 # Job listings
│   │   ├── matching.js             # Skill & resume job matching engine
│   │   ├── profile.js              # User profile CRUD
│   │   ├── projects.js             # Portfolio projects CRUD
│   │   ├── resumes.js              # PDF upload & ATS scoring
│   │   └── skills.js               # Global & user skill proficiency CRUD
│   ├── app.js                      # Express app setup & auto-seeding
│   ├── database.js                 # SQLite connection & 12-table schema init
│   ├── seed.js                     # Idempotent skills, jobs & admin seeder
│   ├── .env.example                # Environment variable template
│   └── package.json
├── database/                       # SQLite DB created automatically on first run
├── frontend/
│   ├── css/style.css               # Midnight Sapphire dark-blue theme & animations
│   ├── js/                         # Page controllers + shared assistant.js widget
│   └── *.html                      # Landing, Auth, Dashboard, Prep, Admin & Career pages
└── .gitignore
```

---

## ⚙️ Setup & Running Locally

### 1. Prerequisites
- **Node.js** v20+ LTS and **npm**
- *(Optional)* A **Google Gemini API key** from Google AI Studio for live LLM responses in the AI Copilot

### 2. Configure Environment Variables
Copy `backend/.env.example` to `backend/.env`:

```env
PORT=5000
JWT_SECRET=change_this_to_a_long_random_secret
GEMINI_API_KEY=your_gemini_api_key_here
```

> If `GEMINI_API_KEY` is omitted, the AI Copilot automatically runs in **Smart Local** mode using your SQLite career data.

### 3. Install Dependencies & Start Backend
```bash
cd CareerPilot-AI/backend
npm install
npm run dev
```
On startup, the server initializes all 12 SQLite tables in `database/careerpilot.db` and idempotently seeds 22 core skills, 6 sample jobs with skill requirements, and a default Admin account (`admin@careerpilot.ai` / `Admin@123`).

### 4. Start Frontend
From `CareerPilot-AI/`:
```bash
npx -y serve frontend
```
Open the URL printed in your terminal (typically `http://localhost:3000`).

---

## 🛡️ Demo Admin Credentials
- **Email:** `admin@careerpilot.ai`
- **Password:** `Admin@123`

*(A **Use Admin** quick-fill button is available on `login.html` for fast testing.)*
