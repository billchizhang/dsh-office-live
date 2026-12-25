// Finds the texts for a user. Each file in texts/ is the dictionary of one language and has its name.
import { readdirSync } from 'node:fs'

const folder = new URL('./texts/', import.meta.url)
const dictionaries = {}
for (const file of readdirSync(folder).filter(file => file.endsWith('.js'))) {
  dictionaries[file.slice(0, -3)] = (await import(new URL(file, folder))).default
}

export const languages = Object.keys(dictionaries)

// `zh-CN`, `zh_TW.UTF-8` and `zh` are all Chinese. A language with no dictionary is English.
export function languageOf(value) {
  const language = /^[a-z]+/i.exec(value || '')?.[0].toLowerCase()
  return Object.hasOwn(dictionaries, language) ? language : 'en'
}

export function say(language, key, values = {}) {
  const text = dictionaries[language]?.[key] ?? dictionaries.en[key] ?? key
  return text.replace(/\{(\w+)\}/g, (all, name) => {
    if (!Object.hasOwn(values, name)) return all
    const value = values[name]
    return value instanceof Fault ? say(language, value.key, value.values) : value instanceof Error ? value.message : String(value)
  })
}

export function count(language, key, number, values) {
  return say(language, key + (number === 1 ? '.one' : '.other'), { ...values, count: number })
}

// The message is for the agent and for a log. A user gets the text from `explain`.
export class Fault extends Error {
  constructor(key, values, options) {
    super(say('en', key, values), options)
    this.key = key
    this.values = values
  }
}

export function explain(error, language) {
  return error instanceof Fault ? say(language, error.key, error.values) : say(language, 'error.other', { reason: error })
}
