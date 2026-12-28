function requireAdmin(req, res, next) {
    if (!req.user) {
        return res.status(401).json({
            error: "Authentication required."
        });
    }

    if (req.user.role !== "admin" && req.user.role !== "super_admin") {
        return res.status(403).json({
            error: "Admin or Super Admin access required."
        });
    }

    next();
}

function requireSuperAdmin(req, res, next) {
    if (!req.user) {
        return res.status(401).json({
            error: "Authentication required."
        });
    }

    if (req.user.role !== "super_admin") {
        return res.status(403).json({
            error: "Super Admin access required."
        });
    }

    next();
}

module.exports = requireAdmin;
module.exports.requireAdmin = requireAdmin;
module.exports.requireSuperAdmin = requireSuperAdmin;
