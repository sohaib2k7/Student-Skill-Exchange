import { createContext, useContext, useMemo, useState } from 'react'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [student, setStudent] = useState(() => {
    const savedStudent = localStorage.getItem('skillExchangeStudent')
    return savedStudent ? JSON.parse(savedStudent) : null
  })

  const [token, setToken] = useState(() =>
    localStorage.getItem('skillExchangeToken'),
  )

  function login(loginResult) {
    localStorage.setItem('skillExchangeToken', loginResult.token)
    localStorage.setItem(
      'skillExchangeStudent',
      JSON.stringify(loginResult.student),
    )
    setToken(loginResult.token)
    setStudent(loginResult.student)
  }

  function logout() {
    localStorage.removeItem('skillExchangeToken')
    localStorage.removeItem('skillExchangeStudent')
    setToken(null)
    setStudent(null)
  }

  const value = useMemo(
    () => ({ student, token, isAuthenticated: Boolean(token), login, logout }),
    [student, token],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
