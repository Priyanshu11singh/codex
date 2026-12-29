import "dotenv/config"
import express from "express"
import cors from "cors"
import cookieParser from "cookie-parser"
import proxy from "express-http-proxy"
import protect from "./middleware/auth.middleware.js"
import getCurrentUser from "./controllers/user.controller.js"
import proxyWithHeader, { createProxyErrorHandler } from "./utils/proxyWithHeader.js"

const port = process.env.PORT || 8000
const allowedOrigin = process.env.FRONTEND_URL || "http://localhost:5173"
const authServiceUrl = process.env.AUTH_SERVICE || "http://localhost:8001"
const chatServiceUrl = process.env.CHAT_SERVICE || "http://localhost:8002"

const app = express()

app.use(cors({
    origin: allowedOrigin,
    credentials: true
}))

app.use(cookieParser())

app.get("/api/me", protect, getCurrentUser)

app.use(
    "/auth",
    proxy(authServiceUrl, {
        userResHeaderDecorator: (headers) => {
            headers["access-control-allow-origin"] = allowedOrigin
            headers["access-control-allow-credentials"] = "true"
            return headers
        },
        proxyErrorHandler: createProxyErrorHandler("Auth")
    })
)

app.use("/chat", protect, proxyWithHeader(chatServiceUrl, "Chat"))
app.use("/agent", protect, proxyWithHeader(process.env.AGENT_SERVICE))

app.get("/", (req, res) => res.json({ message: "hello from gateway" }))

app.listen(port, () => console.log(`gateway started successfully on port ${port}`))
