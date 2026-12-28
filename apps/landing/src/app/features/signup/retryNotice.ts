export function retryNotice(response: Response) {
  const seconds = Number(response.headers.get('Retry-After'));
  if (!Number.isFinite(seconds) || seconds <= 0)
    return 'too many attempts. please try again later.';
  const minutes = Math.ceil(seconds / 60);
  return `too many attempts. try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
}
