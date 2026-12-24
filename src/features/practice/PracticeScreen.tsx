import { Link } from 'react-router-dom'
import { BookText, ChevronRight, ClipboardCheck, Headphones, Map, MessagesSquare, Radar, Target, Wrench, Newspaper } from 'lucide-react'
import { content } from '../../content/study'
import { CEFR_LEVELS } from '../../content/schema'
import { PageHeader, LevelBadge } from '../../components/ui'
import { useLang, useProfile, useT } from '../../state/hooks'

export default function PracticeScreen() {
  const t = useT()
  const p = useProfile()
  const lang = useLang()
  const modules = [
    { to: '/practice/exam', icon: ClipboardCheck, title: t('practice.exam'), sub: t('practice.examSub') },
    { to: '/practice/mistakes', icon: Wrench, title: t('practice.mistakes'), sub: t('practice.mistakesSub') },
    { to: '/practice/radar', icon: Radar, title: t('practice.radar'), sub: t('practice.radarSub') },
    { to: '/practice/map', icon: Map, title: t('practice.map'), sub: t('practice.mapSub') },
    { to: '/practice/stories', icon: BookText, title: t('practice.stories'), sub: t('practice.storiesSub') },
    { to: '/practice/sim', icon: MessagesSquare, title: t('practice.sim'), sub: t('practice.simSub') },
  ]
  const skills = [
    { to: '/session/quiz?preset=skill&skill=grammar', icon: Target, title: t('practice.grammar'), color: 'var(--c-grammar)', level: p.level.grammar },
    { to: '/session/quiz?preset=skill&skill=reading', icon: Newspaper, title: t('practice.reading'), color: 'var(--c-reading)', level: p.level.reading },
    { to: '/session/quiz?preset=skill&skill=listening', icon: Headphones, title: t('practice.listening'), color: 'var(--c-listening)', level: p.level.listening },
  ]
  return (
    <div className="page rise-in">
      <PageHeader title={t('practice.title')} subtitle={t('practice.subtitle')} />
      <div className="grid grid-3">
        {skills.map(({ to, icon: Icon, title, color, level }) => (
          <Link key={to} to={to} className="card card-interactive row">
            <span className="avatar" style={{ width: 40, height: 40, background: `color-mix(in srgb, ${color} 14%, var(--c-surface))`, color }}><Icon size={19} strokeWidth={1.8} /></span>
            <strong className="grow">{title}</strong>
            <LevelBadge level={level} />
          </Link>
        ))}
      </div>
      <div className="grid grid-2">
        {modules.map(({ to, icon: Icon, title, sub }) => (
          <Link key={to} to={to} className="card card-interactive row" style={{ alignItems: 'flex-start', gap: 'var(--space-4)' }}>
            <Icon size={22} strokeWidth={1.6} style={{ marginTop: 2 }} />
            <div className="grow stack-sm" style={{ gap: 2 }}>
              <strong>{title}</strong>
              <span className="muted" style={{ fontSize: 'var(--text-sm)' }}>{sub}</span>
            </div>
            <ChevronRight size={18} className="subtle" />
          </Link>
        ))}
      </div>
      <section className="card">
        <div className="section-head"><h2 className="section-title">{t('cat.grammar')}</h2></div>
        <div className="list">
          {CEFR_LEVELS.flatMap((l) => content.grammarTopics.filter((g) => g.level === l)).map((g) => (
            <Link key={g.id} to={`/session/quiz?preset=topic&topic=${g.id}`} className="list-row list-row-link">
              <LevelBadge level={g.level} />
              <span className="grow">
                {g.title}
                {lang === 'tr' && <span className="subtle" style={{ display: 'block', fontSize: 'var(--text-xs)' }}>{g.titleTr}</span>}
              </span>
              <span className="subtle" style={{ fontSize: 'var(--text-xs)' }}>{content.grammarItems.filter((i) => i.topic === g.id).length}</span>
              <ChevronRight size={16} className="subtle" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
