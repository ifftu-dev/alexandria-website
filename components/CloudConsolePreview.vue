<template>
  <div class="console" aria-label="Alexandria Cloud inbox preview">
    <aside class="rail">
      <div class="brand">
        <span class="mark" aria-hidden="true">
          <svg viewBox="0 0 40 40" fill="none">
            <path d="M9 29.5V11.25L20 6l11 5.25V29.5L20 35 9 29.5Z" stroke="currentColor" stroke-width="2.2" />
            <path d="M14.5 26.5V14.75L20 12l5.5 2.75V26.5L20 29.25 14.5 26.5Z" stroke="currentColor" stroke-width="2.2" />
          </svg>
        </span>
        <span><b>Alexandria</b><small>Cloud</small></span>
      </div>

      <button class="tenant" type="button">
        <span class="tenant-avatar">AC</span>
        <span><b>Acme Corp</b><small>Hiring workspace</small></span>
        <span aria-hidden="true">⌄</span>
      </button>

      <nav aria-label="Console preview navigation">
        <a class="nav-item active" href="#cloud-workflow"><span aria-hidden="true">⌁</span>Inbox<b>4</b></a>
        <a class="nav-item" href="#cloud-workflow"><span aria-hidden="true">✓</span>Reviews<b>4</b></a>
        <a class="nav-item" href="#cloud-workflow"><span aria-hidden="true">▦</span>Programs</a>
        <a class="nav-item" href="#cloud-workflow"><span aria-hidden="true">◌</span>People</a>
        <a class="nav-item" href="#cloud-workflow"><span aria-hidden="true">◇</span>Talent</a>
        <a class="nav-item" href="#cloud-workflow"><span aria-hidden="true">↗</span>Operations</a>
      </nav>

      <div class="rail-foot">
        <span class="avatar">PN</span>
        <span><b>Priya Nair</b><small>Program manager</small></span>
      </div>
    </aside>

    <main class="workspace">
      <header class="mobile-bar">
        <span class="mark" aria-hidden="true">
          <svg viewBox="0 0 40 40" fill="none">
            <path d="M9 29.5V11.25L20 6l11 5.25V29.5L20 35 9 29.5Z" stroke="currentColor" stroke-width="2.2" />
            <path d="M14.5 26.5V14.75L20 12l5.5 2.75V26.5L20 29.25 14.5 26.5Z" stroke="currentColor" stroke-width="2.2" />
          </svg>
        </span>
        <b>Alexandria Cloud</b>
        <span class="mobile-count">4</span>
      </header>

      <div class="work-head">
        <div>
          <p class="overline">Work inbox</p>
          <h2>What needs attention</h2>
          <p>Exceptions first. Routine work stays out of the way.</p>
        </div>
        <a href="#cloud-workflow">Open operations <span aria-hidden="true">→</span></a>
      </div>

      <section class="tasks" aria-label="Items needing review">
        <article class="task">
          <span class="task-icon warn" aria-hidden="true">!</span>
          <div class="task-copy">
            <div><span class="badge warn">Review due</span><small>18 min ago</small></div>
            <h3>Verify Amara Okafor’s skill evidence</h3>
            <p>Industrial safety · Practical assessment · 3 evidence items</p>
          </div>
          <button type="button">Review <span aria-hidden="true">→</span></button>
        </article>
        <article class="task">
          <span class="task-icon indigo" aria-hidden="true">↗</span>
          <div class="task-copy">
            <div><span class="badge indigo">Consent received</span><small>1 hr ago</small></div>
            <h3>Candidate shared a verified credential</h3>
            <p>Welding · Pipe 6G · Apply · independently verifiable</p>
          </div>
          <button type="button">Inspect <span aria-hidden="true">→</span></button>
        </article>
        <article class="task quiet-task">
          <span class="task-icon ok" aria-hidden="true">✓</span>
          <div class="task-copy">
            <div><span class="badge ok">Ready to issue</span><small>Yesterday</small></div>
            <h3>14 program results cleared verification</h3>
            <p>All signatures valid · Integrity checks attached</p>
          </div>
          <button type="button">Issue <span aria-hidden="true">→</span></button>
        </article>
      </section>

      <section class="summary" aria-label="Program summary">
        <div><small>People</small><b>20</b><span>Active this cycle</span></div>
        <div><small>Recorded</small><b>14</b><span>Evidence complete</span></div>
        <div><small>Awaiting review</small><b>4</b><span>Needs a decision</span></div>
        <div class="audit"><span aria-hidden="true">✓</span><p><b>Audit trail intact</b><small>Every decision has its source evidence.</small></p></div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.console {
  --cloud-indigo: 79 70 229;
  --cloud-ink: 18 27 57;
  --cloud-muted: 92 101 127;
  --cloud-border: 225 229 240;
  display: grid;
  grid-template-columns: 216px minmax(0, 1fr);
  min-height: 610px;
  overflow: hidden;
  border: 1px solid rgb(var(--cloud-border));
  border-radius: 16px;
  background:
    radial-gradient(circle at 68% 3%, rgb(219 216 255 / 0.5), transparent 30%),
    radial-gradient(circle at 100% 80%, rgb(218 242 238 / 0.45), transparent 28%),
    #f8f9fd;
  color: rgb(var(--cloud-ink));
  box-shadow: 0 30px 80px -36px rgb(15 27 61 / 0.42);
  font-family: var(--font-sans);
  text-align: left;
}
.rail {
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding: 22px 14px 16px;
  border-inline-end: 1px solid rgb(var(--cloud-border));
  background: rgb(255 255 255 / 0.82);
  backdrop-filter: blur(18px);
}
.brand { display: flex; align-items: center; gap: 10px; padding: 0 8px; }
.mark { display: grid; place-items: center; width: 30px; height: 30px; color: rgb(var(--cloud-indigo)); }
.mark svg { width: 100%; height: 100%; }
.brand > span:last-child { display: grid; line-height: 1.1; }
.brand b { font-size: 13px; letter-spacing: -0.01em; }
.brand small { margin-top: 3px; color: rgb(var(--cloud-muted)); font-size: 10px; }
.tenant {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 9px;
  border: 1px solid rgb(var(--cloud-border));
  border-radius: 10px;
  background: #fff;
  color: inherit;
  text-align: left;
}
.tenant-avatar, .avatar {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: rgb(var(--cloud-indigo) / 0.1);
  color: rgb(var(--cloud-indigo));
  font-size: 9px;
  font-weight: 750;
}
.tenant > span:nth-child(2), .rail-foot > span:nth-child(2) { display: grid; min-width: 0; }
.tenant b, .rail-foot b { overflow: hidden; font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
.tenant small, .rail-foot small { color: rgb(var(--cloud-muted)); font-size: 8px; }
nav { display: grid; gap: 4px; }
.nav-item {
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr) auto;
  align-items: center;
  gap: 7px;
  min-height: 36px;
  padding: 0 10px;
  border-radius: 8px;
  color: rgb(var(--cloud-muted));
  font-size: 10px;
  font-weight: 600;
  text-decoration: none;
}
.nav-item > span { color: rgb(120 129 153); text-align: center; }
.nav-item b { display: grid; place-items: center; min-width: 19px; height: 19px; border-radius: 99px; background: rgb(var(--cloud-border) / 0.72); font-size: 8px; }
.nav-item.active { background: rgb(var(--cloud-indigo) / 0.09); color: rgb(var(--cloud-indigo)); }
.nav-item.active > span { color: rgb(var(--cloud-indigo)); }
.nav-item.active b { background: rgb(var(--cloud-indigo)); color: #fff; }
.rail-foot { display: flex; align-items: center; gap: 9px; margin-top: auto; padding: 12px 8px 0; border-top: 1px solid rgb(var(--cloud-border)); }
.avatar { border-radius: 50%; background: rgb(226 240 255); color: rgb(29 78 216); }
.workspace { min-width: 0; padding: clamp(26px, 4vw, 46px); }
.mobile-bar { display: none; }
.work-head { display: flex; align-items: end; justify-content: space-between; gap: 24px; padding-bottom: 25px; }
.overline { margin: 0 0 8px; color: rgb(var(--cloud-indigo)); font-family: var(--font-mono); font-size: 8px; font-weight: 500; letter-spacing: 0.13em; text-transform: uppercase; }
.work-head h2 { margin: 0; font-family: var(--font-display); font-size: clamp(28px, 3.2vw, 38px); font-weight: 400; letter-spacing: -0.025em; line-height: 1.05; }
.work-head p:not(.overline) { margin: 9px 0 0; color: rgb(var(--cloud-muted)); font-size: 11px; }
.work-head > a { color: rgb(var(--cloud-indigo)); font-size: 10px; font-weight: 650; text-decoration: none; white-space: nowrap; }
.tasks { overflow: hidden; border: 1px solid rgb(var(--cloud-border)); border-radius: 12px; background: rgb(255 255 255 / 0.86); box-shadow: 0 10px 30px rgb(29 38 71 / 0.055); }
.task {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 13px;
  min-height: 100px;
  padding: 16px 18px;
  border-bottom: 1px solid rgb(var(--cloud-border));
}
.task:last-child { border-bottom: 0; }
.task-icon { display: grid; place-items: center; align-self: start; width: 30px; height: 30px; border-radius: 9px; font-size: 11px; font-weight: 800; }
.task-icon.warn { background: rgb(255 247 227); color: rgb(146 64 14); }
.task-icon.indigo { background: rgb(var(--cloud-indigo) / 0.1); color: rgb(var(--cloud-indigo)); }
.task-icon.ok { background: rgb(225 247 239); color: rgb(4 120 87); }
.task-copy { min-width: 0; }
.task-copy > div { display: flex; align-items: center; gap: 8px; margin-bottom: 7px; }
.task-copy small { color: rgb(var(--cloud-muted)); font-size: 8px; }
.badge { display: inline-flex; align-items: center; min-height: 19px; padding: 0 7px; border-radius: 99px; font-size: 7px; font-weight: 750; letter-spacing: 0.02em; }
.badge.warn { background: rgb(255 247 227); color: rgb(146 64 14); }
.badge.indigo { background: rgb(var(--cloud-indigo) / 0.1); color: rgb(var(--cloud-indigo)); }
.badge.ok { background: rgb(225 247 239); color: rgb(4 120 87); }
.task h3 { margin: 0; overflow: hidden; font-size: 11px; letter-spacing: -0.01em; text-overflow: ellipsis; white-space: nowrap; }
.task p { margin: 5px 0 0; overflow: hidden; color: rgb(var(--cloud-muted)); font-size: 8.5px; text-overflow: ellipsis; white-space: nowrap; }
.task button {
  min-height: 30px;
  padding: 0 11px;
  border: 1px solid rgb(var(--cloud-border));
  border-radius: 8px;
  background: #fff;
  color: rgb(var(--cloud-ink));
  font: 650 9px var(--font-sans);
}
.summary { display: grid; grid-template-columns: repeat(3, 1fr) 1.7fr; gap: 10px; margin-top: 12px; }
.summary > div { display: grid; align-content: start; min-height: 90px; padding: 13px; border: 1px solid rgb(var(--cloud-border)); border-radius: 10px; background: rgb(255 255 255 / 0.75); }
.summary small { color: rgb(var(--cloud-muted)); font-size: 7.5px; }
.summary b { margin-top: 2px; font-family: var(--font-display); font-size: 24px; font-weight: 450; line-height: 1.1; }
.summary span { margin-top: 6px; color: rgb(var(--cloud-muted)); font-size: 7.5px; }
.summary .audit { grid-template-columns: auto 1fr; align-items: center; gap: 9px; background: rgb(231 248 241 / 0.72); border-color: rgb(4 120 87 / 0.18); }
.audit > span { display: grid; place-items: center; width: 25px; height: 25px; margin: 0; border-radius: 50%; background: rgb(4 120 87); color: #fff; }
.audit p { display: grid; margin: 0; }
.audit b { margin: 0; color: rgb(4 94 69); font-family: var(--font-sans); font-size: 9px; font-weight: 750; }
.audit small { margin-top: 3px; color: rgb(4 94 69 / 0.74); line-height: 1.4; }

@media (max-width: 760px) {
  .console { grid-template-columns: 1fr; min-height: 570px; }
  .rail { display: none; }
  .workspace { padding: 0 18px 22px; }
  .mobile-bar { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 8px; min-height: 58px; margin: 0 -18px 25px; padding: 0 18px; border-bottom: 1px solid rgb(var(--cloud-border)); background: rgb(255 255 255 / 0.78); }
  .mobile-bar .mark { width: 27px; height: 27px; }
  .mobile-bar b { font-size: 11px; }
  .mobile-count { display: grid; place-items: center; width: 21px; height: 21px; border-radius: 99px; background: rgb(var(--cloud-indigo)); color: #fff; font-size: 8px; font-weight: 750; }
  .work-head { align-items: start; padding-bottom: 18px; }
  .work-head > a { padding-top: 3px; font-size: 9px; }
  .tasks .task:nth-child(n + 3) { display: none; }
  .task { min-height: 112px; padding: 15px 13px; }
  .task button { padding: 0 8px; }
  .summary { grid-template-columns: repeat(3, 1fr); }
  .summary .audit { grid-column: 1 / -1; min-height: 66px; }
}

@media (max-width: 430px) {
  .work-head { display: block; }
  .work-head > a { display: inline-block; margin-top: 12px; }
  .task { grid-template-columns: auto minmax(0, 1fr); }
  .task button { grid-column: 2; justify-self: start; }
  .summary > div { min-height: 78px; padding: 10px; }
  .summary b { font-size: 20px; }
}
</style>
