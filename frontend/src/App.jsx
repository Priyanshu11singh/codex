import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import Home from './pages/Home'
import getCurrentUser from './features/getCurrentUser'
import { clearUserData, setUserData } from './redux/userSlice'
import api from './utils/api'

function App() {
  const dispatch = useDispatch()
  const { userData, loading } = useSelector((state) => state.user)

  useEffect(() => {
    const fetchUser = async () => {
      const data = await getCurrentUser()
      if (data) {
        dispatch(setUserData(data))
      } else {
        dispatch(clearUserData())
      }
    }
    fetchUser()
  }, [dispatch])

  const handleLogout = async () => {
    try {
      await api.get('/auth/logout')
    } catch (error) {
      console.log(error)
    } finally {
      dispatch(clearUserData())
    }
  }

  if (loading) {
    return (
      <main className="codex-page">
        <p className="codex-subtext">Loading...</p>
      </main>
    )
  }

  if (userData) {
    return (
      <main className="codex-page">
        <div className="codex-card-wrap">
          <section className="codex-card codex-card--visible">
            <h1 className="codex-heading">
              Welcome, {userData.name || userData.email}
            </h1>
            <p className="codex-subtext">{userData.email}</p>
            <div className="codex-actions">
              <button
                type="button"
                onClick={handleLogout}
                className="codex-google-btn"
              >
                <span>Sign out</span>
              </button>
            </div>
          </section>
        </div>
      </main>
    )
  }

  return <Home />
}

export default App
