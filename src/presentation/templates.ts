/**
 * Pure HTML templates. No DOM access, so they run both in the browser
 * (3D panels) and at build time in Node (pre-rendered classic page for SEO/no-JS).
 */
import {
  PROJECT_GROUP_LABEL,
  projectsIn,
  type Link,
  type Portfolio,
  type Project,
  type ProjectGroup,
} from '../domain/portfolio';
import type { SectionId, Zone } from '../domain/zone';

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ESC[c] ?? c);

const safeHref = (href: string): string => (/^(https:|mailto:|\/|#)/.test(href) ? esc(href) : '#');

const ext = (link: Link, cls = 'link'): string =>
  `<a class="${cls}" href="${safeHref(link.href)}" target="_blank" rel="noopener noreferrer">${esc(link.label)} <span aria-hidden="true">↗</span></a>`;

const tags = (list: readonly string[]): string =>
  `<ul class="tags">${list.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;

function projectCard(p: Project): string {
  return `<article class="card project" id="project-${esc(p.id)}">
  <header><span class="project-icon" aria-hidden="true">${p.icon}</span><span class="badge">${esc(p.badge)}</span></header>
  <h4>${esc(p.name)}</h4>
  <p class="meta">${esc(p.reach)} · ${esc(p.company)}</p>
  <p>${esc(p.description)}</p>
  ${tags(p.tags)}
  ${p.link ? ext(p.link) : ''}
</article>`;
}

function projectGroups(data: Portfolio, groups: readonly ProjectGroup[]): string {
  return groups
    .map((g) => {
      const list = projectsIn(data, [g]);
      if (!list.length) return '';
      return `<h3 class="group-title">${esc(PROJECT_GROUP_LABEL[g])}</h3><div class="grid">${list.map(projectCard).join('')}</div>`;
    })
    .join('');
}

const sections: Record<SectionId, (d: Portfolio) => string> = {
  intro: (d) => `
<p class="status"><span class="dot" aria-hidden="true"></span>${esc(d.profile.availability)}</p>
<h2 class="display">${esc(d.profile.headline)}</h2>
<p class="lead">${esc(d.profile.summary)}</p>
<div class="cols">${d.capabilities
    .map((c, i) => `<div class="card"><span class="num">0${i + 1}</span><h4>${esc(c.title)}</h4><p>${esc(c.body)}</p></div>`)
    .join('')}</div>
<div class="actions"><a class="btn primary" href="${safeHref(d.profile.resumeHref)}" target="_blank" rel="noopener">Download résumé</a><a class="btn" href="mailto:${esc(d.profile.email)}">Email me</a></div>`,

  impact: (d) => `
<p class="lead">Numbers from production, not from a pitch deck.</p>
<dl class="stats">${d.stats.map((s) => `<div><dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd></div>`).join('')}</dl>`,

  work: (d) => `
<ol class="timeline">${d.experience
    .map(
      (e) => `<li class="card job">
  <p class="meta">${esc(e.period)} · ${esc(e.location)}</p>
  <h4>${esc(e.role)} <span class="at">@ ${esc(e.company)}</span></h4>
  <ul class="bullets">${e.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
</li>`,
    )
    .join('')}</ol>
<div class="actions"><a class="btn" href="${safeHref(d.profile.resumeHref)}" target="_blank" rel="noopener">Full résumé (PDF)</a></div>`,

  fleet: (d) => `
<p class="lead">BLE pipelines between ELD hardware and Android, used daily by US trucking fleets — at 0% ANR and 0% crash.</p>
${projectGroups(d, ['fleet'])}`,

  apps: (d) => `
<p class="lead">40+ apps on the Play Store across fintech, workforce, social and freelance work.</p>
${projectGroups(d, ['fintech', 'enterprise', 'consumer', 'freelance'])}`,

  toolkit: (d) => `
<p class="lead">A battle-tested stack. In the 3D view, every block on the board is one of these — knock them around.</p>
<div class="skill-groups">${d.skills.map((g) => `<div class="card"><h4>${esc(g.title)}</h4>${tags(g.skills)}</div>`).join('')}</div>`,

  about: (d) => `
<h3 class="display small">${esc(d.about.tagline)}</h3>
${d.about.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}
<div class="cols">${d.about.strengths.map((s) => `<div class="card"><h4>${esc(s.title)}</h4><p>${esc(s.body)}</p></div>`).join('')}</div>
<h3 class="group-title">Education & certifications</h3>
<ul class="creds">${d.about.credentials
    .map(
      (c) =>
        `<li><div><strong>${esc(c.title)}</strong><span>${esc(c.issuer)}</span></div>${
          c.href ? ext({ label: 'Verify', href: c.href }) : `<em>${esc(c.status)}</em>`
        }</li>`,
    )
    .join('')}</ul>
<h3 class="group-title">Beyond code</h3>
<p>${esc(d.about.hobbyIntro)}</p>
<div class="videos">${d.about.videos
    .map(
      (v) => `<a class="video" href="https://youtu.be/${esc(v.id)}" target="_blank" rel="noopener noreferrer">
  <img src="https://img.youtube.com/vi/${esc(v.id)}/hqdefault.jpg" alt="" loading="lazy" width="480" height="360">
  <span class="meta">${esc(v.place)}</span><span>${esc(v.title)}</span></a>`,
    )
    .join('')}</div>
${ext(d.about.channel)}`,

  contact: (d) => `
<h3 class="display small">Have something worth building?</h3>
<p class="lead">${esc(d.profile.availability)} Whether you're scaling a team, launching a product, or need someone to own the stack end to end — let's talk.</p>
<div class="actions"><a class="btn primary" href="mailto:${esc(d.profile.email)}">${esc(d.profile.email)}</a><a class="btn" href="${safeHref(d.profile.resumeHref)}" target="_blank" rel="noopener">Résumé</a></div>
<ul class="socials">${d.profile.socials.map((s) => `<li>${ext(s)}</li>`).join('')}</ul>
<p class="meta">${esc(d.profile.location)}</p>`,
};

export function renderSection(id: SectionId, data: Portfolio): string {
  return sections[id](data);
}

export function renderPanel(zone: Zone, data: Portfolio): string {
  return `<header class="panel-head">
  <p class="kicker"><span class="ref">${esc(zone.ref)}</span>${esc(zone.kicker)}</p>
  <h2 id="panel-title">${esc(zone.title)}</h2>
</header>
<div class="panel-body">${renderSection(zone.id, data)}</div>`;
}

/** The full 2D page. Pre-rendered into index.html at build time. */
export function renderClassic(data: Portfolio, zones: readonly Zone[]): string {
  const nav = zones
    .filter((z) => z.id !== 'intro')
    .map((z) => `<li><a href="#${z.id}">${esc(z.title)}</a></li>`)
    .join('');
  const body = zones
    .map(
      (z) => `<section id="${z.id}" class="classic-section" aria-labelledby="h-${z.id}">
  <p class="kicker"><span class="ref">${esc(z.ref)}</span>${esc(z.kicker)}</p>
  <h2 id="h-${z.id}">${esc(z.id === 'intro' ? `${data.profile.name} — ${data.profile.role}` : z.title)}</h2>
  ${renderSection(z.id, data)}
</section>`,
    )
    .join('');
  return `<header class="classic-top">
  <a class="brand" href="#intro">subhodeep<span>.dev</span></a>
  <nav aria-label="Sections"><ul>${nav}</ul></nav>
  <button type="button" class="btn small" data-action="immersive">Enter the phone ✦</button>
</header>
<main class="classic-main">${body}</main>
<footer class="classic-foot"><p>© ${new Date().getFullYear()} ${esc(data.profile.name)} · ${esc(data.profile.location)}</p></footer>`;
}
