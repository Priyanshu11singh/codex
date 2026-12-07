import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyCjTHglhJW92eG9zxWfFD0goEjH30_V9Tw",
  authDomain: "codex-eb570.firebaseapp.com",
  projectId: "codex-eb570",
  storageBucket: "codex-eb570.firebasestorage.app",
  messagingSenderId: "496866157540",
  appId: "1:496866157540:web:da4ca24e970bf728121df1",
  measurementId: "G-2XSH1DV291"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export { app };
