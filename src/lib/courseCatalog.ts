export const SANSKRIT_BATCHES = [
  'Sanskrit Foundation',
  'Sanskrit Grammar Mastery',
  'Sanskrit Literature & Exam',
] 

export const SANSKRIT_SUBJECTS = [
  'Sanskrit',
  'Sanskrit Grammar',
  'Sanskrit Literature',
]

export const SANSKRIT_BATCH_FEES: Record<string, number> = {
  'Sanskrit Foundation': 99,
  'Sanskrit Grammar Mastery': 199,
  'Sanskrit Literature & Exam': 249,
}

export function getBatchOptions(value: unknown) {
  if (!Array.isArray(value)) return SANSKRIT_BATCHES.map((name) => ({ name, fee: SANSKRIT_BATCH_FEES[name] }))
  const batches = value
    .filter((item): item is { name: unknown; fee: unknown } => Boolean(item) && typeof item === 'object')
    .map((item) => ({ name: String(item.name || '').trim(), fee: Number(item.fee) }))
    .filter((item) => item.name && Number.isFinite(item.fee) && item.fee >= 0)
  return batches.length ? batches : SANSKRIT_BATCHES.map((name) => ({ name, fee: SANSKRIT_BATCH_FEES[name] }))
}
