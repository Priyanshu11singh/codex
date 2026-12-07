import "dotenv/config"
import express from "express"
import cookieParser from "cookie-parser"
import proxy from "express-http-proxy"
import protect from "./middleware/auth.middleware.js"
import getCurrentUser from "./controllers/user.controller.js"

const port = process.env.PORT || 8000
const allowedOrigin = process.env.FRONTEND_URL || "http://localhost:5173"

const app = express()

app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", allowedOrigin)
    res.header("Access-Control-Allow-Credentials", "true")
    res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization")
    if (req.method === "OPTIONS") {
        return res.sendStatus(200)
    }
    next()
})

app.use(cookieParser())

app.get("/api/me", protect, getCurrentUser)

app.use(
    "/auth",
    proxy(process.env.AUTH_SERVICE || "http://localhost:8001", {
        userResHeaderDecorator: (headers) => {
            headers["access-control-allow-origin"] = allowedOrigin
            headers["access-control-allow-credentials"] = "true"
            return headers
        },
        proxyErrorHandler: (err, res, next) => {
            console.error("Gateway proxy error to auth service:", err.code || err.message)
            if (res.headersSent) {
                return next(err)
            }
            return res.status(502).json({
                message: "Auth service unavailable",
                error: err.code || err.message
            })
        }
    })
)

app.get("/", (req, res) => {
    res.json({ message: "gateway running successfully" })
})

app.listen(port, () => {
    console.log(`gateway started successfully on port ${port}`)
})
