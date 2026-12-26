// With VITE_API_URL set, recordings go to the FastAPI backend (Whisper, PyAnnote speaker labels, summaries).
// Without it, everything runs in the visitor's browser, so the site can be hosted with no server.
const API_BASE_URL = import.meta.env.VITE_API_URL?.replace(/\/$/, '');
export const RUNS_LOCALLY = !API_BASE_URL;

export async function uploadMeeting(file, userName, onProgress = () => {}) {
  if (RUNS_LOCALLY) return (await import('./local')).processLocally(file, userName, onProgress);

  onProgress('Uploading and processing');
  const formData = new FormData();
  formData.append('file', file);
  const url = new URL(`${API_BASE_URL}/api/v1/meetings/upload`);
  if (userName) url.searchParams.append('user_name', userName);
  const response = await fetch(url, { method: 'POST', body: formData });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.detail || `The server could not process this file (${response.status}).`);
  }
  return response.json();
}
