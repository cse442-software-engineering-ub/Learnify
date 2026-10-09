async function postAccount(endpoint, payload, { baseUrl = '/', fetchImpl = fetch } = {}) {
  let response
  try {
    response = await fetchImpl(baseUrl.replace(/\/?$/, '/') + 'api/' + endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      body: JSON.stringify(payload),
    })
  } catch {
    throw new Error('Could not connect. Please try again.')
  }
  let data
  try { data = await response.json() } catch { throw new Error('The account service returned an unexpected response. Please try again.') }
  if (!response.ok) throw new Error(data?.Error || 'The request failed. Please try again.')
  if (!data || typeof data.message !== 'string' || data.Error) {
    throw new Error('The account service returned an unexpected response. Please try again.')
  }
  return data.message
}

export function requestPasswordReset(email, options) {
  return postAccount('forgot_password.php', { email: email.trim() }, options)
}

export function resetPassword(resetToken, password, options) {
  return postAccount('reset_password.php', { reset_token: resetToken, password }, options)
}
