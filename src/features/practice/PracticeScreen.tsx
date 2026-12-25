import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { Art } from '../../components/art'
import { content } from '../../content/study'
import { CEFR_LEVELS } from '../../content/constants'
import { PageHeader, LevelBadge } from '../../components/ui'
import { useLang, useProfile, useT } from '../../state/hooks'

export default function PracticeScreen() {
  const t = useT()
  const p = useProfile()
  const lang = useLang()
  const modules = [
    { art: 'exam', to: '/practice/exam', title: t('practice.exam'), sub: t('practice.examSub') },
    { art: 'mistakes', to: '/practice/mistakes', title: t('practice.mistakes'), sub: t('practice.mistakesSub') },
    { art: 'radar', to: '/practice/radar', title: t('practice.radar'), sub: t('practice.radarSub') },
    { art: 'map', to: '/practice/map', title: t('practice.map'), sub: t('practice.mapSub') },
    { art: 'stories', to: '/practice/stories', title: t('practice.stories'), sub: t('practice.storiesSub') },
    { art: 'sim', to: '/practice/sim', title: t('practice.sim'), sub: t('practice.simSub') },
  ] as const
  const skills = [
    { art: 'grammar', title: t('practice.grammar') },
    { art: 'reading', title: t('practice.reading') },
    { art: 'listening', title: t('practice.listening') },
  ] as const
  return (
    <div className="page rise-in">
      <PageHeader title={t('practice.title')} subtitle={t('practice.subtitle')} />
      <div className="poster-grid">
        {skills.map(({ art, title }) => (
          <Link key={art} to={`/session/quiz?preset=skill&skill=${art}`} className="card card-interactive card-art poster">
            <Art name={art} />
            <div className="card-body"><div className="row-between"><strong>{title}</strong><LevelBadge level={p.level[art]} /></div></div>
          </Link>
        ))}
        {modules.map(({ art, to, title, sub }) => (
          <Link key={to} to={to} className="card card-interactive card-art poster">
            <Art name={art} />
            <div className="card-body">
              <strong>{title}</strong>
              <span className="muted" style={{ fontSize: 'var(--text-sm)' }}>{sub}</span>
            </div>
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
