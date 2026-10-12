const INVALID_RESPONSE_MESSAGE = 'The login service returned an invalid response. Please try again.';

export async function logIn({ apiUrl, email, password, signal }) {
  let response;
  try {
    response = await fetch(apiUrl, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password }),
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

  if (!response.ok) {
    const message = typeof data?.message === 'string' && data.message.trim()
      ? data.message
      : 'Login failed. Please try again.';
    throw new Error(message);
  }

  if (
    data === null ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    typeof data.auth_token !== 'string' ||
    !/^[a-f0-9]{64}$/i.test(data.auth_token)
  ) {
    throw new Error(INVALID_RESPONSE_MESSAGE);
  }
}
