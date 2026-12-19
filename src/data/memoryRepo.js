// Demo mode: everything lives in memory and resets on reload.
// Same interface as the Supabase repo: load, insert, update, remove, saveSettings.
const copy = (value) => JSON.parse(JSON.stringify(value))

export function createMemoryRepo(data) {
  const db = copy(data)
  let nextId = 1

  return {
    mode: 'demo',

    async load() {
      return copy(db)
    },

    async insert(table, row) {
      const saved = { id: `${table}-new-${nextId++}`, user_id: 'demo', created_at: new Date().toISOString(), ...row }
      db[table].push(copy(saved))
      return copy(saved)
    },

    async update(table, id, patch) {
      const row = db[table].find((r) => r.id === id)
      Object.assign(row, copy(patch))
      return copy(row)
    },

    async remove(table, id) {
      db[table] = db[table].filter((r) => r.id !== id)
    },

    async saveSettings(settings) {
      db.settings = copy(settings)
      return copy(settings)
    },
  }
}
