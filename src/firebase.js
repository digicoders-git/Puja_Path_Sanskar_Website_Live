import { initializeApp } from "firebase/app"
import { getAuth, GoogleAuthProvider } from "firebase/auth"

const firebaseConfig = {
  apiKey: "AIzaSyBseyWQJeqs6wrHRSX40OcTVMSoQCfRlss",
  authDomain: "tt-crm-f6a6c.firebaseapp.com",
  projectId: "tt-crm-f6a6c",
  storageBucket: "tt-crm-f6a6c.firebasestorage.app",
  messagingSenderId: "833472295992",
  appId: "1:833472295992:web:eb896602be433c1cb8a2cd",
  measurementId: "G-JWFT0SXPDY",
}

const app = initializeApp(firebaseConfig)
export const auth = getAuth(app)
export const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({ prompt: "select_account" })
