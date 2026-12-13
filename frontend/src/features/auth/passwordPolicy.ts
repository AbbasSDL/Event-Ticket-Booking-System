const MIN_PASSWORD_LENGTH = 15
const MAX_PASSWORD_LENGTH = 128

export const PASSWORD_LENGTH_MESSAGE = `Use ${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH} characters.`

const COMMON_PASSWORD =
  /^(?:admin|changeme|eventide|iloveyou|letmein|passw0rd|password|qwerty(?:uiop)?|welcome)[0-9]*$/
const PASSWORD_SEQUENCES = [
  '1234567890'.repeat(3),
  '0987654321'.repeat(3),
  'abcdefghijklmnopqrstuvwxyz',
  'zyxwvutsrqponmlkjihgfedcba',
  'qwertyuiopasdfghjklzxcvbnm',
]

export function newPasswordError(password: string): string {
  const length = [...password].length
  if (length < MIN_PASSWORD_LENGTH || length > MAX_PASSWORD_LENGTH) return PASSWORD_LENGTH_MESSAGE

  const candidate = password.toLowerCase().trim()
  const compact = candidate.replace(/[^\p{L}\p{N}]/gu, '') || candidate
  if (
    !compact ||
    COMMON_PASSWORD.test(compact) ||
    /^(.+?)\1+$/su.test(compact) ||
    PASSWORD_SEQUENCES.some((sequence) => sequence.includes(compact))
  ) {
    return 'Choose a less predictable password or use a passphrase.'
  }
  return ''
}
