const INVALID_RESPONSE_MESSAGE = 'The login service returned an invalid response. Please try again.';

export async function logIn({ apiUrl, email, password, rememberMe = false, signal }) {
  let response;
  try {
    response = await fetch(apiUrl, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password, remember_me: rememberMe }),
      signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new Error('Could not connect to the login service. Please try again.');
  }

  let data;
  try {
    data = await response.json();
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new Error(INVALID_RESPONSE_MESSAGE);
  }

  if (!response.ok || data?.error) {
    const message = typeof data?.message === 'string' && data.message.trim()
      ? data.message
      : typeof data?.error === 'string' && data.error.trim()
        ? data.error
        : 'Login failed. Please try again.';
    throw new Error(message);
  }

  if (
    data === null ||
    typeof data !== 'object' ||
    Array.isArray(data)
  ) {
    throw new Error(INVALID_RESPONSE_MESSAGE);
  }
}
