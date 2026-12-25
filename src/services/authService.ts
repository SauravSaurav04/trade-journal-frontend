import type { AuthResult, LoginFormValues, SignupFormValues } from '../types/auth.ts'
import {
  forgotPasswordRequest,
  googleAuthRequest,
  loginRequest,
  signupRequest,
} from './authApi.ts'

/**
 * Application-facing authentication service layer.
 * Keeps UI components decoupled from transport/API implementation details.
 */
export const authService = {
  async login(values: LoginFormValues): Promise<AuthResult> {
    return loginRequest({
      ...values,
      email: values.email.trim(),
    })
  },

  async signup(values: SignupFormValues): Promise<AuthResult> {
    return signupRequest({
      ...values,
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      email: values.email.trim(),
    })
  },

  async continueWithGoogle(): Promise<AuthResult> {
    return googleAuthRequest()
  },

  async requestPasswordReset(): Promise<AuthResult> {
    return forgotPasswordRequest()
  },
}
