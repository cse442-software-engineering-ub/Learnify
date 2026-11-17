export async function registerCourse(code) {
  const response = await fetch(
    `${import.meta.env.BASE_URL}api/join_course.php`,
    {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        invite_code: code,
      }),
    }
  )

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.error || 'Unable to register for this course.')
  }

  if (!Number.isSafeInteger(data.course_id) || data.course_id <= 0) {
    throw new Error('The server returned an invalid course ID.')
  }

  return data
}
