import { en, type StringKey } from './en'
import { tr } from './tr'
import type { UiLang } from '../db/types'

const dicts: Record<UiLang, Record<StringKey, string>> = { en, tr }

export type TFn = (key: StringKey, vars?: Record<string, string | number>) => string

export function makeT(lang: UiLang): TFn {
  const d = dicts[lang] ?? en
  return (key, vars) => {
    let s = d[key] ?? en[key] ?? key
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v))
    return s
  }
}

export type { StringKey }
