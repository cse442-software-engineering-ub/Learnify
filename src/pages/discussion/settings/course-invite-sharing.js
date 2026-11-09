export const INVITE_RETRIEVAL_ERROR = 'Error: Failed to retrieve code. Please check your internet connection.';
export const INVITE_GENERATION_ERROR = 'Error: Failed to generate code. Please check your internet connection.';
export const INVITE_REGENERATION_ERROR = 'Error: Failed to regenerate code. Please check your internet connection.';

async function requestInviteSharing({ courseId, baseUrl = '/', signal, method, errorMessage }) {
  if (!/^\d+$/.test(String(courseId)) || !Number.isSafeInteger(Number(courseId))
    || Number(courseId) <= 0 || Number(courseId) > 2147483647) throw new Error(errorMessage);

  const prefix = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const endpoint = method === 'GET' ? 'get_invite_code.php' : 'patch_invite_code.php';
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener('abort', abort, { once: true });
  // A missing-code lookup and generation together finish within 20 seconds.
  const timeout = setTimeout(abort, 9000);

  try {
    const response = await fetch(`${prefix}api/${endpoint}?${new URLSearchParams({ course_id: courseId })}`, {
      method, credentials: 'include', cache: 'no-store', signal: controller.signal,
    });
    if (response.status === 401 || response.status === 403) {
      const error = new Error(errorMessage);
      error.status = response.status;
      throw error;
    }
    const data = await response.json();
    // Chrome content overrides serve the missing-code fixture with HTTP 200.
    // Only this exact GET response means missing; other failures remain errors.
    if (method === 'GET' && (response.status === 200 || response.status === 404)
      && data?.error === 'No invite code found') return null;
    if (!response.ok || data?.error || typeof data?.shared_invite_code !== 'string'
      || !/^[a-f0-9]{64}$/i.test(data.shared_invite_code)) throw new Error(errorMessage);
    return data.shared_invite_code;
  } catch (error) {
    if (signal?.aborted || error?.status === 401 || error?.status === 403) throw error;
    throw new Error(errorMessage);
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}

export function loadSharedCourseInvite(options) {
  return requestInviteSharing({ ...options, method: 'GET', errorMessage: INVITE_RETRIEVAL_ERROR });
}

export function regenerateSharedCourseInvite({ isInitial = false, ...options } = {}) {
  return requestInviteSharing({ ...options, method: 'PATCH', errorMessage: isInitial ? INVITE_GENERATION_ERROR : INVITE_REGENERATION_ERROR });
}

export function getSharedCourseInviteUrl(code, pageUrl = window.location.href) {
  const url = new URL(pageUrl);
  url.pathname = import.meta.env.BASE_URL;
  url.search = '';
  url.hash = `/join-course?${new URLSearchParams({ shared_invite_code: code })}`;
  return url.href;
}
