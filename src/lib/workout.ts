import type { SetEntry, Workout, WorkoutExercise } from '../db'

/** Estimasi 1RM (rumus Epley). */
export const e1rm = (s: SetEntry) => (s.weight && s.reps ? s.weight * (1 + s.reps / 30) : 0)

export function exKey(e: WorkoutExercise) {
  return e.exerciseId ?? 'custom:' + e.name.toLowerCase().trim()
}

export function summarizeSets(e: WorkoutExercise): string {
  const sets = e.sets.filter((s) => s.reps || s.seconds || s.weight)
  if (!sets.length) return '-'
  return sets
    .map((s) => (e.timed ? `${s.seconds ?? 0}d` : `${s.reps ?? 0}${s.weight ? '×' + s.weight + 'kg' : ''}`))
    .join(', ')
}

export function volume(w: Workout) {
  return w.exercises.reduce((sum, e) => sum + e.sets.reduce((s, x) => s + (x.reps ?? 0) * (x.weight ?? 0), 0), 0)
}

export interface ExerciseHistory {
  date: string
  workoutId: number
  ex: WorkoutExercise
}

export function historyFor(workouts: Workout[], key: string): ExerciseHistory[] {
  const out: ExerciseHistory[] = []
  for (const w of workouts) for (const e of w.exercises) if (exKey(e) === key) out.push({ date: w.date, workoutId: w.id!, ex: e })
  return out.sort((a, b) => b.date.localeCompare(a.date))
}

export function personalRecords(hist: ExerciseHistory[]) {
  let maxWeight = 0, maxReps = 0, best1rm = 0, maxSeconds = 0
  for (const h of hist)
    for (const s of h.ex.sets) {
      maxWeight = Math.max(maxWeight, s.weight ?? 0)
      maxReps = Math.max(maxReps, s.reps ?? 0)
      maxSeconds = Math.max(maxSeconds, s.seconds ?? 0)
      best1rm = Math.max(best1rm, e1rm(s))
    }
  return { maxWeight, maxReps, best1rm: Math.round(best1rm * 10) / 10, maxSeconds }
}
