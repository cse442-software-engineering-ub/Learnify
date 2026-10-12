export const DEFAULT_WELCOME_TEXT = 'Welcome back!';

export function getWelcomeText(data) {
  const userInfo = data?.user_info;
  if (userInfo === null || typeof userInfo !== 'object' || Array.isArray(userInfo)) {
    return DEFAULT_WELCOME_TEXT;
  }

  const firstName = typeof userInfo.first_name === 'string' ? userInfo.first_name.trim() : '';
  if (!firstName) return DEFAULT_WELCOME_TEXT;

  const lastName = typeof userInfo.last_name === 'string' ? userInfo.last_name.trim() : '';
  return `Welcome back, ${firstName}${lastName ? ` ${lastName}` : ''}`;
}

export async function loadWelcomeText({ apiUrl, signal } = {}) {
  try {
    const response = await fetch(apiUrl, {
      method: 'GET',
      credentials: 'include',
      signal,
    });

    if (!response.ok) return DEFAULT_WELCOME_TEXT;

    return getWelcomeText(await response.json());
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    return DEFAULT_WELCOME_TEXT;
  }
}
