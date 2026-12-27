import React from 'react'
import { LoginModal } from '../components/auth/LoginModal.tsx'
import type { AuthNotice, AuthResponse } from '../types/auth.ts'

export interface LoginPageProps {
  onClose: () => void
  onSwitchToSignup: () => void
  initialNotice?: AuthNotice | null
  onLoginSuccess?: (auth: AuthResponse) => void
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onClose,
  onSwitchToSignup,
  initialNotice,
  onLoginSuccess,
}) => {
  return (
    <LoginModal
      onClose={onClose}
      onSwitchToSignup={onSwitchToSignup}
      initialNotice={initialNotice}
      onLoginSuccess={onLoginSuccess}
    />
  )
}
