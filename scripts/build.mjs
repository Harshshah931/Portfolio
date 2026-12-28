import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const out = new URL('dist/', root);
const versioned = async filename => {
  const bytes = await readFile(new URL(filename, root));
  const version = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
  return filename.replace(/\.([^.]+)$/, `-${version}.$1`);
};
const sourceAssets = ['assets/site.css','assets/site.js','assets/field-model.js','assets/field-gpu.js','assets/motion.js'];
const [stylesheet, script, fieldModel, fieldGpu, motionScript] = await Promise.all(sourceAssets.map(versioned));
const {profile, projects: curatedProjects, achievements: curatedAchievements, skills} = JSON.parse(
  await readFile(new URL('src/content.json', root), 'utf8')
);

// A deployment must have a fresh, generated public-only snapshot.
let sync = null;
try {
  sync = JSON.parse(await readFile(new URL('src/sync.local.json',root),'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT' || process.env.REQUIRE_PORTFOLIO_SYNC === '1') throw error;
}
if (sync && (sync.version !== 1 || !['publicCurated','projects'].every(k=>Array.isArray(sync[k])))) throw new Error('Invalid sync snapshot');
const visibleCurated = sync ? curatedProjects.filter(p=>sync.publicCurated.includes(p.slug)) : curatedProjects;
const normalize = value => String(value).trim().toLowerCase();
const achievements = curatedAchievements;
const repoKey = url => { try { return new URL(url).pathname.split('/').filter(Boolean).slice(0,2).join('/').toLowerCase(); } catch { return ''; } };
const config = JSON.parse(await readFile(new URL('src/sync-config.json', root), 'utf8'));
const excluded = new Set(config.exclude.map(normalize));
const curatedKeys = new Set(visibleCurated.map(p=>repoKey(p.repo)));
const seen = new Set(curatedKeys);
// Public GitHub projects use the exact same gallery and project-page navigation.
const syncedProjects = [];
const projectNames = {'kabirpatel1310/briefready':'BriefReady'};
// Verified public landing-page copy is a fallback only until the repository has a README.
const documentedFallback = {
  'shreyashahidz/securelendai':{
    overview:'SecureLendAI is a lending-decision security project designed to identify suspicious input and changes in AI-agent memory before a lending decision is made.',
    sections:[{heading:'What it solves',body:'The project addresses potentially manipulated borrower information and unexplained changes between agent sessions.'},{heading:'How it works',body:'The public interface describes monitoring memory changes, flagging high-risk inputs for review, and logging decisions with clear explanations.'}],
    features:['Memory drift monitoring across sessions.','Review of potentially risky borrower inputs.','Decision audit records and explanations.'],
  },
};
const projectDescriptions = {
  'harshshah931/openmailtest':'A local-first open-source email studio for writing, designing, and testing emails without mailbox login.',
  'kabirpatel1310/briefready':'An evidence-backed project briefing tool that helps freelancers clarify requirements before quoting or building.',
};
for (const repo of sync?.projects || []) {
  const key = normalize(repo.fullName);
  if (!/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/.test(key) || excluded.has(key) || seen.has(key)) continue;
  seen.add(key);
  const role = repo.role === 'Owner' ? (repo.fork ? 'Fork' : 'Personal project') : repo.role === 'Collaborator' ? 'Collaborative project' : 'Open-source contribution';
  const title = projectNames[key] || repo.name || repo.fullName.split('/')[1];
  const story = repo.story && (repo.story.overview || repo.story.sections?.length || repo.story.features?.length) ? repo.story : documentedFallback[key];
  const description = repo.description || projectDescriptions[key] || story?.overview || 'Project details are available in the public source repository.';
  const caseStudy = (story?.sections || []).filter(s=>typeof s.heading==='string' && typeof s.body==='string');
  const features = (story?.features || []).filter(f=>typeof f==='string');
  const slug = 'github-' + key.replace('/', '--') + '-' + createHash('sha256').update(key).digest('hex').slice(0,8);
  syncedProjects.push({
    slug,title,description,area:role,repo:'https://github.com/'+repo.fullName,
    repository:repo.fullName,language:repo.language || '',role,
    stars:Number.isSafeInteger(repo.stars) && repo.stars>=0 ? repo.stars : 0,
    tags:repo.language ? [repo.language] : [],images:[],synced:true,
    longDescription:story?.overview || description,caseStudy,features,
  });
}
const projects = [...visibleCurated.filter(p=>!excluded.has(repoKey(p.repo))), ...syncedProjects];

const details = {
  'chess-ai': {
    area: 'AI & game development',
    cover: 0,
    captions: ['Chessboard, engine evaluation, and difficulty settings'],
  },
  'edumanage-erp': {
    area: 'Full-stack · Education',
    cover: 0,
    captions: ['Institutional overview', 'My academic performance', 'Faculty management', 'Student management', 'Enter marks', 'My attendance', 'Mark attendance', 'Class report'],
  },
  'online-banking-system': {
    area: 'Backend · Finance',
    cover: 2,
    captions: ['Account registration', 'Customer sign-in', 'Customer account dashboard', 'Deposit form', 'Administrative overview'],
  },
  'coworkspace-booking-platform': {
    area: 'Full-stack · Booking',
    cover: 5,
    captions: ['Member sign-in', 'Admin dashboard', 'Manage spaces', 'Manage seats', 'Booking records', 'Available workspaces'],
  },
};

const order = ['chess-ai', 'edumanage-erp', 'online-banking-system', 'coworkspace-booking-platform'];
const rank = project => {
  const index = order.indexOf(project.slug);
  return index === -1 ? order.length : index;
};
const work = [...projects].sort((a, b) => rank(a) - rank(b));
const education = achievements.find(({category}) => category === 'Education');
const experience = achievements.filter(({category}) => ['Engineering', 'Leadership'].includes(category));
const credentials = achievements.filter(item => item !== education && !experience.includes(item));

const esc = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

const iconPaths = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  pin: '<path d="M20 10c0 5-8 10-8 10S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  github: '<path d="M9 19c-4.3 1.3-4.3-2.2-6-2.7m12 5v-3.4a3 3 0 0 0-.8-2.3c2.7-.3 5.5-1.3 5.5-6a4.7 4.7 0 0 0-1.3-3.3 4.4 4.4 0 0 0-.1-3.4s-1-.3-3.4 1.2a12 12 0 0 0-6.2 0C6.3 2.6 5.3 2.9 5.3 2.9a4.4 4.4 0 0 0-.1 3.4 4.7 4.7 0 0 0-1.3 3.3c0 4.7 2.8 5.7 5.5 6A3 3 0 0 0 8.6 18v3.3"/>',
  linkedin: '<rect x="3" y="8" width="4" height="12" rx=".5"/><circle cx="5" cy="4.5" r="1.5"/><path d="M11 20V8h4v2a4 4 0 0 1 6 3v7h-4v-6a1 1 0 0 0-2 0v6Z"/>',
  code: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-3-14-2 16"/>',
  chevLeft: '<path d="m15 18-6-6 6-6"/>',
  chevRight: '<path d="m9 18 6-6-6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
  data: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18m-12 0v12"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3m6 0h4"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 3v3m6-3v3m-6 12v3m6-3v3m3-12h3m-3 6h3M3 9h3m-3 6h3"/>',
};

