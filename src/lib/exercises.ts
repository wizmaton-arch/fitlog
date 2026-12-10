export interface Exercise {
  id: string
  name: string
  cat: string
  eq: string | null
  lvl: string
  force: string | null
  mech: string | null
  pm: string[]
  sm: string[]
  ins: string[]
  img: string[]
}

let cache: Promise<Exercise[]> | null = null
export function loadExercises(): Promise<Exercise[]> {
  cache ??= import('../data/exercises.json').then((m) => m.default as Exercise[])
  return cache
}

export const imgUrl = (file: string) => `${import.meta.env.BASE_URL}ex/${file}`

export const MUSCLES: Record<string, string> = {
  abdominals: 'Perut',
  abductors: 'Paha luar (abduktor)',
  adductors: 'Paha dalam (adduktor)',
  biceps: 'Bisep',
  calves: 'Betis',
  chest: 'Dada',
  forearms: 'Lengan bawah',
  glutes: 'Bokong',
  hamstrings: 'Paha belakang',
  lats: 'Punggung samping (lats)',
  'lower back': 'Punggung bawah',
  'middle back': 'Punggung tengah',
  neck: 'Leher',
  quadriceps: 'Paha depan',
  shoulders: 'Bahu',
  traps: 'Trapezius',
  triceps: 'Trisep',
}
export const EQUIPMENT: Record<string, string> = {
  'body only': 'Tanpa alat (bodyweight)',
  barbell: 'Barbel',
  dumbbell: 'Dumbel',
  cable: 'Kabel',
  machine: 'Mesin',
  kettlebells: 'Kettlebell',
  bands: 'Resistance band',
  'medicine ball': 'Medicine ball',
  'exercise ball': 'Gym ball',
  'foam roll': 'Foam roller',
  'e-z curl bar': 'EZ bar',
  other: 'Lainnya',
}
export const CATEGORIES: Record<string, string> = {
  strength: 'Kekuatan',
  stretching: 'Peregangan',
  plyometrics: 'Plyometrik',
  powerlifting: 'Powerlifting',
  'olympic weightlifting': 'Angkat besi olimpiade',
  strongman: 'Strongman',
  cardio: 'Kardio',
}
export const LEVELS: Record<string, string> = { beginner: 'Pemula', intermediate: 'Menengah', expert: 'Mahir' }
export const FORCE: Record<string, string> = { push: 'Dorong', pull: 'Tarik', static: 'Statis' }
export const MECH: Record<string, string> = { compound: 'Compound (multi-sendi)', isolation: 'Isolasi' }

export const label = (map: Record<string, string>, v: string | null | undefined) => (v ? map[v] ?? v : '-')
