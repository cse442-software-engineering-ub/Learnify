export { copyLink as copyNoteLink } from '../../../utils/clipboard';

export function getViewNotePath(noteId) {
  return `/view-notes/${encodeURIComponent(noteId)}`;
}

export function getEditNotePath(noteId) {
  return `/edit-notes/${encodeURIComponent(noteId)}`;
}

export function getNoteShareUrl(noteId, pageUrl = window.location.href) {
  const url = new URL(pageUrl);
  url.search = '';
  url.hash = getViewNotePath(noteId);
  return url.href;
}
