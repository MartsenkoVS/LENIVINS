import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight, ArrowUpRight, Bot, CalendarDays, ChartNoAxesCombined, ChevronDown,
  CircleCheck, Clock3, Funnel, Minus, Plus, Sunset, UsersRound, X, Zap,
} from 'lucide-react'
import {
  bufferPercent, daily, funnels, growth, hoursNeeded, months, scenario, shiftHours,
  staffFive, staffPlan, staffSix, weekly, type Segment,
} from './model.ts'
import '@fontsource-variable/inter'
import './styles.css'

const format = (n: number, precision = 1) =>
  n.toLocaleString('ru-RU', { maximumFractionDigits: precision })

const sections = [
  ['overview', 'Обзор'], ['flow', 'Обращения'], ['funnel', 'Воронка'], ['team', 'Расчёт штата'],
]

function Header() {
  const [active, setActive] = useState('overview')
  useEffect(() => {
    const update = () => {
      const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
      const visible = sections.filter(([id]) => document.getElementById(id)!.getBoundingClientRect().top <= 110)
      const target = window.location.hash.slice(1)
      const atTarget = sections.some(([id]) => id === target && document.getElementById(id)!.getBoundingClientRect().top >= 0)
      setActive(bottom ? (atTarget ? target : 'team') : visible.at(-1)?.[0] ?? 'overview')
    }
    update()
    window.addEventListener('scroll', update)
    window.addEventListener('resize', update)
    window.addEventListener('hashchange', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      window.removeEventListener('hashchange', update)
    }
  }, [])

  return <header>
    <div className="wrap header-inner">
      <div className="brand"><img width="34" height="34" src="./nova.svg" alt="" />NovaSkill</div>
      <nav aria-label="Разделы отчёта">
        {sections.map(([id, label]) => <a href={'#' + id} key={id}
          aria-current={active === id ? 'location' : undefined}>{label}</a>)}
      </nav>
      <span className="dates"><CalendarDays size={17} />Июнь – август 2026</span>
    </div>
  </header>
}

function Overview() {
  const dialog = useRef<HTMLDialogElement>(null)
  return <section className="hero" id="overview">
    <h1>Свой отдел продаж — поэтапно</h1>
    <p>Начать с пилота своей команды и сохранить аутсорс на дни запусков.</p>
    <div className="highlights">
      <div><strong>{daily}</strong>смен<br />в день</div>
      <div><strong>{staffFive}</strong>человек<br />при 5/2</div>
      <div><strong>{staffPlan}</strong>человек<br />с резервом</div>
    </div>
    <button className="primary" onClick={() => dialog.current?.showModal()} aria-haspopup="dialog">
      Показать рекомендацию <ArrowRight size={18} />
    </button>
    <dialog ref={dialog} aria-labelledby="recommendation">
      <div className="heading">
        <h2 id="recommendation">Рекомендация</h2>
        <button className="icon-button" aria-label="Закрыть" onClick={() => dialog.current?.close()}><X /></button>
      </div>
      <h3>Запустить пилот своего отдела</h3>
      <p>С июня по август горячих заявок стало вдвое больше. Медиана первого касания — 8 ч 40 мин.
        За 15 минут ответ получают лишь 6%.</p>
      <ol>
        <li><b>Нанять {staffFive} человек при 5/2</b> и добавить ещё двоих в резерв.
          Сдвинуть часть смен на вечер. Горячие заявки брать первыми.</li>
        <li><b>Сохранить аутсорс.</b> На пике запуска даже {staffPlan} сотрудников может не хватить. Усилить команду на два дня.</li>
        <li><b>Сравнить команды</b> на похожих потоках по скорости ответа человека, долям ответов
          за 15 минут и 3 рабочих часа, конверсии в оплату за 14 дней, затратам и нагрузке.</li>
      </ol>
      <p className="decision">Расширять отдел, если ответы ускорятся без снижения конверсии и перерасхода бюджета.
        Для расчёта экономии нужны тарифы и зарплаты.</p>
    </dialog>
  </section>
}

function Switch({ label, options, value, onChange }: {
  label: string, options: string[], value: number, onChange: (value: number) => void,
}) {
  return <div role="group" aria-label={label} className="switch">
    {options.map((option, i) => <button key={option} aria-pressed={i === value}
      onClick={() => onChange(i)}>{option}</button>)}
  </div>
}

