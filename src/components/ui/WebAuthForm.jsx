import { useState } from "react"
import { FiShield } from "react-icons/fi"
import { FcGoogle } from "react-icons/fc"
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth"
import { auth, googleProvider } from "../../firebase"
import api from "../../api/axiosInstance"
import { useLogin } from "../../context/LoginContext"

export default function WebAuthForm({ onSuccess }) {
  const { loginUser } = useLogin()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const handleGoogleSignIn = async () => {
    setError("")
    setLoading(true)
    try {
      const result = await signInWithPopup(auth, googleProvider)
      const credential = GoogleAuthProvider.credentialFromResult(result)
      const idToken = credential?.idToken || (await result.user.getIdToken())

      if (!idToken) {
        setError("Could not get Google token. Please try again.")
        setLoading(false)
        return
      }

      const res = await api.post("/users/google", { idToken })
      if (res.data?.token) {
        const userObj = res.data.user || {
          _id: res.data._id,
          name: res.data.name,
          email: res.data.email,
          mobile: res.data.mobile,
          profileImage: res.data.profileImage,
        }
        loginUser(userObj, res.data.token)
        onSuccess?.(userObj)
      } else {
        setError(res.data?.message || "Google login failed")
      }
    } catch (err) {
      if (err?.code === "auth/popup-closed-by-user") {
        setError("Sign-in popup was closed.")
      } else {
        setError(err.response?.data?.message || err.message || "Google login failed")
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-5 py-3 max-w-sm mx-auto">
      <div className="text-center space-y-1.5">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-center text-[#e8621a] shadow-sm">
          <FiShield size={22} />
        </div>
        <h4 className="text-base font-bold text-gray-800">Sign in to Continue</h4>
        <p className="text-xs text-gray-500">Sign in with Google to book &amp; apply offers</p>
      </div>

      <button
        type="button"
        disabled={loading}
        onClick={handleGoogleSignIn}
        className="w-full py-3 px-4 rounded-full border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 font-semibold text-sm flex items-center justify-center gap-3 shadow-sm transition-all disabled:opacity-60 cursor-pointer"
      >
        <FcGoogle size={20} />
        <span>{loading ? "Signing in..." : "Continue with Google"}</span>
      </button>

      {error && (
        <p className="text-xs text-center text-red-600 font-semibold">{error}</p>
      )}
    </div>
  )
}