function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name]}</svg>`;
}

const external = (url, label, className, symbol = '') =>
  `<a class="${className}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${symbol ? icon(symbol) : ''}${esc(label)}</a>`;

function wordmark(prefix) {
  return `<a class="brand" href="${prefix}#top" aria-label="${esc(profile.name)} home"><span class="brand-symbol" aria-hidden="true"><i></i><i></i><i></i></span><span>${esc(profile.name)}</span></a>`;
}

function header(prefix,inProject) {
  const links=[['projects','Work'],['about','About'],['skills','Skills'],['achievements','Experience']];
  const nav=links.map(([id,text])=>`<a href="${prefix}#${id}"${inProject&&id==='projects'?' class="is-current"':''}>${text}</a>`).join('');
  return `<header class="site-header"><a class="skip" href="#main">Skip to content</a><div class="wrap header-inner">${wordmark(prefix)}
    <nav class="desktop-nav" aria-label="Main navigation">${nav}</nav><div class="nav-end"><a class="button button-nav" href="${prefix}#contact">${icon('mail')}Get in touch</a>
    <details class="mobile-nav"><summary aria-label="Navigation menu">${icon('menu')}${icon('close')}</summary><nav aria-label="Mobile navigation">${nav}<a href="${prefix}#contact">Contact</a></nav></details></div></div><div class="reading-progress" aria-hidden="true"></div></header>`;
}

