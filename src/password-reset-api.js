const defaultBaseUrl = import.meta.env?.BASE_URL ?? '/';
const invalidTokenMessage = 'This reset link is invalid or has already been used. Please request a new link.';
const tokenErrors = new Set([
  'Reset token must be provided',
  'Reset token too long',
  'Reset token is invalid',
]);

export class PasswordResetError extends Error {
  constructor(message, code = 'REQUEST_FAILED') {
    super(message);
    this.name = 'PasswordResetError';
    this.code = code;
  }
}

function byteLength(value) {
  return new TextEncoder().encode(value).length;
}

export function validateResetPassword(password) {
  if (typeof password !== 'string' || !password.trim() || password === 'null') {
    return 'Password is required.';
  }
  if (byteLength(password) < 6) return 'Your password is too short. Choose a longer password.';
  if (byteLength(password) > 60) return 'Your password is too long. Choose a shorter password.';
  return '';
}

function requireToken(token) {
  if (typeof token !== 'string' || !token.trim() || token === 'null' || byteLength(token) > 64) {
    throw new PasswordResetError(invalidTokenMessage, 'INVALID_TOKEN');
  }
  return token;
}

function endpoint(baseUrl, filename, parameters) {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const query = parameters ? `?${new URLSearchParams(parameters).toString()}` : '';
  return `${base}api/${filename}${query}`;
}

async function post({ url, signal, body, operation, expectedMessage, checkToken = false }) {
  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      signal,
      ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new PasswordResetError(`Could not connect to the password reset service. Please try again.`, 'NETWORK_ERROR');
  }

  let data;
  try {
    data = await response.json();
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new PasswordResetError('The password reset service returned an invalid response. Please try again.', 'INVALID_RESPONSE');
  }

  const isObject = data !== null && typeof data === 'object' && !Array.isArray(data);
  const errorMessage = isObject && typeof data.error === 'string' && data.error.trim() ? data.error : '';
  if ((checkToken && data?.is_valid === 'False') || tokenErrors.has(errorMessage)) {
    throw new PasswordResetError(invalidTokenMessage, 'INVALID_TOKEN');
  }
  if (!response.ok || errorMessage) {
    const message = errorMessage || (isObject && typeof data.message === 'string' && data.message.trim() ? data.message : '');
    throw new PasswordResetError(message || `Could not ${operation}. Please try again.`);
  }
  if (!isObject || data.error || (checkToken ? data.is_valid !== 'True' : data.message !== expectedMessage)) {
    throw new PasswordResetError('The password reset service returned an invalid response. Please try again.', 'INVALID_RESPONSE');
  }
  return data;
}

export async function requestPasswordReset({ email, baseUrl = defaultBaseUrl, signal } = {}) {
  const trimmedEmail = typeof email === 'string' ? email.trim() : '';
  if (!trimmedEmail || trimmedEmail === 'null') throw new PasswordResetError('Email is required.');
  if (byteLength(trimmedEmail) > 254) throw new PasswordResetError('Email must be 254 bytes or fewer.');

  return post({
    url: endpoint(baseUrl, 'forgot_password.php', { email: trimmedEmail }),
    signal,
    operation: 'send a reset link',
    expectedMessage: 'Password reset email sent successfully',
  });
}

export async function checkResetToken({ token, baseUrl = defaultBaseUrl, signal } = {}) {
  const resetToken = requireToken(token);
  await post({
    url: endpoint(baseUrl, 'check_reset_token.php', { reset_token: resetToken }),
    signal,
    operation: 'check your reset link',
    checkToken: true,
  });
  return true;
}

export async function resetPassword({ token, password, baseUrl = defaultBaseUrl, signal } = {}) {
  const resetToken = requireToken(token);
  const passwordError = validateResetPassword(password);
  if (passwordError) throw new PasswordResetError(passwordError, 'INVALID_PASSWORD');

  return post({
    url: endpoint(baseUrl, 'reset_password.php'),
    signal,
    body: { reset_token: resetToken, password },
    operation: 'reset your password',
    expectedMessage: 'Password reset',
  });
}
