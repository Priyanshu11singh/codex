import { useEffect, useState } from 'react'
import Home from './pages/Home'
import getCurrentUser from './features/getCurrentUser'

function App() {
  const [user, setUser] = useState(null)

  useEffect(() => {
    const getUser = async () => {
      const currentUser = await getCurrentUser()
      setUser(currentUser)
    }
    getUser()
  }, [])

  return (
    <>
      <Home user={user} onLoginSuccess={setUser} onLogout={() => setUser(null)} />
    </>
  )
}

export default App
