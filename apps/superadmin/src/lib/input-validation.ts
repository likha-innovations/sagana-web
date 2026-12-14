import { stripEmoji } from '@sagana/shared/lib/utils'

const NON_NAME_CHARS_REGEX = /[^\p{L}\s]/gu

export function sanitizeNoEmoji(value: string): string {
  return stripEmoji(value)
}

/**
 * Strips emojis, special characters/digits, and collapses repeated spaces.
 * Intended for both onChange typing and onPaste handlers in name inputs.
 */
export function sanitizePersonNameInput(value: string): string {
  return stripEmoji(value)
    .replace(NON_NAME_CHARS_REGEX, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^\s+/, '')
}

/**
 * Strips spaces and emojis from password inputs on typing and pasting.
 */
export function sanitizePasswordInput(value: string): string {
  return stripEmoji(value).replace(/\s+/g, '')
}

export const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isValidEmail(email: string): boolean {
  return SIMPLE_EMAIL_REGEX.test(email.trim())
}
