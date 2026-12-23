// The backend counts password length in UTF-8 bytes (8-72).
export const passwordProblem = (pw) => {
  const bytes = new TextEncoder().encode(String(pw ?? '')).length
  if (bytes < 8) return 'Password must be at least 8 characters.'
  if (bytes > 72) return 'Password is too long (maximum 72 characters).'
  return ''
}
