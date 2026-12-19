import { DEFAULT_SETTINGS } from '../domain/slots.js'

// Real data in Supabase. Same interface as memoryRepo: load, insert, update, remove, saveSettings.
// Row Level Security makes every query return only the signed-in user's rows,
// and user_id defaults to auth.uid() on insert.

// Tables are prefixed because the Supabase project is shared with other apps.
export const TABLES = {
  meds: 'med_medications',
  logs: 'med_dose_logs',
  adjustments: 'med_count_adjustments',
  settings: 'med_settings',
}

const PAGE = 1000 // Supabase returns at most 1000 rows per request

function unwrap({ data, error }) {
  if (error) throw error
  return data
}

// Postgres "time" columns come back as 'HH:MM:SS'; the app uses 'HH:MM'.
const hhmm = (t) => (t ? t.slice(0, 5) : t)

export function createSupabaseRepo(client) {
  async function fetchAll(table, order) {
    const rows = []
    for (let from = 0; ; from += PAGE) {
      const page = unwrap(await client.from(table).select('*').order(order).order('id').range(from, from + PAGE - 1))
      rows.push(...page)
      if (page.length < PAGE) return rows
    }
  }

  return {
    mode: 'supabase',

    async load() {
      const [meds, logs, adjustments, settingsRows] = await Promise.all([
        fetchAll(TABLES.meds, 'created_at'),
        fetchAll(TABLES.logs, 'taken_at'),
        fetchAll(TABLES.adjustments, 'at'),
        client.from(TABLES.settings).select('*').then(unwrap),
      ])
      const s = settingsRows[0]
      // No settings row yet means the defaults (one is saved the first time you change them).
      const settings = s
        ? { morning: hhmm(s.morning), midday: hhmm(s.midday), evening: hhmm(s.evening), bedtime: hhmm(s.bedtime), low_days: s.low_days }
        : { ...DEFAULT_SETTINGS }
      return { meds, logs, adjustments, settings }
    },

    async insert(table, row) {
      return unwrap(await client.from(TABLES[table]).insert(row).select().single())
    },

    async update(table, id, patch) {
      return unwrap(await client.from(TABLES[table]).update(patch).eq('id', id).select().single())
    },

    async remove(table, id) {
      unwrap(await client.from(TABLES[table]).delete().eq('id', id))
    },

    // One settings row per user, keyed by user_id (filled in by the database default).
    async saveSettings(settings) {
      const { data } = await client.auth.getUser()
      unwrap(await client.from(TABLES.settings).upsert({ user_id: data.user.id, ...settings }, { onConflict: 'user_id' }))
      return settings
    },
  }
}
