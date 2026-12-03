export async function portalRequest(path, body, method) {
  let response;
  try {
    response = await fetch(`/api/portal/${path}`, {
      method: method || (body === undefined ? 'GET' : 'POST'),
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error(
      'Cannot reach SkillSwap. Check that the backend is running.',
    );
  }
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw new Error(
      'The API is unavailable. Start or restart the backend on port 4000.',
    );
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error || 'Unable to complete this request.');
    error.status = response.status;
    throw error;
  }
  return result;
}

export const formatDate = (value) =>
  new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
