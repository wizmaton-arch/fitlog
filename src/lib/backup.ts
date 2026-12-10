import { db, setKV, TABLES } from '../db'
import { decryptJSON, encryptJSON } from './crypto'
import { today } from './date'

type Dump = { app: 'fitlog'; exportedAt: number; tables: Record<string, unknown[]> }

export async function exportBackup(password: string): Promise<void> {
  const tables: Record<string, unknown[]> = {}
  for (const t of TABLES) tables[t] = await db.table(t).toArray()
  const dump: Dump = { app: 'fitlog', exportedAt: Date.now(), tables }
  const text = await encryptJSON(dump, password)
  const blob = new Blob([text], { type: 'application/octet-stream' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `fitlog-backup-${today()}.fitlog`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  await setKV('lastBackup', Date.now())
}

export async function importBackup(file: File, password: string): Promise<void> {
  const dump = await decryptJSON<Dump>(await file.text(), password)
  if (dump.app !== 'fitlog' || !dump.tables) throw new Error('Isi backup tidak valid.')
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      await db.table(t).clear()
      if (dump.tables[t]?.length) await db.table(t).bulkAdd(dump.tables[t])
    }
  })
}
