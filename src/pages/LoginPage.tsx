import React from 'react'
import { LoginModal } from '../components/auth/LoginModal.tsx'

export interface LoginPageProps {
  onClose: () => void
  onSwitchToSignup: () => void
}

export const LoginPage: React.FC<LoginPageProps> = ({ onClose, onSwitchToSignup }) => {
  return <LoginModal onClose={onClose} onSwitchToSignup={onSwitchToSignup} />
}
