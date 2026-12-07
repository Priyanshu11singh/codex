import api from "../utils/api"

const getCurrentUser = async () => {
  try {
    const { data } = await api.get("/api/me")
    return data
  } catch {
    return null
  }
}

export default getCurrentUser
