import { defaultRailway, normalize, record, tileCount, type Railway } from '../rail/model.ts'

const kind = 'new-year-railway'
const key = kind + '/draft/v1'

export function packProject(railway: Railway) {
  return JSON.stringify({ kind, version: 1, railway: normalize(railway) }, null, 2) + '\n'
}

export function unpackProject(source: string) {
  const project = record(JSON.parse(source))
  const settings = record(project.railway)
  if (project.kind !== kind || project.version !== 1 || typeof settings.title !== 'string' || !settings.title.trim() ||
    !Array.isArray(settings.tiles) || settings.tiles.length !== tileCount || !Array.isArray(settings.stops)) {
    throw new Error('Choose a New Year Railway Studio project JSON file.')
  }
  return normalize(settings)
}

export function readDraft() {
  try {
    const saved = localStorage.getItem(key)
    if (saved) return unpackProject(saved)
  } catch {
    return defaultRailway
  }
  return defaultRailway
}

export function saveDraft(railway: Railway) {
  try { localStorage.setItem(key, packProject(railway)) } catch { /* The editor can work without browser storage. */ }
}
