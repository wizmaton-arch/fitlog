import { useLiveQuery } from 'dexie-react-hooks'
import { db, DEFAULT_HABIT_GOALS, type HabitGoals, type Profile } from '../db'
import { computeTargets, type Targets } from './nutrition'

export function useKV<T>(key: string): T | undefined {
  return useLiveQuery(async () => (await db.kv.get(key))?.value as T | undefined, [key])
}

/** Berat terbaru (atau undefined bila belum ada data). */
export function useLatestWeight(): number | undefined {
  return useLiveQuery(async () => (await db.weights.orderBy('date').last())?.kg, [])
}

export function useTargets(): { profile?: Profile; targets?: Targets; loading: boolean } {
  const data = useLiveQuery(async () => {
    const profile = (await db.kv.get('profile'))?.value as Profile | undefined
    const w = (await db.weights.orderBy('date').last())?.kg
    return { profile, weight: w }
  }, [])
  if (!data) return { loading: true }
  const { profile, weight } = data
  if (!profile || !weight) return { profile, loading: false }
  return { profile, targets: computeTargets(profile, weight), loading: false }
}

export function useHabitGoals(): HabitGoals {
  return { ...DEFAULT_HABIT_GOALS, ...(useKV<Partial<HabitGoals>>('habitGoals') ?? {}) }
}
