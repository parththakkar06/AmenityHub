// For routes where :id is a user id: allow that user, or an admin.
const isSelfOrAdmin = (req, res, next) => {
    if (req.user.role === 'ADMIN' || String(req.user.id) === req.params.id) {
        return next()
    }
    res.status(403).json({
        message: "Access Denied"
    })
}

module.exports = isSelfOrAdmin
