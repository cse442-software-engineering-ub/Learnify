const INVALID_RESPONSE_MESSAGE = 'The signup service returned an invalid response. Please try again.';

export const SIGNUP_ROLES = ['Student', 'Professor'];
export const DEFAULT_SIGNUP_ROLE = 'Student';

// Account type is optional: a missing or empty role falls back to Student.
function resolveSignupRole(role) {
  return role === undefined || role === null || role === '' ? DEFAULT_SIGNUP_ROLE : role;
}

export function validateSignup({ username, email, password, confirmPassword, role } = {}) {
  const errors = {};
  const trimmedUsername = typeof username === 'string' ? username.trim() : '';
  const trimmedEmail = typeof email === 'string' ? email.trim() : '';

  if (!trimmedUsername) {
    errors.username = 'Username is required.';
  } else if (Array.from(trimmedUsername).length > 20) {
    errors.username = 'Username must be 20 characters or fewer.';
  }

  if (!trimmedEmail) errors.email = 'Email is required.';

  if (typeof password !== 'string' || !password.trim()) {
    errors.password = 'Password is required.';
  } else if (Array.from(password).length < 6 || Array.from(password).length > 60) {
    errors.password = 'Password must be between 6 and 60 characters.';
  }

  if (password !== confirmPassword) errors.confirmPassword = 'Passwords do not match.';

  if (!SIGNUP_ROLES.includes(resolveSignupRole(role))) errors.role = 'Please select a valid account type.';

  return errors;
}

export async function signUp({ apiUrl, username, email, password, confirmPassword, role: requestedRole, signal }) {
  const role = resolveSignupRole(requestedRole);
  const validationErrors = validateSignup({ username, email, password, confirmPassword, role });
  if (Object.keys(validationErrors).length) {
    const error = new Error(Object.values(validationErrors)[0]);
    error.validationErrors = validationErrors;
    throw error;
  }

  let response;
  try {
    response = await fetch(apiUrl, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: username.trim(),
        password,
        email: email.trim(),
        role,
      }),
      signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new Error('Could not connect to the signup service. Please try again.');
  }

  let data;
  try {
    data = await response.json();
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new Error(INVALID_RESPONSE_MESSAGE);
  }

  if (!response.ok) {
    const message = typeof data?.error === 'string' && data.error.trim()
      ? data.error
      : 'Account creation failed. Please try again.';
    throw new Error(message);
  }

  if (
    data === null ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    data.success !== true ||
    !Number.isSafeInteger(data.user_id) ||
    data.user_id <= 0
  ) {
    throw new Error(INVALID_RESPONSE_MESSAGE);
  }

  return data.user_id;
}
