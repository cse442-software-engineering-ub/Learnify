export const DISCUSSION_PAGES_EMPTY_MESSAGE =
  "You haven't joined any discussion pages yet. Ask your professor for their discussion page's invite code!";

export const DISCUSSION_PAGES_LOAD_ERROR = 'Error: Failed to load discussion pages';

export const INITIAL_DISCUSSION_PAGE_COUNT = 4;
const MAX_COURSE_CODE_LENGTH = 10;

function getCourses(data) {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(DISCUSSION_PAGES_LOAD_ERROR);
  }

  // The API uses course_enrollment; the original UI fixtures use courses.
  const arrayKey = Object.hasOwn(data, 'course_enrollment') ? 'course_enrollment' : 'courses';
  if (Object.hasOwn(data, arrayKey)) {
    if (!Array.isArray(data[arrayKey])) {
      throw new Error(DISCUSSION_PAGES_LOAD_ERROR);
    }

    return data[arrayKey];
  }

  // The supplied network overrides use literal keys such as "courses[0].code".
  const indexedCourses = new Map();
  for (const [key, value] of Object.entries(data)) {
    const match = /^courses\[(\d+)\]\.(course_id|name|code)$/.exec(key);
    if (!match) continue;

    const index = Number(match[1]);
    if (!indexedCourses.has(index)) indexedCourses.set(index, {});
    indexedCourses.get(index)[match[2]] = value;
  }

  if (indexedCourses.size === 0) {
    throw new Error(DISCUSSION_PAGES_LOAD_ERROR);
  }

  return [...indexedCourses.entries()]
    .sort(([left], [right]) => left - right)
    .map(([, course]) => course);
}

function isValidCourse(course) {
  return (
    course !== null &&
    typeof course === 'object' &&
    !Array.isArray(course) &&
    Number.isSafeInteger(course.course_id) &&
    course.course_id > 0 &&
    typeof course.code === 'string' &&
    course.code.trim().length > 0 &&
    Array.from(course.code).length <= MAX_COURSE_CODE_LENGTH &&
    !/[\r\n]/.test(course.code)
  );
}

export function parseDiscussionPages(data) {
  const candidates = getCourses(data);
  const seenIds = new Set();
  const courses = candidates.filter((course) => {
    if (!isValidCourse(course) || seenIds.has(course.course_id)) return false;
    seenIds.add(course.course_id);
    return true;
  }).map(({ course_id, code }) => ({ course_id, code }));
  const failedCount = candidates.length - courses.length;

  return {
    courses,
    error: failedCount
      ? `Error: ${failedCount} discussion ${failedCount === 1 ? 'page' : 'pages'} failed to load`
      : null,
  };
}

export async function loadDiscussionPages({ apiUrl, signal } = {}) {
  try {
    const response = await fetch(apiUrl, {
      method: 'GET',
      credentials: 'include',
      signal,
    });

    if (!response.ok) {
      const error = new Error(DISCUSSION_PAGES_LOAD_ERROR);
      error.status = response.status;
      throw error;
    }

    return parseDiscussionPages(await response.json());
  } catch (error) {
    if (error?.name === 'AbortError' || error?.status) throw error;
    throw new Error(DISCUSSION_PAGES_LOAD_ERROR);
  }
}