const segments: Segment[] = ['warm', 'hot']
const labels = { warm: 'Тёплые контакты', hot: 'Горячие заявки' }
const comparison = ['Первый месяц', 'Рост к июню', 'Рост к июлю']

function Flow() {
  const [month, setMonth] = useState(2)
  return <section id="flow" className="panel flow">
    <div className="heading">
      <h2><ChartNoAxesCombined />Поток обращений</h2>
      <Switch label="Месяц" options={months.map(m => m.name)} value={month} onChange={setMonth} />
    </div>
    <div className="flow-kpi" aria-live="polite">
      {segments.map(key => {
        const change = growth(key, month)
        return <div key={key}>
          <div className="series"><span className={key} />{labels[key]}</div>
          <div className="value">{months[month][key]}
            {change !== null && <span className="growth"><ArrowUpRight size={15} />+{format(change)}%</span>}
          </div>
        </div>
      })}
    </div>
    <div className="chart-caption">В среднем за день <span>{comparison[month]}</span></div>
    <div className="plot" role="img" aria-label={months.map(m =>
      `${m.name} — ${m.warm} тёплых контактов, ${m.hot} горячих заявок в день`).join('. ')}>
      {[200, 150, 100, 50, 0].map(tick => <div key={tick} className="tick"
        style={{ bottom: tick / 2 + '%' }}><span>{tick}</span></div>)}
      {months.map((m, i) => <div key={m.name} className={'pair' + (i === month ? ' selected' : '')}>
        {segments.map(key => <div key={key} className={'bar ' + key} style={{ height: m[key] / 2 + '%' }}>
          <span>{m[key]}</span>
        </div>)}
        <span className="month">{m.name}</span>
      </div>)}
    </div>
    <p className="note">С июня по август число тёплых контактов выросло на <b>{format(growth('warm', 2, 0)!)}%</b>,
      горячих заявок — на <b>{format(growth('hot', 2, 0)!)}%</b>.
      В августе на одну горячую заявку приходилось <b>{format(months[2].warm / months[2].hot)}</b> тёплого контакта.</p>
  </section>
}

function Track({ value, children }: {value: number, children: ReactNode}) {
  return <div className="track-row">
    <div>{children}<b>{value}%</b></div>
    <div className="track"><div style={{ width: value + '%' }} /></div>
  </div>
}

function Processing() {
  return <section className="panel processing">
    <div className="heading">
      <h2><Clock3 />Скорость обработки</h2>
      <span className="tag">Аутсорс</span>
    </div>
    <div className="median">Медиана первого касания</div>
    <div className="value">8 <small>ч</small> 40 <small>мин</small></div>
    <Track value={6}>Ответ за 15 минут</Track>
    <Track value={34}>Ответ за 3 рабочих часа</Track>
    <div className="alert"><Bot /><p>На <b>65% входящих сообщений</b> сначала отвечает только автоматика.
      Человек подключается позже или не подключается.</p></div>
    <details>
      <summary>Показатели подрядчика <ChevronDown size={18} /></summary>
      <dl>
        <div><dt>Менеджеров в штате</dt><dd>12</dd></div>
        <div><dt>В смене в среднем</dt><dd>9,2</dd></div>
      </dl>
      <h3>На менеджера за день</h3>
      <dl>
        <div><dt>Попытки звонков</dt><dd>96</dd></div>
        <div><dt>Сообщения</dt><dd>118</dd></div>
        <div><dt>На телефоне, включая гудки</dt><dd>128 мин</dd></div>
        <div><dt>Зафиксированная активность</dt><dd>6,2 ч</dd></div>
      </dl>
      <p className="note">Активность подрядчика и полезные часы в модели штата измеряются по-разному.</p>
    </details>
  </section>
}

function Peak() {
  return <section className="panel peak">
    <h2><Sunset />Пики нагрузки</h2>
    <div className="evening"><b>64%</b> контактов приходят с <b>18:30 до 22:30</b></div>
    <div className="distribution" />
    <div className="legend"><span>Вечером · 64%</span><span>В остальное время · 36%</span></div>
    <h3><Zap size={17} />Живой запуск</h3>
    <dl>
      <div><dt>Длительность пика</dt><dd>обычно 2 дня</dd></div>
      <div><dt>Новых контактов в день</dt><dd>в среднем 420</dd></div>
      <div><dt>Максимум контактов за день</dt><dd>690</dd></div>
      <div><dt>Максимум горячих заявок за день</dt><dd>86</dd></div>
    </dl>
    <p className="note">Часть смен стоит сдвинуть на вечер. На дни запуска понадобится отдельное усиление.</p>
  </section>
}

