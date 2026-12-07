import { getAuth } from "firebase-admin/auth"
import crypto from "crypto"
import { app } from "../config/firebase.js"
import User from "../models/user.model.js"
import redis from "../../../shared/redis/redis.js"

const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60

const getCookieOptions = () => ({
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_TTL_SECONDS * 1000
})

export const login = async (req, res) => {
    const token = req.body?.token
    if (!token || typeof token !== "string") {
        return res.status(400).json({ message: "Missing or invalid Firebase ID token" })
    }

    let decoded
    try {
        decoded = await getAuth(app).verifyIdToken(token)
    } catch (error) {
        console.error("Firebase verifyIdToken error:", error)
        return res.status(401).json({
            message: "Invalid or expired Firebase ID token",
            code: error.code || "auth/invalid-token"
        })
    }

    try {
        const user = await User.findOneAndUpdate(
            { firebaseUid: decoded.uid },
            {
                $setOnInsert: {
                    firebaseUid: decoded.uid,
                    name: decoded.name,
                    email: decoded.email,
                    avatar: decoded.picture
                }
            },
            { upsert: true, new: true }
        )

        const sessionId = crypto.randomUUID()
        await redis.set(
            `session-${sessionId}`,
            JSON.stringify({
                userId: user._id,
                name: user.name,
                email: user.email,
                avatar: user.avatar
            }),
            "EX",
            SESSION_TTL_SECONDS
        )

        res.cookie("session", sessionId, getCookieOptions())

        return res.status(200).json(user)
    } catch (error) {
        console.error("Database / Redis login error:", error)
        return res.status(500).json({ message: "Internal error during login" })
    }
}

export const logOut = async (req, res) => {
    try {
        const sessionId = req.cookies?.session
        if (sessionId) {
            await redis.del(`session-${sessionId}`)
        }

        const { maxAge: _unused, ...clearOptions } = getCookieOptions()
        res.clearCookie("session", clearOptions)
        return res.status(200).json({ message: "logout successful" })
    } catch (error) {
        console.error("Logout error:", error)
        return res.status(500).json({ message: `logout error ${error.message}` })
    }
}
