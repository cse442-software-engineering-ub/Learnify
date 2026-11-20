const defaultApiUrl = `${import.meta.env?.BASE_URL ?? '/'}api/patch_password.php`

export const PASSWORD_CHANGED_MESSAGE = 'Password changed successfully'
export const CHANGE_PASSWORD_FAILED_MESSAGE = 'Unable to change password. Please try again.'

// Same bounds as api/patch_password.php, measured in UTF-8 bytes.
const PASSWORD_MIN_BYTES = 6
const PASSWORD_MAX_BYTES = 60

const utf8 = new TextEncoder()

export class ChangePasswordError extends Error {
  constructor(message, { status = 0, field = null } = {}) {
    super(message)
    this.name = 'ChangePasswordError'
    this.status = status
    this.field = field
  }
}

// Whitespace-only values count as missing, matching the backend.
const isBlank = (value) => typeof value !== 'string' || value.trim() === ''

// Returns { field, message } for the first problem, in the same order the
// backend checks them, or null when the values can be submitted.
export function validatePasswordChange({ currentPassword, newPassword, confirmPassword }) {
  if (isBlank(currentPassword)) return { field: 'current_password', message: 'Please enter your current password' }
  if (isBlank(newPassword)) return { field: 'new_password', message: 'Please enter a new password' }
  if (isBlank(confirmPassword)) return { field: 'confirm_password', message: 'Please confirm your new password' }
  if (newPassword !== confirmPassword) return { field: 'confirm_password', message: 'New passwords do not match' }

  const length = utf8.encode(newPassword).length
  if (length < PASSWORD_MIN_BYTES || length > PASSWORD_MAX_BYTES) {
    return {
      field: 'new_password',
      message: `New password must be between ${PASSWORD_MIN_BYTES} and ${PASSWORD_MAX_BYTES} characters`,
    }
  }
  return null
}

// PATCHes the password change. The auth_token cookie is sent with the request.
// Resolves with the response body on success and throws ChangePasswordError
// with a user-facing message otherwise.
export async function changePassword({ currentPassword, newPassword, confirmPassword, apiUrl = defaultApiUrl, signal } = {}) {
  let response
  try {
    response = await fetch(apiUrl, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      }),
      signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new ChangePasswordError(CHANGE_PASSWORD_FAILED_MESSAGE)
  }

  let data = null
  try {
    data = await response.json()
  } catch (error) {
    if (error?.name === 'AbortError') throw error
  }

  const message = data && typeof data.message === 'string' ? data.message.trim() : ''

  if (!response.ok) {
    // Server errors carry no useful detail for the user; validation errors do.
    const useServerMessage = response.status < 500 && message
    throw new ChangePasswordError(useServerMessage ? message : CHANGE_PASSWORD_FAILED_MESSAGE, { status: response.status })
  }

  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new ChangePasswordError(CHANGE_PASSWORD_FAILED_MESSAGE, { status: response.status })
  }

  return data
}