function footer(prefix) {
  return `<footer class="site-footer"><div class="wrap footer-inner">
    ${wordmark(prefix)}
    <p>© ${new Date().getFullYear()} ${esc(profile.name)}</p>
    <div class="footer-links">
      ${external(profile.socials.github, 'GitHub', 'text-link')}
      ${external(profile.socials.linkedin, 'LinkedIn', 'text-link')}
    </div>
  </div></footer>`;
}

function page({title, description, prefix = './', inProject = false, body}) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#090b16">
  <meta name="description" content="${esc(description)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:type" content="${inProject ? 'article' : 'website'}">
  <link rel="icon" type="image/svg+xml" href="${prefix}assets/mark.svg">
  <link rel="preload" href="${prefix}assets/fonts/space-grotesk.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${prefix}${stylesheet}">
  <script src="${prefix}${script}" defer></script>
  ${inProject ? '' : [fieldModel,fieldGpu,motionScript].map(file=>`<script src="${prefix}${file}" defer></script>`).join('')}
  <title>${esc(title)}</title>
</head>
<body id="top">
  ${header(inProject ? prefix+'index.html' : '', inProject)}
  <main id="main" tabindex="-1">${body}</main>
  ${footer(inProject ? prefix+'index.html' : '')}
</body>
</html>`;
}

const tags = items => `<ul class="tags" aria-label="Technologies">${items.map(item => `<li>${esc(item)}</li>`).join('')}</ul>`;
const projectUrl = project => `./projects/${esc(project.slug)}/index.html`;
const cover = project => project.images?.length && (details[project.slug] ? `assets/projects/${project.slug}/cover.webp` : project.images[0]);
const projectArea = project => project.area ?? details[project.slug]?.area ?? 'Software project';

function achievementCopy(item) {
  return `<div class="timeline-copy">
    <p class="overline issuer">${esc(item.highlight || item.category)}</p>
    <h3>${esc(item.title)}</h3>
    <p>${esc(item.description)}</p>
    ${item.credentialId ? `<p class="credential-id">Credential ID <code>${esc(item.credentialId)}</code></p>` : ''}
    ${item.link ? external(item.link, item.linkLabel || 'View credential', 'text-link') : ''}
  </div>`;
}

function credentialsSection() {
  return `<details class="credentials">
    <summary><span>Certifications &amp; activities</span><span class="credential-total">${credentials.length} entries</span><span class="details-symbol">${icon('plus')}${icon('minus')}</span></summary>
    <ul class="credential-list">
      ${credentials.map(item => `<li>${achievementCopy(item)}${item.date ? `<p class="date">${esc(item.date)}</p>` : ''}</li>`).join('')}
    </ul>
  </details>`;
}

function sculpture() {
  return `<figure class="sculpture"><div class="sculpture-haze" aria-hidden="true"></div><div class="scope-orbit" aria-hidden="true"><i></i></div><div class="scope-orbit orbit-secondary" aria-hidden="true"></div>
    <div class="sculpture-stage" tabindex="0" role="group" aria-label="Iridescent knot. Use the arrow keys to rotate.">
      <img class="sculpture-poster" src="./assets/sculptures/knot.webp" alt="A continuous loop of iridescent violet and blue filaments" width="950" height="800" fetchpriority="high">
      <video class="sculpture-loop" data-src="./assets/sculptures/knot.mp4" muted loop playsinline preload="none" aria-hidden="true"></video><canvas class="sculpture-canvas" aria-hidden="true"></canvas>
    </div></figure>`;
}

function techRail() {
  const technologies=[['py','Py','Python'],['ts','TS','TypeScript'],['react','⚛','React'],['next','N','Next.js'],['node','JS','Node.js'],['sql','▱','MySQL']];
  const set=technologies.map(([cls,sym,t])=>`<span class="rail-item"><i class="tech-symbol ${cls}" aria-hidden="true">${cls==='react'?'<svg width="21" height="21" fill="none" stroke="currentColor" viewBox="0 0 24 24"><ellipse cx="12" cy="12" rx="10" ry="3.6"/><ellipse cx="12" cy="12" rx="10" ry="3.6" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="3.6" transform="rotate(120 12 12)"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>':sym}</i>${t}</span>`).join('');
  return `<div class="tool-rail"><div class="wrap rail-inner"><a href="#skills" class="rail-label">Tech stack</a><div class="rail-window" aria-label="Selected technologies"><div class="rail-track"><div class="rail-set">${set}</div><div class="rail-set" aria-hidden="true">${set}</div></div></div></div></div>`;
}

function projectContact(project) {
  const intro = project.status ? 'For more details, ' : 'For screenshots or more details, ';
  return `<p class="project-request">${intro}${external(profile.socials.linkedin,'contact me on LinkedIn','text-link')}.</p>`;
}

function repositoryCover(project) {
  const tone = createHash('sha256').update(project.repository).digest()[0] % 3;
  return `<div class="project-visual repository-artwork repo-tone-${tone}">
    <div class="repo-orbit" aria-hidden="true"></div>
    <div class="repo-cover-icon" aria-hidden="true">${icon('github')}</div>
    <div class="repo-preview screen-frame">
      <span class="screen-top" aria-hidden="true"><i></i><i></i><i></i></span>
      <div class="repo-preview-body">
        <p class="repo-path">${esc(project.repository)}</p>
        <p class="repo-preview-title">${esc(project.title)}</p>
        <div class="repo-preview-meta"><span>${esc(project.role)}</span>${project.language ? `<span>${esc(project.language)}</span>` : ''}</div>
        <div class="repo-preview-divider"></div><span class="repo-preview-stars">★ ${project.stars} ${project.stars===1?'star':'stars'} on GitHub</span>
      </div>
    </div>
  </div>`;
}

function projectVisual(project) {
  if (project.synced) return repositoryCover(project);
  const slug = esc(project.slug);
  const image = cover(project);
  if (image) {
    const alt = project.captions?.[0] || details[project.slug]?.captions[details[project.slug].cover] || project.title;
    return `<div class="project-visual artwork-${slug}"><div class="cover-glow" aria-hidden="true"></div>
      <span class="screen-frame screen-${slug}"><span class="screen-top" aria-hidden="true"><i></i><i></i><i></i></span><img src="./${esc(image)}" alt="${esc(alt)}" loading="lazy"></span></div>`;
  }
  return `<div class="project-visual no-shots artwork-${slug}"><div class="work-status">
    ${project.status ? `<p class="status-label"><i aria-hidden="true"></i>${esc(project.status)}</p>` : ''}
    <p class="work-event">${esc(project.event || project.title)}</p></div></div>`;
}

function projectGallery(){
  if (!work.length) return '<section class="wrap section" id="projects"><h2>Projects</h2><p>No public projects are available at the moment.</p></section>';
  const short={
    'chess-ai':'A playable chess engine built around minimax search and alpha-beta pruning.',
    'edumanage-erp':'A college management platform with dedicated portals for faculty, students, and administrators.',
    'online-banking-system':'A Java banking simulation with account management, fund transfers, and transaction history.',
    'coworkspace-booking-platform':'A desk booking platform with live availability and tools for managing spaces, seats, and reservations.'
  };
  const glyphs=['chip','layers','data','grid'];
  const selector=work.map((p,i)=>`<a class="work-tab" id="tab-${esc(p.slug)}" data-work="${esc(p.slug)}" href="${projectUrl(p)}"><span class="work-tab-icon">${icon(glyphs[i]||'code')}</span><span><strong>${esc(p.title)}</strong><small>${esc(projectArea(p))}</small></span><i class="selected-dot" aria-hidden="true"></i></a>`).join('');
  const panels=work.map((p,i)=>{
    const slug=esc(p.slug);
    const externalAction=p.link ? external(p.link,'Live demo','text-link') : p.repo ? external(p.repo,'Source code','text-link','github') : '';
    return `<article class="work-panel panel-${slug}" id="panel-${slug}" data-panel="${slug}" ${i?'hidden':''}>${projectVisual(p)}
      <div class="work-panel-foot"><div><h3><a class="work-title-link" href="${projectUrl(p)}" aria-label="Open ${esc(p.title)} ${p.synced ? 'project details' : 'case study'}">${esc(p.title)}</a></h3><p>${esc(short[p.slug]||p.description)}</p>${p.images?.length || p.synced ? '' : projectContact(p)}${tags(p.tags.slice(0,3))}</div><div class="work-actions"><a class="button button-primary small" href="${projectUrl(p)}">${p.synced ? 'Project details' : 'Case study'}</a>${externalAction}</div></div></article>`;
  }).join('');
  return `<section class="wrap section work-section" id="projects" aria-labelledby="work-title"><div class="section-heading split-heading reveal"><div><p class="overline"><b></b>Portfolio</p><h2 id="work-title">Selected <em>work.</em></h2></div>${external(profile.socials.github,'GitHub profile','quiet-link','github')}</div><div class="work-gallery reveal"><div class="work-list" aria-label="Projects">${selector}</div><div class="work-display">${panels}</div></div></section>`;
}

function homePage(){
  const skillIcons=['terminal','chip','grid','data','layers'];
  return page({title:`${profile.name} — ${profile.role}`,description:profile.bio,body:`
    <section class="hero" aria-labelledby="hero-title"><div class="sky-grain" aria-hidden="true"></div><div class="wrap hero-grid">
    <div class="hero-copy"><div class="hero-intro entrance"><img src="./assets/harsh-shah-small.webp" alt="" width="34" height="34"><p>Hi, I’m <strong>${esc(profile.name)}</strong></p></div>
    <h1 id="hero-title" aria-label="Engineering intelligence."><span class="word-line" aria-hidden="true"><span>Engineering</span></span><span class="word-line" aria-hidden="true"><em>intelligence.</em></span></h1>
    <p class="hero-role entrance">${esc(profile.role)}</p><p class="hero-description entrance">${esc(profile.tagline)}</p>
    <div class="actions hero-actions entrance"><a class="button button-primary" href="#projects">${icon('layers')}Explore projects</a>${external(profile.socials.github,'GitHub','button button-secondary','github')}</div>
    <div class="hero-meta entrance"><span>${icon('pin')}${esc(profile.location)}</span></div></div>
    ${sculpture()}</div></section>${techRail()}${projectGallery()}
    <section class="about-band" id="about" aria-labelledby="about-title"><div class="wrap section about-layout"><figure class="profile-card reveal"><div class="profile-frame"><img src="./assets/harsh-shah.webp" loading="lazy" width="960" height="1108" alt="Portrait of ${esc(profile.name)}"></div><figcaption><span>${esc(profile.name)}</span><small>${icon('pin')}${esc(profile.location)}</small></figcaption></figure><div class="about-copy reveal">
    <p class="overline"><b></b>About me</p><h2 id="about-title">Behind the <em>builds.</em></h2><p class="about-bio">${esc(profile.bio)}</p>
    <dl class="about-facts"><div><dt>Education</dt><dd>${esc(education.title)}</dd></div><div><dt>College</dt><dd>${esc(education.highlight)}</dd></div><div><dt>Class</dt><dd>${esc(education.date)}</dd></div><div><dt>Featured projects</dt><dd>${work.length}+</dd></div></dl>
    <div class="profile-links">${external(profile.socials.linkedin,'LinkedIn','text-link','linkedin')}${external(profile.socials.github,'GitHub','text-link','github')}</div></div></div></section>
    <section class="wrap section skills-section" id="skills" aria-labelledby="skills-title"><div class="section-heading reveal"><p class="overline"><b></b>Toolkit</p><h2 id="skills-title">Technical <em>skills.</em></h2></div><div class="skill-listing">
    ${skills.map((g,i)=>`<article class="skill-row reveal"><h3><i>${icon(skillIcons[i]||'layers')}</i>${esc(g.category)}</h3>${tags(g.items)}</article>`).join('')}</div></section>
    <section class="experience-band" id="achievements" aria-labelledby="experience-title"><span id="experience"></span><div class="wrap section experience-layout"><div class="section-heading reveal"><p class="overline"><b></b>Background</p><h2 id="experience-title">Experience &amp;<br><em>achievements.</em></h2></div><div><ol class="timeline">${experience.map(a=>`<li class="reveal"><span class="timeline-pin"></span><p class="date">${esc(a.date||a.category)}</p>${achievementCopy(a)}</li>`).join('')}</ol>${credentialsSection()}</div></div></section>
    <section class="wrap section contact-section" id="contact" aria-labelledby="contact-title"><div class="contact-panel reveal"><div class="contact-lines" aria-hidden="true"></div><p class="overline"><b></b>Contact</p><h2 id="contact-title">Let’s <em>talk.</em></h2><p>Have a question about a project or an opportunity in software or AI/ML? I’d love to hear from you.</p><div class="contact-actions"><a class="button button-primary" href="mailto:${esc(profile.email)}">${icon('mail')}${esc(profile.email)}</a><button type="button" class="button button-secondary" data-copy="${esc(profile.email)}" hidden>${icon('copy')}Copy email</button></div><span class="copy-status" role="status"></span></div></section>`});
}

function gallery(project) {
  if (project.synced) return repositoryCover(project);
  const images = project.images ?? [];
  if (images.length === 0) {
    return `<section class="case-request" aria-labelledby="screens-title">
      ${project.status ? `<p class="status-label"><i aria-hidden="true"></i>${esc(project.status)}</p>` : ''}
      <h2 id="screens-title">${esc(project.event || 'Project details')}</h2>${projectContact(project)}</section>`;
  }
  const info = details[project.slug];
  const current = info?.cover ?? 0;
  const caption = i => project.captions?.[i] ?? info?.captions[i] ?? `${project.title} screenshot ${i + 1}`;
  return `<section class="case-gallery art-${esc(project.slug)}" aria-labelledby="screens-title" data-gallery>
    <div class="gallery-header">
      <h2 id="screens-title">${esc(project.galleryTitle || 'Project screenshots')}</h2>
      ${images.length > 1 ? `<div class="gallery-controls" hidden>
        <button type="button" data-step="-1" aria-label="Previous image">${icon('chevLeft')}</button>
        <button type="button" data-step="1" aria-label="Next image">${icon('chevRight')}</button>
      </div>` : ''}
    </div>
    <figure class="gallery-figure">
      <a class="gallery-image" href="../../${esc(images[current])}" target="_blank" rel="noopener noreferrer" aria-label="Open full-size image">
        <img src="../../${esc(images[current])}" alt="${esc(caption(current))}" fetchpriority="high"><span class="enlarge-label">Enlarge</span>
      </a>
      <figcaption aria-live="polite">
        <span data-caption>${esc(caption(current))}</span>
        ${images.length > 1 ? `<span data-count>${current + 1} / ${images.length}</span>` : ''}
      </figcaption>
    </figure>
    ${images.length > 1 ? `<ul class="gallery-thumbs" aria-label="Gallery images">
      ${images.map((image, i) => `<li><a href="../../${esc(image)}" target="_blank" rel="noopener noreferrer" data-shot data-caption="${esc(caption(i))}" aria-label="Image ${i + 1}: ${esc(caption(i))}"${i === current ? ' aria-current="true"' : ''}>
        <img src="../../${esc(image.replace(/\.webp$/, '-thumb.webp'))}" alt="" loading="lazy" decoding="async">
      </a></li>`).join('')}
    </ul>` : ''}
    <dialog class="lightbox" aria-label="Full-size project image"><div class="lightbox-bar"><span data-view-count></span><button class="button button-secondary" type="button" data-close>${icon('close')}Close</button></div><img alt=""><div class="lightbox-foot">${images.length>1?'<button class="button button-secondary" data-step="-1" type="button">Previous</button>':''}<span data-view-caption aria-live="polite"></span>${images.length>1?'<button class="button button-secondary" data-step="1" type="button">Next</button>':''}</div></dialog>
  </section>`;
}

function casePage(project, i) {
  const next = work[(i + 1) % work.length];
  return page({
    title: `${project.title} | ${profile.name}`,
    description: project.description,
    prefix: '../../',
    inProject: true,
    body: `<div class="wrap case-wrap" data-case="${esc(project.slug)}">
      <section class="case-intro" aria-labelledby="case-title">
        <a class="text-link case-back" href="../../index.html#projects">All projects</a>
        <p class="overline">${esc(projectArea(project))}</p>
        <h1 id="case-title">${esc(project.title)}<span>.</span></h1>
        ${project.tagline ? `<p class="case-tagline">${esc(project.tagline)}</p>` : ''}
        <p class="case-dek">${esc(project.description)}</p>
        <div class="case-actions">
          ${project.link ? external(project.link, 'Live demo', 'button button-primary') : ''}
          ${project.repo ? external(project.repo, 'Source code', 'button button-secondary', 'github') : ''}
        </div>
        ${tags(project.tags)}
      </section>
      ${gallery(project)}
      <section class="case-detail" aria-labelledby="case-detail-title">
        <div class="section-heading"><p class="overline">Case study</p><h2 id="case-detail-title">Behind the build<span>.</span></h2></div>
        ${project.longDescription ? `<p class="case-overview">${esc(project.longDescription)}</p>` : ''}
        <div class="case-story">
          ${(project.caseStudy ?? []).map(section => `<article class="reveal"><h3>${esc(section.heading)}</h3><p>${esc(section.body)}</p></article>`).join('')}
        </div>
        ${project.features?.length ? `<div class="case-features"><h3>Key features</h3><ul>${project.features.map(feature => `<li>${esc(feature)}</li>`).join('')}</ul></div>` : ''}
      </section>
      ${next !== project ? `<a class="next-project" href="../${esc(next.slug)}/index.html"><span class="overline">Next project</span><span>${esc(next.title)}</span></a>` : ''}
    </div>`,
  });
}

await rm(out, {recursive: true, force: true});
await mkdir(out, {recursive: true});
await cp(new URL('assets/', root), new URL('assets/', out), {recursive: true});
if (sync) {
  const allowed = new Set(projects.map(p=>p.slug));
  const directory = new URL('assets/projects/',out);
  try {
    for (const entry of await readdir(directory,{withFileTypes:true})) {
      if (!allowed.has(entry.name)) await rm(new URL(entry.name,directory),{recursive:true,force:true});
    }
  } catch (error) { if (error.code !== 'ENOENT') throw error; }
}
await Promise.all([
  ...[stylesheet,script,fieldModel,fieldGpu,motionScript].map((name,i)=>rename(new URL(sourceAssets[i],out),new URL(name,out))),
]);
await writeFile(new URL('index.html', out), homePage());
for (const [i, project] of work.entries()) {
  const path = new URL(`projects/${project.slug}/`, out);
  await mkdir(path, {recursive: true});
  await writeFile(new URL('index.html', path), casePage(project, i));
}
await writeFile(new URL('.nojekyll', out), '');
