import { signInWithPopup } from 'firebase/auth'
import { useCallback, useState } from 'react'
import { useDispatch } from 'react-redux'
import CodexIntro from '../components/CodexIntro'
import { setUserData } from '../redux/userSlice'
import { auth, googleProvider } from '../utils/firebase'
import api from '../utils/api'

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

const getGoogleLoginErrorMessage = (error) => {
  const firebaseCode = error?.code
  if (firebaseCode === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completing sign-in.'
  }
  if (firebaseCode === 'auth/cancelled-popup-request') {
    return 'Sign-in popup request was cancelled. Please try again.'
  }
  if (firebaseCode === 'auth/popup-blocked') {
    return 'Popup was blocked by your browser. Allow popups for this site and try again.'
  }
  if (firebaseCode === 'auth/unauthorized-domain') {
    return 'This domain is not authorized for Google sign-in in Firebase.'
  }
  if (firebaseCode === 'auth/network-request-failed') {
    return 'Network error while contacting Google sign-in. Check your connection and try again.'
  }

  const status = error?.response?.status
  const backendMessage = error?.response?.data?.message
  if (status) {
    return backendMessage
      ? `Sign-in failed (${status}): ${backendMessage}`
      : `Sign-in failed with server error (${status}).`
  }

  if (error?.request) {
    return 'Cannot reach the authentication server. Make sure the API gateway (port 8000) is running.'
  }

  return 'Could not complete Google sign-in. Please try again.'
}

const Home = () => {
  const dispatch = useDispatch()
  const [cardVisible, setCardVisible] = useState(prefersReducedMotion)
  const [introDone, setIntroDone] = useState(prefersReducedMotion)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const handleTransitionStart = useCallback(() => {
    setCardVisible(true)
  }, [])

  const handleIntroComplete = useCallback(() => {
    setCardVisible(true)
    setIntroDone(true)
  }, [])

  const handleLogin = async (token) => {
    const res = await api.post('/auth/login', { token })
    dispatch(setUserData(res.data))
    console.log(res.data)
    return res.data
  }

  const googleLogin = async () => {
    setErrorMessage('')
    setIsLoading(true)
    try {
      const data = await signInWithPopup(auth, googleProvider)
      const token = await data.user.getIdToken()
      await handleLogin(token)
    } catch (error) {
      console.error('Google sign-in error:', {
        code: error?.code,
        status: error?.response?.status,
        message: error?.response?.data?.message || error?.message
      })
      setErrorMessage(getGoogleLoginErrorMessage(error))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="codex-page">
      {!introDone && (
        <CodexIntro
          onTransitionStart={handleTransitionStart}
          onComplete={handleIntroComplete}
        />
      )}

      <div className="codex-card-wrap">
        <section
          className={
            cardVisible ? 'codex-card codex-card--visible' : 'codex-card'
          }
          aria-hidden={!cardVisible}
        >
          <div className="codex-logo-tile" aria-hidden="true">
            <svg
              className="codex-logo-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="8 7 3 12 8 17" />
              <polyline points="16 7 21 12 16 17" />
              <line x1="13.5" y1="5" x2="10.5" y2="19" />
            </svg>
          </div>

          <h1 className="codex-heading">Welcome to Codex</h1>
          <p className="codex-subtext">
            Sign in to continue to your workspace.
          </p>

          <div className="codex-actions">
            <button
              type="button"
              onClick={googleLogin}
              disabled={isLoading || !cardVisible}
              aria-busy={isLoading}
              className="codex-google-btn"
            >
              <svg
                aria-hidden="true"
                className="codex-google-icon"
                viewBox="0 0 24 24"
              >
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.08.73-2.46 1.16-4.23 1.16-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.05 21.2 7.25 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.02 14.01c-.25-.73-.39-1.51-.39-2.31s.14-1.58.39-2.31V6.25H1.01C.37 7.53 0 8.97 0 11.7c0 2.73.37 4.17 1.01 5.45l4.01-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.63c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.09 15.3 0 12 0 7.25 0 3.05 2.8 1.01 6.25l4.01 3.14C6 6.82 8.75 4.63 12 4.63Z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            {errorMessage && (
              <p role="alert" className="codex-error">
                {errorMessage}
              </p>
            )}
          </div>

          <p className="codex-footer">
            By continuing, you agree to the Terms and Privacy Policy.
          </p>
        </section>
      </div>
    </main>
  )
}

export default Home
