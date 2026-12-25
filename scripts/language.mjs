// A command speaks the language of the system: Chinese for each form of Chinese, and English for everything else.
import { Fault, languageOf, say } from '../host/texts.js'

const env = process.env
export const language = languageOf(env.DSH_OFFICE_LANG || env.LC_ALL || env.LC_MESSAGES || env.LANG ||
  Intl.DateTimeFormat().resolvedOptions().locale)

export const failed = error => say(language, 'error.other', { reason: error })

// A known fault stops a command with one sentence. Every other error still shows its place in the code.
export function explainFaults() {
  process.on('uncaughtException', error => {
    console.error(error instanceof Fault ? failed(error) : error)
    process.exit(1)
  })
}
