import type { UiLang } from '../../db/types'
import type { PlanId } from '../../engine/teachingTrial'
import { plansEn } from '../../i18n/teaching/plans.en'
import { plansTr } from '../../i18n/teaching/plans.tr'

export function planText(id: PlanId, lang: UiLang) {
  return (lang === 'tr' ? plansTr : plansEn)[id]
}
