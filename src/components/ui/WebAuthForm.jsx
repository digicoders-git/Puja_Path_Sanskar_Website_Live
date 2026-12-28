import { useEffect, useRef, useState } from "react"
import { FiPhone, FiShield, FiUser } from "react-icons/fi"
import api from "../../api/axiosInstance"
import { useLogin } from "../../context/LoginContext"

const GOOGLE_CLIENT_ID = "335340683871-lllb03nursf6gg2emukftfmkgcuosiri.apps.googleusercontent.com"

export default function WebAuthForm({ onSuccess }) {
  const { loginUser } = useLogin()
  const [mobile, setMobile] = useState("")
  const [otp, setOtp] = useState("")
  const [name, setName] = useState("")
  const [otpSent, setOtpSent] = useState(false)
  const [needsName, setNeedsName] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const googleBtnRef = useRef(null)

  useEffect(() => {
    let intervalId = null
    const initGoogle = () => {
      if (window.google?.accounts?.id && googleBtnRef.current) {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: async (response) => {
            if (!response?.credential) return
            setError("")
            setLoading(true)
            try {
              const res = await api.post("/users/google", { idToken: response.credential })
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
              setError(err.response?.data?.message || "Google login failed")
            } finally {
              setLoading(false)
            }
          },
        })
        googleBtnRef.current.innerHTML = ""
        window.google.accounts.id.renderButton(googleBtnRef.current, {
          theme: "outline",
          size: "large",
          shape: "pill",
          text: "continue_with",
        })
        return true
      }
      return false
    }

    if (!initGoogle()) {
      intervalId = setInterval(() => {
        if (initGoogle()) clearInterval(intervalId)
      }, 400)
    }
    return () => {
      if (intervalId) clearInterval(intervalId)
    }
  }, [loginUser, onSuccess])

  const handleSendOtp = async (e) => {
    e.preventDefault()
    setError("")
    const clean = mobile.replace(/\D/g, "")
    if (clean.length !== 10) {
      setError("Please enter a valid 10-digit mobile number.")
      return
    }
    setLoading(true)
    try {
      const res = await api.post("/users/send-otp", { mobile: clean })
      if (res.data?.success !== false) {
        setOtpSent(true)
      } else {
        setError(res.data?.message || "Failed to send OTP")
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to send OTP")
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    setError("")
    const clean = mobile.replace(/\D/g, "")
    if (!otp.trim()) {
      setError("Please enter the OTP.")
      return
    }
    if (needsName && !name.trim()) {
      setError("Please enter your full name to complete registration.")
      return
    }
    setLoading(true)
    try {
      const res = await api.post("/users/verify-otp", {
        mobile: clean,
        otp: otp.trim(),
        ...(needsName && name.trim() ? { name: name.trim() } : {}),
      })
      if (res.data?.token) {
        const userObj = {
          _id: res.data._id,
          name: res.data.name || name.trim(),
          mobile: res.data.mobile || clean,
        }
        loginUser(userObj, res.data.token)
        onSuccess?.(userObj)
      } else {
        setError(res.data?.message || "Invalid OTP")
      }
    } catch (err) {
      const msg = err.response?.data?.message || ""
      if (msg.toLowerCase().includes("give me a name") || msg.toLowerCase().includes("name")) {
        setNeedsName(true)
        setError("New number detected — please enter your Name to continue.")
      } else {
        setError(msg || "OTP verification failed")
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4 py-1 max-w-sm mx-auto">
      <div className="text-center space-y-1">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-center text-[#e8621a] shadow-sm">
          <FiShield size={22} />
        </div>
        <h4 className="text-base font-bold text-gray-800">Sign in to Continue</h4>
        <p className="text-xs text-gray-500">Use Google or your Mobile OTP to book &amp; apply offers</p>
      </div>

      {/* Google Login */}
      <div className="flex justify-center overflow-visible">
        <div ref={googleBtnRef} className="min-h-[44px] flex items-center justify-center" />
      </div>

      <div className="flex items-center gap-3">
        <div className="flex-1 h-px bg-gray-200" />
        <span className="text-[11px] font-bold text-gray-400 uppercase">OR</span>
        <div className="flex-1 h-px bg-gray-200" />
      </div>

      {/* Mobile + OTP Form */}
      <form onSubmit={otpSent ? handleVerifyOtp : handleSendOtp} className="space-y-3">
        <div>
          <label className="block text-xs font-bold text-gray-600 mb-1">Mobile Number *</label>
          <div className="relative">
            <FiPhone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="tel"
              maxLength={10}
              value={mobile}
              onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
              disabled={otpSent}
              placeholder="10-digit mobile number"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#e8621a]"
            />
          </div>
        </div>

        {otpSent && (
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">Enter OTP *</label>
            <input
              type="text"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              placeholder="Enter OTP"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#e8621a]"
            />
          </div>
        )}

        {needsName && (
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">Your Full Name *</label>
            <div className="relative">
              <FiUser className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#e8621a]"
              />
            </div>
          </div>
        )}

        {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-[#e8621a] to-[#f5a020] text-white font-bold text-sm shadow-md disabled:opacity-60"
        >
          {loading ? "Please wait..." : otpSent ? "Verify OTP & Continue" : "Send OTP"}
        </button>

        {otpSent && (
          <button
            type="button"
            onClick={() => { setOtpSent(false); setOtp(""); setNeedsName(false); setError("") }}
            className="w-full text-xs text-gray-500 hover:text-[#e8621a] font-semibold"
          >
            Change Mobile Number
          </button>
        )}
      </form>
    </div>
  )
}
