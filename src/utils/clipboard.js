export async function copyLink(link, input, { isActive = () => true } = {}) {
  if (typeof navigator.clipboard?.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(link);
      return;
    } catch {
      // Older/insecure browser contexts can still copy the selected text.
    }
  }

  if (!input || input.isConnected === false || !isActive()) {
    throw new Error('The share popup is closed.');
  }

  input.focus();
  input.select();
  if (typeof document.execCommand !== 'function' || !document.execCommand('copy')) {
    throw new Error('Could not copy the link. Select it and copy it manually.');
  }
}
