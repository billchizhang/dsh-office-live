// Changed in 2026 by the fork billchizhang/dsh-office-live
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { Runtime } from '../host/runtime.js'
import { probe } from './probe.mjs'
import { desktopProfile } from './desktop.mjs'
import { say } from '../host/texts.js'
import { explainFaults, language } from './language.mjs'

explainFaults()
const profile = join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'profiles', 'desktop')
try {
  const manifest = JSON.parse((await readFile(join(profile, 'package.json'), 'utf8')).replace(/^\uFEFF/, ''))
  const { needsHost, enabled } = desktopProfile(manifest)
  console.log(say(language, 'check.found'), say(language, enabled ? 'check.enabled' : 'check.disabled'))
  if (needsHost) console.warn(say(language, 'check.host'))
} catch {
  console.warn(say(language, 'check.none'))
}
await probe(new Runtime())