function Conversion() {
  const [choice, setChoice] = useState(0)
  const segment = segments[choice]
  const stages = [labels[segment], 'Начали диалог', 'Оформили заказ или внесли деньги', 'Полностью оплатили за 14 дней']
  return <section className="panel funnel" id="funnel">
    <div className="heading">
      <h2><Funnel />Воронка продаж</h2>
      <Switch label="Тип обращений" options={['Тёплые', 'Горячие']} value={choice} onChange={setChoice} />
    </div>
    <div className={segment} aria-live="polite">
      <p className="conversion-summary">До полной оплаты дошли <b>{funnels[segment][3]} из 100</b> {segment === 'warm' ? 'тёплых контактов' : 'горячих заявок'}.</p>
      {funnels[segment].map((v, i) => <Track key={i} value={v}>{stages[i]}</Track>)}
    </div>
    <p className="note">Все доли рассчитаны от исходных 100 обращений за весь период. Группы могут пересекаться.</p>
  </section>
}

function Staffing() {
  const [n, setN] = useState(daily)
  const { status, capacity, hours, delta, utilization } = scenario(n)
  return <section id="team" className="panel team">
    <h2><UsersRound />Расчёт штата</h2>
    <p>На текущий поток нужно {hoursNeeded} полезных часов в день. Один менеджер даёт {shiftHours} часов за смену.
      Расчёт одинаков для всех месяцев.</p>
    <div className="team-grid">
      <div className="calculator">
        <div className="heading">
          <label htmlFor="count">Менеджеров в смене</label>
          <div className="counter">
            <button disabled={n === 4} aria-label="Убрать менеджера" onClick={() => setN(n - 1)}><Minus /></button>
            <b>{n}</b>
            <button disabled={n === 12} aria-label="Добавить менеджера" onClick={() => setN(n + 1)}><Plus /></button>
          </div>
        </div>
        <input type="range" min="4" max="12" value={n} id="count" onChange={e => setN(e.target.valueAsNumber)}
          style={{ backgroundSize: (n - 4) / 8 * 100 + '% 6px' }} />
        <div className="limits"><span>4</span><span>12</span></div>
        <div aria-live="polite" aria-atomic="true">
          <div className="heading result">
            <strong>{format(hours)} ч <span>на человека</span></strong>
            <b className="status" data-status={status}>{status}</b>
          </div>
          <dl>
            <div><dt>Доступно за день</dt><dd>{capacity} ч</dd></div>
            <div><dt>Разница с потребностью</dt><dd>{delta > 0 ? '+' : '−'}{Math.abs(delta)} ч</dd></div>
            <div><dt>Загрузка</dt><dd>{format(utilization)}%</dd></div>
          </dl>
        </div>
      </div>
      <div className="plan">
        <h3>Минимум для работы без выходных</h3>
        <p>{hoursNeeded} / {shiftHours} ≈ {format(hoursNeeded / shiftHours, 2)}. Баланс — минимум {daily} целых смен в день.
          За неделю нужно {daily} × 7 = {weekly} смен.</p>
        <dl>
          <div><dt>6 смен в неделю <small>{weekly} / 6 ≈ {format(weekly / 6, 2)}</small></dt><dd>{staffSix} человек</dd></div>
          <div><dt>График 5/2 <small>{weekly} / 5 = {format(weekly / 5)}</small></dt><dd>{staffFive} человек</dd></div>
          <div><dt>5/2 с резервом <small>+{bufferPercent}% к базе</small></dt><dd>{staffPlan} человек</dd></div>
        </dl>
        <p className="note"><CircleCheck size={18} />Два дополнительных сотрудника — плановый запас на отпуска и болезни. На дни запуска оставляем подрядчика.</p>
      </div>
    </div>
  </section>
}

function App() {
  return <>
    <Header />
    <main className="wrap">
      <Overview />
      <div className="row"><Flow /><Processing /></div>
      <div className="row"><Conversion /><Peak /></div>
      <Staffing />
    </main>
    <footer className="wrap">NovaSkill · Июнь – август 2026 <span>Условные данные CRM, телефонии и платформы курса</span></footer>
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
