export function examResult(total: number, answers: readonly boolean[]) {
  const correct = answers.filter(Boolean).length
  return {
    total, correct, answered: answers.length, blank: total - answers.length,
    wrong: answers.length - correct, score: total ? Math.round(100 * correct / total) : null,
  }
}

export function expired(deadline: number | null, now: number) {
  return deadline !== null && now >= deadline
}
