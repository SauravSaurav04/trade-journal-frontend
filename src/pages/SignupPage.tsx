import React from 'react'
import { SignupModal } from '../components/auth/SignupModal.tsx'

export interface SignupPageProps {
  onClose: () => void
  onSwitchToLogin: () => void
  onSignupSuccess?: (message: string) => void
}

export const SignupPage: React.FC<SignupPageProps> = ({
  onClose,
  onSwitchToLogin,
  onSignupSuccess,
}) => {
  return (
    <SignupModal
      onClose={onClose}
      onSwitchToLogin={onSwitchToLogin}
      onSignupSuccess={onSignupSuccess}
    />
  )
}
