import React from 'react'
import { SignupModal } from '../components/auth/SignupModal.tsx'

export interface SignupPageProps {
  onClose: () => void
  onSwitchToLogin: () => void
}

export const SignupPage: React.FC<SignupPageProps> = ({ onClose, onSwitchToLogin }) => {
  return <SignupModal onClose={onClose} onSwitchToLogin={onSwitchToLogin} />
}
