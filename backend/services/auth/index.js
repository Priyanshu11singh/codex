import "dotenv/config"
import express from "express"
import cookieParser from "cookie-parser"
import connectDb from "./config/db.js"
import router from "./routes/auth.route.js"

const port = process.env.PORT || 8001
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

app.use(express.json())
app.use(cookieParser())

app.get("/", (req, res) => {
    res.json({ message: "hello from auth" })
})

app.use("/auth", router)
app.use("/", router)

connectDb()
    .then(() => {
        app.listen(port, () => {
            console.log(`Auth started successfully on port ${port}`)
        })
    })
    .catch((error) => {
        console.error("Failed to connect to MongoDB:", error)
        process.exit(1)
    })
