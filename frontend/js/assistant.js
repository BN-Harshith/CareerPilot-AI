(() => {
    const ASSISTANT_API = `${window.CAREERPILOT_API_URL || "http://localhost:5000/api"}/assistant`;
    const token = localStorage.getItem("token");
    if (!token) return;

    const STORAGE_KEY = "cp_copilot_history_v1";

    function formatReply(text) {
        return String(text || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
            .replace(/^>\s*(.+)$/gm, '<div class="p-2 my-2 rounded" style="background:rgba(59,130,246,0.14);border-left:3px solid #38bdf8;">$1</div>')
            .replace(/\n/g, "<br>");
    }

    function createWidget() {
        const fab = document.createElement("button");
        fab.type = "button";
        fab.id = "cpAiFab";
        fab.className = "cp-ai-fab";
        fab.title = "Open CareerPilot AI Copilot";
        fab.innerHTML = `<span style="font-size:1.15rem;">✨</span><span>AI Copilot</span>`;

        const drawer = document.createElement("div");
        drawer.id = "cpAiDrawer";
        drawer.className = "cp-ai-drawer";
        drawer.innerHTML = `
            <div class="cp-ai-header">
                <div>
                    <div class="fw-bold d-flex align-items-center gap-2" style="font-size:0.98rem;">
                        <span>✨ CareerPilot Copilot</span>
                        <span class="badge" style="background:rgba(16,185,129,0.2);color:#6ee7b7;font-size:0.7rem;">LIVE</span>
                    </div>
                    <small class="text-secondary" style="font-size:0.76rem;">Personalized guidance from your career data</small>
                </div>
                <div class="d-flex align-items-center gap-2">
                    <button type="button" id="cpAiClear" class="btn btn-sm btn-outline-light py-0 px-2" title="Reset chat" style="font-size:0.75rem;">Reset</button>
                    <button type="button" id="cpAiClose" class="btn-close" aria-label="Close"></button>
                </div>
            </div>
            <div class="cp-ai-messages" id="cpAiMessages"></div>
            <div class="cp-ai-chips" id="cpAiChips"></div>
            <form class="cp-ai-input-wrap" id="cpAiForm">
                <input type="text" id="cpAiInput" class="form-control form-control-sm" placeholder="Ask about resume, skills, jobs, interviews..." autocomplete="off">
                <button type="submit" class="btn btn-primary btn-sm px-3">Send</button>
            </form>
        `;

        document.body.appendChild(fab);
        document.body.appendChild(drawer);

        const messagesEl = document.getElementById("cpAiMessages");
        const chipsEl = document.getElementById("cpAiChips");
        const inputEl = document.getElementById("cpAiInput");
        const formEl = document.getElementById("cpAiForm");

        let history = [];
        let lastInteractionId = sessionStorage.getItem("cp_copilot_interaction_id") || null;
        try {
            history = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "[]");
        } catch {
            history = [];
        }

        function updateModeBadge(mode) {
            const badge = document.querySelector("#cpAiDrawer .cp-ai-header .badge");
            if (!badge) return;
            if (mode === "gemini") {
                badge.textContent = "GEMINI AI";
                badge.style.background = "rgba(59,130,246,0.28)";
                badge.style.color = "#93c5fd";
            } else {
                badge.textContent = "SMART LOCAL";
                badge.style.background = "rgba(16,185,129,0.2)";
                badge.style.color = "#6ee7b7";
            }
        }

        function saveHistory() {
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(-20)));
        }

        function appendMessage(role, text, actions = [], persist = true) {
            const msg = document.createElement("div");
            msg.className = `cp-ai-msg ${role}`;
            const actionsHtml =
                Array.isArray(actions) && actions.length
                    ? `<div class="mt-2">${actions
                          .map((a) => `<a href="${a.href}" class="cp-ai-action-link">${a.label} →</a>`)
                          .join("")}</div>`
                    : "";
            msg.innerHTML = `${role === "bot" ? formatReply(text) : text.replace(/</g, "&lt;")}${actionsHtml}`;
            messagesEl.appendChild(msg);
            messagesEl.scrollTop = messagesEl.scrollHeight;

            if (persist) {
                history.push({ role, text, actions });
                saveHistory();
            }
        }

        function showTyping() {
            const el = document.createElement("div");
            el.id = "cpAiTyping";
            el.className = "cp-ai-msg bot text-secondary";
            el.textContent = "Analyzing your career profile...";
            messagesEl.appendChild(el);
            messagesEl.scrollTop = messagesEl.scrollHeight;
        }

        function removeTyping() {
            const el = document.getElementById("cpAiTyping");
            if (el) el.remove();
        }

        async function loadInsights() {
            try {
                const res = await fetch(`${ASSISTANT_API}/insights`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                if (!res.ok) return;
                const data = await res.json();

                chipsEl.innerHTML = (data.quick_prompts || [])
                    .slice(0, 4)
                    .map((p) => `<button type="button" class="cp-ai-chip" data-prompt="${p}">${p}</button>`)
                    .join("");

                chipsEl.querySelectorAll(".cp-ai-chip").forEach((btn) => {
                    btn.addEventListener("click", () => sendPrompt(btn.dataset.prompt));
                });

                updateModeBadge(data.mode);

                if (history.length === 0) {
                    appendMessage("bot", data.reply, data.actions || []);
                }
            } catch (err) {
                console.error("Copilot insights error:", err);
            }
        }

        async function sendPrompt(promptText) {
            const clean = String(promptText || "").trim();
            if (!clean) return;

            appendMessage("user", clean);
            inputEl.value = "";
            showTyping();

            try {
                const res = await fetch(`${ASSISTANT_API}/chat`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        message: clean,
                        previous_interaction_id: lastInteractionId
                    })
                });
                removeTyping();
                const data = await res.json();
                if (!res.ok) {
                    appendMessage("bot", data.error || "Unable to respond right now.");
                    return;
                }
                if (data.interaction_id) {
                    lastInteractionId = data.interaction_id;
                    sessionStorage.setItem("cp_copilot_interaction_id", lastInteractionId);
                }
                if (data.mode) updateModeBadge(data.mode);
                appendMessage("bot", data.reply, data.actions || []);
            } catch (err) {
                removeTyping();
                appendMessage("bot", "Connection error reaching CareerPilot Copilot.");
            }
        }

        // Render saved history
        if (history.length > 0) {
            history.forEach((item) => appendMessage(item.role, item.text, item.actions || [], false));
        }

        const toggleDrawer = (forceOpen) => {
            const willOpen = forceOpen !== undefined ? forceOpen : !drawer.classList.contains("open");
            drawer.classList.toggle("open", willOpen);
            if (willOpen) {
                setTimeout(() => inputEl.focus(), 180);
            }
        };

        window.openCareerCopilot = (prefillPrompt) => {
            toggleDrawer(true);
            if (prefillPrompt) {
                sendPrompt(prefillPrompt);
            }
        };

        fab.addEventListener("click", () => toggleDrawer());
        document.getElementById("cpAiClose").addEventListener("click", () => toggleDrawer(false));
        document.getElementById("cpAiClear").addEventListener("click", () => {
            history = [];
            lastInteractionId = null;
            sessionStorage.removeItem(STORAGE_KEY);
            sessionStorage.removeItem("cp_copilot_interaction_id");
            messagesEl.innerHTML = "";
            loadInsights();
        });

        formEl.addEventListener("submit", (e) => {
            e.preventDefault();
            sendPrompt(inputEl.value);
        });

        loadInsights();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", createWidget);
    } else {
        createWidget();
    }
})();
