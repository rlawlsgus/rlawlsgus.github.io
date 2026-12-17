// 내용(content.js)을 HTML 로 바꾸는 부분. 3D 없이도 동작해요.
import { L } from './i18n.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => { u = String(u || '').trim(); return /^(https?:\/\/|mailto:)/i.test(u) ? u : ''; };

export function link(url, label, cls = '') {
  const u = safeUrl(url);
  return u
    ? `<a class="${cls}" href="${esc(u)}" target="_blank" rel="noopener">${esc(label)}</a>`
    : `<span class="${cls} off" title="${L('content.js 에 주소를 넣어 주세요', 'Add the address in content.js')}">${esc(label)} · ${L('주소 없음', 'no link')}</span>`;
}

function authors(list, me) {
  const e = esc(list);
  if (!me) return e;
  return e.split(esc(me)).join(`<b>${esc(me)}</b>`);
}

const R = {
  about(S) {
    const p = S.profile || {};
    // 지금 하고 있는 일: 이력에서 기간이 "현재/present" 로 끝나는 항목
    const now = (S.cv || []).flatMap(g => g.items || []).filter(i => /현재|present|now/i.test(i.period || ''));
    const since = per => String(per || '').replace(/\s*[–-]\s*(현재|present|now)\s*$/i, '');
    return `
      <div class="about">
        ${now.length ? `<section><h3>${L('지금', 'Now')}</h3><ul class="facts">${now.map(i => `
          <li><b>${esc(i.title)}</b><span>${esc(i.place)}</span><time>${esc(since(i.period))} –</time></li>`).join('')}</ul></section>` : ''}
        ${(p.interests || []).length ? `<section><h3>${L('관심 주제', 'Interests')}</h3>
          <ul class="chips">${p.interests.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>` : ''}
        <section><h3>${L('링크', 'Links')}</h3>
          <ul class="links">${(S.links || []).map(l => `<li>${link(l.url, l.label)}</li>`).join('')}
            ${p.email ? `<li>${link('mailto:' + p.email, p.email)}</li>` : ''}</ul></section>
      </div>`;
  },
  papers(S) {
    return `<ol class="papers">${(S.papers || []).map(x => `
      <li class="paper">
        <div class="yr">${esc(x.year)}</div>
        <div>
          <h3>${esc(x.title)}</h3>
          <p class="au">${authors(x.authors, S.me)}</p>
          <p class="venue">${esc(x.venue)}</p>
          ${x.summary ? `<p>${esc(x.summary)}</p>` : ''}
          <p class="row">${(x.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join('')}
            ${Object.entries(x.links || {}).filter(([, u]) => safeUrl(u)).map(([k, u]) => link(u, { paper: L('논문', 'Paper'), project: L('프로젝트', 'Project'), code: L('코드', 'Code'), video: L('영상', 'Video') }[k] || k, 'btn')).join('')}</p>
        </div>
      </li>`).join('')}</ol>`;
  },
  news(S) {
    return `<ul class="news">${(S.news || []).map(n => `
      <li><time>${esc(n.date)}</time><span>${safeUrl(n.url) ? link(n.url, n.text) : esc(n.text)}</span></li>`).join('')}</ul>`;
  },
  cv(S) {
    return `<div class="cv">${(S.cv || []).map(g => `
      <div><h3>${esc(g.group)}</h3><ol class="tl">${(g.items || []).map(i => `
        <li><span class="when">${esc(i.period)}</span><b>${esc(i.title)}</b><span class="where">${esc(i.place)}</span></li>`).join('')}</ol></div>`).join('')}</div>`;
  },
  github(S) {
    const g = S.github || {};
    const u = g.username ? `https://github.com/${encodeURIComponent(g.username)}` : '';
    return `
      <p class="row">${u ? link(u, '@' + g.username, 'btn big') : link('', L('GitHub 아이디', 'GitHub username'))}</p>
      ${(g.highlights || []).length ? `<ul class="repos">${g.highlights.map(r => `<li>${link(r.url, r.name)}<span>${esc(r.desc)}</span></li>`).join('')}</ul>` : ''}
      <div class="repo-live" data-user="${esc(g.username || '')}"></div>`;
  }
};

export function sectionHTML(id, S) {
  return R[id] ? R[id](S) : `<p class="off">${L(`content.js 에 "${esc(id)}" 내용이 없어요.`, `No "${esc(id)}" content in content.js.`)}</p>`;
}

export function renderPage(S, root) {
  root.innerHTML = (S.sections || []).map(s => `
    <section class="band" id="${esc(s.id)}">
      <div class="wrap"><h2>${esc(s.title)}</h2>${sectionHTML(s.id, S)}</div>
    </section>`).join('');
}

// GitHub 최근 저장소. GitHub Pages 에서만 동작하고, 실패하면 조용히 넘어가요.
let repoCache = null;
export async function fillRepos(S, scope = document) {
  const g = S.github || {};
  if (!g.showRecentRepos || !g.username) return;
  const boxes = scope.querySelectorAll('.repo-live');
  if (!boxes.length) return;
  try {
    if (!repoCache) {
      const key = 'pg.repos.' + g.username;
      let cached = null;
      try { cached = JSON.parse(sessionStorage.getItem(key) || 'null'); } catch {}
      if (cached) repoCache = cached;
      else {
        const res = await fetch(`https://api.github.com/users/${encodeURIComponent(g.username)}/repos?sort=pushed&per_page=12`);
        if (!res.ok) return;
        repoCache = (await res.json()).filter(r => !r.fork).slice(0, 6)
          .map(r => ({ name: r.name, desc: r.description || '', url: r.html_url, lang: r.language || '', stars: r.stargazers_count || 0 }));
        try { sessionStorage.setItem(key, JSON.stringify(repoCache)); } catch {}
      }
    }
    if (!repoCache.length) return;
    const html = `<h3>${L('최근 저장소', 'Recent repositories')}</h3><ul class="repos">${repoCache.map(r => `
      <li>${link(r.url, r.name)}<span>${esc(r.desc)}</span><small>${esc(r.lang)}${r.stars ? ' · ★ ' + esc(r.stars) : ''}</small></li>`).join('')}</ul>`;
    boxes.forEach(b => { b.innerHTML = html; });
  } catch { /* 미리보기처럼 외부 요청이 막힌 곳에서는 건너뛰어요 */ }
}
