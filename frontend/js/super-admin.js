const API_URL = window.CAREERPILOT_API_URL || "http://localhost:5000/api";
const token = localStorage.getItem("token");
const currentUser = JSON.parse(localStorage.getItem("user") || "{}");

if (!token) {
    window.location.href = "login.html";
} else if (currentUser.role !== "super_admin") {
    window.location.href = currentUser.role === "admin" ? "admin-jobs.html" : "dashboard.html";
}

function showMessage(text, type = "info") {
    const el = document.getElementById("message");
    el.innerHTML = `<div class="alert alert-${type} mb-4">${text}</div>`;
    setTimeout(() => {
        el.innerHTML = "";
    }, 3500);
}

function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text || "";
    return div.innerHTML;
}

function roleBadge(role) {
    if (role === "super_admin") {
        return `<span class="badge" style="background:rgba(14,165,233,0.25);color:#7dd3fc;border:1px solid rgba(34,211,238,0.4);">👑 Super Admin</span>`;
    }
    if (role === "admin") {
        return `<span class="badge" style="background:rgba(99,102,241,0.25);color:#c7d2fe;border:1px solid rgba(129,140,248,0.4);">🛡️ Admin</span>`;
    }
    return `<span class="badge" style="background:rgba(16,185,129,0.2);color:#6ee7b7;border:1px solid rgba(16,185,129,0.35);">👤 User</span>`;
}

async function loadAccounts() {
    const container = document.getElementById("accountsContainer");
    try {
        const res = await fetch(`${API_URL}/super-admin/users`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        if (res.status === 401 || res.status === 403) {
            window.location.href = "dashboard.html";
            return;
        }

        const data = await res.json();
        const summary = data.summary || {};
        document.getElementById("totalAccountsCount").textContent = summary.total || 0;
        document.getElementById("adminsCount").textContent = summary.admins || 0;
        document.getElementById("usersCount").textContent = summary.users || 0;

        const users = data.users || [];
        if (users.length === 0) {
            container.innerHTML = `<p class="text-secondary mb-0">No accounts found.</p>`;
            return;
        }

        container.innerHTML = users
            .map((u) => {
                const isSuper = u.role === "super_admin";
                const nextRole = u.role === "admin" ? "user" : "admin";
                const toggleLabel = u.role === "admin" ? "Demote to User" : "Promote to Admin";

                return `
                    <div class="mini-list-item d-flex flex-wrap justify-content-between align-items-center gap-3">
                        <div>
                            <div class="d-flex align-items-center gap-2 mb-1">
                                <span class="fw-bold">${escapeHtml(u.username)}</span>
                                ${roleBadge(u.role)}
                            </div>
                            <div class="text-secondary small">${escapeHtml(u.email)}</div>
                        </div>

                        <div class="d-flex flex-wrap gap-2">
                            ${
                                isSuper
                                    ? `<span class="text-secondary small">Protected Root Account</span>`
                                    : `
                                        <button
                                            type="button"
                                            class="btn btn-sm btn-outline-primary toggle-role-btn"
                                            data-id="${u.id}"
                                            data-role="${nextRole}"
                                        >
                                            ${toggleLabel}
                                        </button>
                                        <button
                                            type="button"
                                            class="btn btn-sm btn-outline-danger delete-user-btn"
                                            data-id="${u.id}"
                                            data-username="${escapeHtml(u.username)}"
                                        >
                                            Delete
                                        </button>
                                    `
                            }
                        </div>
                    </div>
                `;
            })
            .join("");

        bindAccountActions();
    } catch (err) {
        console.error(err);
        showMessage("Failed to load accounts.", "danger");
    }
}

function bindAccountActions() {
    document.querySelectorAll(".toggle-role-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const id = btn.dataset.id;
            const role = btn.dataset.role;
            btn.disabled = true;

            try {
                const res = await fetch(`${API_URL}/super-admin/users/${id}/role`, {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ role })
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.error || "Failed to update role.");
                showMessage(data.message, "success");
                loadAccounts();
            } catch (err) {
                btn.disabled = false;
                showMessage(err.message, "danger");
            }
        });
    });

    document.querySelectorAll(".delete-user-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const id = btn.dataset.id;
            const username = btn.dataset.username;
            if (!confirm(`Delete account "${username}"? This cannot be undone.`)) return;

            try {
                const res = await fetch(`${API_URL}/super-admin/users/${id}`, {
                    method: "DELETE",
                    headers: { Authorization: `Bearer ${token}` }
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.error || "Failed to delete account.");
                showMessage(data.message, "info");
                loadAccounts();
            } catch (err) {
                showMessage(err.message, "danger");
            }
        });
    });
}

document.getElementById("createAccountForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = document.getElementById("createAccountBtn");
    btn.disabled = true;
    btn.textContent = "Creating...";

    const username = document.getElementById("newUsername").value.trim();
    const email = document.getElementById("newEmail").value.trim();
    const password = document.getElementById("newPassword").value;
    const role = document.getElementById("newRole").value;

    try {
        const res = await fetch(`${API_URL}/super-admin/users`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ username, email, password, role })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to create account.");

        document.getElementById("createAccountForm").reset();
        showMessage(data.message, "success");
        loadAccounts();
    } catch (err) {
        showMessage(err.message, "danger");
    } finally {
        btn.disabled = false;
        btn.textContent = "Create Account";
    }
});

document.getElementById("logoutBtn").addEventListener("click", () => {
    localStorage.clear();
    window.location.href = "login.html";
});

loadAccounts();
