import express from "express"
import { createConversation, getConversation, updateConversation, getMessage, saveMessage } from "../controllers/chat.controller.js"

const router = express.Router()

router.get("/create-conversation", createConversation)
router.get("/get-conversations", getConversation)
router.get("/update-conversation", updateConversation)
router.post("/save-message", saveMessage)
router.post("/get-messages/:conversationId", getMessage)
export default router

