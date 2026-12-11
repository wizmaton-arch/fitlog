import Dexie, { type EntityTable } from 'dexie'
import { seedFoods } from './data/foods'

export type Meal = 'sarapan' | 'siang' | 'malam' | 'camilan'
export const MEALS: { id: Meal; label: string }[] = [
  { id: 'sarapan', label: 'Sarapan' },
  { id: 'siang', label: 'Makan siang' },
  { id: 'malam', label: 'Makan malam' },
  { id: 'camilan', label: 'Camilan' },
]

export interface Serving { label: string; grams: number }

/** Nilai gizi selalu per 100 g. */
export interface Food {
  id?: number
  name: string
  brand?: string
  kcal: number
  protein: number
  carbs: number
  fat: number
  servings: Serving[]
  source: 'tkpi' | 'custom' | 'off' | 'ai'
  barcode?: string
  favorite: 0 | 1
  uses: number
}

export interface FoodLog {
  id?: number
  date: string
  meal: Meal
  foodId?: number
  name: string
  grams?: number
  amountLabel?: string
  kcal: number
  protein: number
  carbs: number
  fat: number
  createdAt: number
}

export interface SetEntry { reps?: number; weight?: number; seconds?: number }
export interface WorkoutExercise { exerciseId?: string; name: string; timed?: boolean; sets: SetEntry[] }
export interface Workout {
  id?: number
  date: string
  title: string
  durationMin?: number
  notes?: string
  exercises: WorkoutExercise[]
  createdAt: number
}

export interface WeightEntry { date: string; kg: number }
export interface Habit { date: string; waterMl?: number; steps?: number; sleepHours?: number }
export interface Fast { id?: number; start: number; end?: number; targetHours: number }
export interface KV { key: string; value: unknown }
export interface Translation { id: string; instructions: string[] }

export const db = new Dexie('fitlog') as Dexie & {
  foods: EntityTable<Food, 'id'>
  foodLogs: EntityTable<FoodLog, 'id'>
  workouts: EntityTable<Workout, 'id'>
  weights: EntityTable<WeightEntry, 'date'>
  habits: EntityTable<Habit, 'date'>
  fasts: EntityTable<Fast, 'id'>
  kv: EntityTable<KV, 'key'>
  translations: EntityTable<Translation, 'id'>
}

db.version(1).stores({
  foods: '++id, name, barcode, source, favorite, uses',
  foodLogs: '++id, date, foodId',
  workouts: '++id, date',
  weights: 'date',
  habits: 'date',
  fasts: '++id, start, end',
  kv: 'key',
  translations: 'id',
})

// v2: tambah makanan bawaan baru ke database yang sudah ada (data pengguna tidak disentuh;
// makanan dengan nama yang sama dilewati).
db.version(2)
  .stores({ foods: '++id, name, barcode, source, favorite, uses', foodLogs: '++id, date, foodId, createdAt' })
  .upgrade(async (tx) => {
    const t = tx.table('foods')
    // Makanan bawaan yang namanya diperjelas di v2.
    const renamed: Record<string, string> = { 'Teh manis': 'Teh manis / es teh manis', 'Teh tawar': 'Teh tawar / es teh tawar' }
    await t.where('source').equals('tkpi').modify((f: Food) => {
      if (renamed[f.name]) f.name = renamed[f.name]
    })
    const have = new Set((await t.toArray()).map((f: Food) => f.name.toLowerCase()))
    await t.bulkAdd(seedFoods.filter((f) => !have.has(f.name.toLowerCase())))
  })

db.on('populate', (tx) => {
  tx.table('foods').bulkAdd(seedFoods)
})

export const TABLES = ['foods', 'foodLogs', 'workouts', 'weights', 'habits', 'fasts', 'kv', 'translations'] as const

// ---------- Pengaturan (key-value) ----------

export type Sex = 'pria' | 'wanita'
export interface Profile {
  sex: Sex
  birthYear: number
  heightCm: number
  goalWeight: number
  activity: number
  ratePerWeek: number
  manual?: { kcal: number; protein: number; carbs: number; fat: number }
}
export interface HabitGoals { waterMl: number; steps: number; sleepHours: number }
export interface GeminiSettings { key: string; model: string }
export interface PinSettings { salt: string; hash: string }

export const DEFAULT_HABIT_GOALS: HabitGoals = { waterMl: 2500, steps: 8000, sleepHours: 7 }
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite'
/** Model lama yang sudah ditutup Google untuk pengguna baru: otomatis diganti ke default. */
export const RETIRED_GEMINI_MODELS = ['gemini-2.5-flash']

export async function getKV<T>(key: string): Promise<T | undefined> {
  return (await db.kv.get(key))?.value as T | undefined
}
export function setKV(key: string, value: unknown) {
  return db.kv.put({ key, value })
}
