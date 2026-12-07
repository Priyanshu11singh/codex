import redis from "../../shared/redis/redis.js"

const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60

const protect = async (req, res, next) => {
    try {
        const sessionId = req.cookies?.session
        if (!sessionId) {
            return res.status(401).json({ message: "unauthorized" })
        }

        const key = `session-${sessionId}`
        const session = await redis.get(key)
        if (!session) {
            return res.status(401).json({ message: "session expired" })
        }

        try {
            req.user = JSON.parse(session)
        } catch {
            return res.status(401).json({ message: "invalid session" })
        }

        // Sliding expiration: extend Redis session TTL on active use
        await redis.expire(key, SESSION_TTL_SECONDS)

        next()
    } catch (error) {
        console.error("Protect middleware error:", error)
        return res.status(500).json({ message: `protect error ${error.message}` })
    }
}

export default protect
