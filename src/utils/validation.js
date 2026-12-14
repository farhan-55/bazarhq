const RESERVED_TLDS = new Set([
  'local',
  'localhost',
  'internal',
  'invalid',
  'example',
  'test',
  'lan',
  'home',
  'arpa',
])

const BLOCKED_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'test.org',
  'test.net',
  'domain.com',
  'email.com',
  'mailinator.com',
  'guerrillamail.com',
  'guerrillamail.org',
  'guerrillamail.net',
  'sharklasers.com',
  'tempmail.com',
  'temp-mail.org',
  'yopmail.com',
  '10minutemail.com',
  'trashmail.com',
  'throwawaymail.com',
  'fakeinbox.com',
  'getnada.com',
  'dispostable.com',
  'maildrop.cc',
])

const LOCAL_PART_REGEX = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i
const DOMAIN_LABEL_REGEX = /^[a-z0-9-]+$/i
const TLD_REGEX = /^(?:[a-z]{2,24}|xn--[a-z0-9]{2,59})$/i

export function normalizeEmail(value) {
  return String(value ?? '').trim().toLowerCase()
}

/**
 * Validates an email address against strict syntax, length, TLD, and dummy/disposable domain rules.
 * Returns `{ valid: true, email }` on success, or `{ valid: false, error }` on failure.
 */
export function validateEmailAddress(rawEmail, options = {}) {
  const { allowReservedDomains = false } = options
  const email = normalizeEmail(rawEmail)

  if (!email) {
    return { valid: false, error: 'Email address is required.' }
  }

  if (email.length > 254) {
    return { valid: false, error: 'Email address is too long.' }
  }

  if (/[\s\x00-\x1F\x7F]/.test(email)) {
    return { valid: false, error: 'Email address cannot contain spaces or control characters.' }
  }

  const atParts = email.split('@')
  if (atParts.length !== 2) {
    return { valid: false, error: 'Enter a valid email address (example: name@domain.com).' }
  }

  const [localPart, domainPart] = atParts

  if (!localPart || localPart.length > 64) {
    return { valid: false, error: 'Enter a valid email address before the @ symbol.' }
  }

  if (
    localPart.startsWith('.') ||
    localPart.endsWith('.') ||
    localPart.includes('..') ||
    !LOCAL_PART_REGEX.test(localPart)
  ) {
    return { valid: false, error: 'The email username contains invalid characters or dots.' }
  }

  if (!domainPart || domainPart.length > 253 || !domainPart.includes('.')) {
    return {
      valid: false,
      error: 'Enter a valid email domain with an extension (for example: gmail.com).',
    }
  }

  if (
    domainPart.startsWith('.') ||
    domainPart.endsWith('.') ||
    domainPart.includes('..')
  ) {
    return { valid: false, error: 'The email domain format is invalid.' }
  }

  const labels = domainPart.split('.')
  if (labels.length < 2) {
    return { valid: false, error: 'Enter a valid email domain (for example: gmail.com).' }
  }

  for (const label of labels) {
    if (
      !label ||
      label.length > 63 ||
      label.startsWith('-') ||
      label.endsWith('-') ||
      !DOMAIN_LABEL_REGEX.test(label)
    ) {
      return { valid: false, error: 'The email domain contains invalid characters.' }
    }
  }

  const tld = labels[labels.length - 1]
  if (!TLD_REGEX.test(tld) || (!allowReservedDomains && RESERVED_TLDS.has(tld))) {
    return { valid: false, error: 'Please use a valid email domain extension.' }
  }

  if (!allowReservedDomains && BLOCKED_DOMAINS.has(domainPart)) {
    return {
      valid: false,
      error: 'Please use a real, permanent email address rather than a disposable or example domain.',
    }
  }

  return { valid: true, email }
}

export function validatePassword(rawPassword) {
  const password = String(rawPassword ?? '')
  if (!password || password.trim().length === 0) {
    return { valid: false, error: 'Password is required.' }
  }
  if (password.length < 6) {
    return { valid: false, error: 'Password must be at least 6 characters.' }
  }
  return { valid: true, password }
}
