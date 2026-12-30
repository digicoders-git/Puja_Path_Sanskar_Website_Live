import { createContext, useContext, useEffect, useState } from "react"

const LoginContext = createContext()

export const useLogin = () => useContext(LoginContext)

export const LoginProvider = ({ children }) => {
  const [showLogin, setShowLogin] = useState(false)
  const [token, setToken] = useState(() => localStorage.getItem("token") || "")
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem("user")
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })

  const openLogin = () => setShowLogin(true)
  const closeLogin = () => setShowLogin(false)

  const loginUser = (userData, jwtToken) => {
    localStorage.setItem("token", jwtToken)
    localStorage.setItem("user", JSON.stringify(userData || {}))
    setToken(jwtToken)
    setUser(userData || {})
  }

  const logoutUser = () => {
    localStorage.removeItem("token")
    localStorage.removeItem("user")
    setToken("")
    setUser(null)
  }

  useEffect(() => {
    const handleUnauthorized = () => {
      setToken("")
      setUser(null)
    }
    window.addEventListener("auth:unauthorized", handleUnauthorized)
    return () => window.removeEventListener("auth:unauthorized", handleUnauthorized)
  }, [])

  return (
    <LoginContext.Provider
      value={{
        showLogin,
        openLogin,
        closeLogin,
        token,
        user,
        isLoggedIn: Boolean(token),
        loginUser,
        logoutUser,
      }}
    >
      {children}
    </LoginContext.Provider>
  )
}
