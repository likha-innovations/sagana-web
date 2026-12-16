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

/**
 * Strips spaces and emojis from MAC address inputs on typing and pasting.
 */
export function sanitizeMacAddressInput(value: string): string {
  return stripEmoji(value).replace(/\s+/g, '')
}

const COLON_OR_DASH_MAC_REGEX = /^([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$/
const COMPACT_HEX_MAC_REGEX = /^[0-9A-Fa-f]{12}$/

export function isValidMacAddress(value: string): boolean {
  const trimmed = value.trim()
  return COLON_OR_DASH_MAC_REGEX.test(trimmed) || COMPACT_HEX_MAC_REGEX.test(trimmed)
}

export function normalizeMacAddress(value: string): string {
  const hex = value.replace(/[^0-9A-Fa-f]/g, '').toUpperCase()
  if (hex.length !== 12) return value.trim().toUpperCase()
  return hex.match(/.{2}/g)?.join(':') ?? value.trim().toUpperCase()
}
