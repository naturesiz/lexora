import { Award, Briefcase, Coffee, Cpu, FlaskConical, Globe, GraduationCap, Landmark, Plane, SpellCheck } from 'lucide-react'
import type { Category } from '../content/schema'

const ICONS = {
  general: Globe, daily: Coffee, academic: GraduationCap, business: Briefcase, travel: Plane,
  technology: Cpu, science: FlaskConical, ielts: Award, toefl: Landmark, grammar: SpellCheck,
} satisfies Record<Category, unknown>

export function CategoryIcon({ category }: { category: Category }) {
  const Icon = ICONS[category]
  return <Icon aria-hidden />
}
