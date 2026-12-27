const API_URL = window.CAREERPILOT_API_URL || "http://localhost:5000/api";

const token = localStorage.getItem("token");


// ======================================
// AUTH CHECK
// ======================================

if (!token) {

    window.location.href = "login.html";

}


// ======================================
// UPLOAD + ANALYZE
// ======================================

document
    .getElementById("uploadBtn")
    .addEventListener(
        "click",
        async () => {

            const file =
                document.getElementById(
                    "resumeFile"
                ).files[0];


            if (!file) {

                showMessage(
                    "Please select a PDF resume.",
                    "danger"
                );

                return;
            }


            if (
                file.type !== "application/pdf" &&
                !file.name.toLowerCase().endsWith(".pdf")
            ) {

                showMessage(
                    "Only PDF files are allowed.",
                    "danger"
                );

                return;
            }


            if (
                file.size > 5 * 1024 * 1024
            ) {

                showMessage(
                    "Resume must be smaller than 5 MB.",
                    "danger"
                );

                return;
            }


            const uploadButton =
                document.getElementById(
                    "uploadBtn"
                );


            uploadButton.disabled = true;

            uploadButton.textContent =
                "Uploading...";


            showLoading(true);


            try {

                // ==================================
                // STEP 1 — UPLOAD
                // ==================================

                const formData =
                    new FormData();

                formData.append(
                    "resume",
                    file
                );


                const uploadResponse =
                    await fetch(
                        `${API_URL}/resumes/upload`,
                        {
                            method: "POST",

                            headers: {
                                Authorization:
                                    `Bearer ${token}`
                            },

                            body: formData
                        }
                    );


                const uploadData =
                    await uploadResponse.json();


                if (!uploadResponse.ok) {

                    throw new Error(
                        uploadData.error ||
                        "Resume upload failed."
                    );

                }


                // ==================================
                // STEP 2 — ANALYZE
                // ==================================

                uploadButton.textContent =
                    "Analyzing...";


                const analyzeResponse =
                    await fetch(
                        `${API_URL}/resumes/analyze`,
                        {
                            method: "POST",

                            headers: {
                                Authorization:
                                    `Bearer ${token}`
                            }
                        }
                    );


                const analyzeData =
                    await analyzeResponse.json();


                if (!analyzeResponse.ok) {

                    throw new Error(
                        analyzeData.error ||
                        "Resume analysis failed."
                    );

                }


                // ==================================
                // DISPLAY RESULT
                // ==================================

                displayAnalysis(
                    analyzeData.analysis
                );


                showMessage(
                    "Resume analyzed successfully! 🎉",
                    "success"
                );


            } catch (error) {

                console.error(
                    "Resume error:",
                    error
                );


                showMessage(
                    error.message,
                    "danger"
                );


            } finally {

                uploadButton.disabled = false;

                uploadButton.textContent =
                    "Upload & Analyze";

                showLoading(false);

            }

        }
    );


// ======================================
// DISPLAY ANALYSIS
// ======================================

function displayAnalysis(
    analysis
) {

    document
        .getElementById(
            "analysisSection"
        )
        .classList.remove("d-none");


    // Score

    const score =
        Number(analysis.score) || 0;


    document.getElementById(
        "resumeScore"
    ).textContent =
        score;


    document.getElementById(
        "scoreProgress"
    ).style.width =
        `${score}%`;


    // Skills

    renderBadges(
        "skillsList",
        analysis.detected_skills,
        "primary",
        "No technical skills detected."
    );


    // Sections

    renderBadges(
        "sectionsList",
        analysis.sections_found,
        "success",
        "No standard sections detected."
    );


    // Strengths

    renderList(
        "strengthsList",
        analysis.strengths,
        "✓",
        "No major strengths detected."
    );


    // Weaknesses

    renderList(
        "weaknessesList",
        analysis.weaknesses,
        "⚠",
        "No major weaknesses detected."
    );


    // Suggestions

    renderList(
        "suggestionsList",
        analysis.suggestions,
        "→",
        "No suggestions available."
    );


    // Text length

    document.getElementById(
        "textLength"
    ).textContent =
        analysis.extracted_text_length || 0;


    // Scroll to result

    document
        .getElementById(
            "analysisSection"
        )
        .scrollIntoView({
            behavior: "smooth"
        });

}


// ======================================
// RENDER BADGES
// ======================================

function renderBadges(
    elementId,
    items,
    color,
    emptyMessage
) {

    const element =
        document.getElementById(
            elementId
        );


    element.innerHTML = "";


    if (
        !Array.isArray(items) ||
        items.length === 0
    ) {

        element.innerHTML = `

            <p class="text-secondary">
                ${escapeHtml(emptyMessage)}
            </p>

        `;

        return;
    }


    items.forEach(item => {

        element.innerHTML += `

            <span
                class="badge bg-${color} me-2 mb-2 p-2"
            >
                ${escapeHtml(item)}
            </span>

        `;

    });

}


// ======================================
// RENDER LIST
// ======================================

function renderList(
    elementId,
    items,
    icon,
    emptyMessage
) {

    const element =
        document.getElementById(
            elementId
        );


    element.innerHTML = "";


    if (
        !Array.isArray(items) ||
        items.length === 0
    ) {

        element.innerHTML = `

            <p class="text-secondary">
                ${escapeHtml(emptyMessage)}
            </p>

        `;

        return;
    }


    items.forEach(item => {

        element.innerHTML += `

            <div class="mb-3">

                <span class="me-2">
                    ${icon}
                </span>

                <span>
                    ${escapeHtml(item)}
                </span>

            </div>

        `;

    });

}


// ======================================
// LOADING
// ======================================

function showLoading(
    visible
) {

    const loading =
        document.getElementById(
            "loading"
        );


    if (visible) {

        loading.classList.remove(
            "d-none"
        );

    } else {

        loading.classList.add(
            "d-none"
        );

    }

}


// ======================================
// MESSAGE
// ======================================

function showMessage(
    message,
    type
) {

    const element =
        document.getElementById(
            "message"
        );


    element.innerHTML = `

        <div class="alert alert-${type}">
            ${escapeHtml(message)}
        </div>

    `;


    setTimeout(() => {

        element.innerHTML = "";

    }, 4000);

}


// ======================================
// HTML ESCAPING
// ======================================

function escapeHtml(value) {

    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");

}


// ======================================
// LOGOUT
// ======================================

document
    .getElementById("logoutBtn")
    .addEventListener(
        "click",
        () => {

            localStorage.clear();

            window.location.href =
                "login.html";

        }
    );