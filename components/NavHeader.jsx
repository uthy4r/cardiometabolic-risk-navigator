'use client';

export default function NavHeader({ view, onNavigate, onReset, resetting }) {
  return (
    <>
      <header className="app-header">
        <div className="app-header__title">
          <h1>Cardiometabolic Risk Navigator</h1>
          <span className="app-header__subtitle">Prototype — SRHIN pilot demo, Oyo State</span>
        </div>
        <nav className="app-nav">
          <button
            type="button"
            className={`app-nav__btn${view === 'dashboard' ? ' is-active' : ''}`}
            onClick={() => onNavigate('dashboard')}
          >
            CHW Dashboard
          </button>
          <button
            type="button"
            className={`app-nav__btn${view === 'intake' ? ' is-active' : ''}`}
            onClick={() => onNavigate('intake')}
          >
            Patient Chat Intake
          </button>
        </nav>
      </header>

      <div className="demo-banner">
        <span>
          <strong>Demo prototype</strong> — all data is mock/seeded, stored in a real Postgres database. No real
          patient information should ever be entered here.
        </span>
        <button type="button" className="btn btn--ghost btn--small" onClick={onReset} disabled={resetting}>
          {resetting ? 'Resetting…' : 'Reset demo data'}
        </button>
      </div>
    </>
  );
}
