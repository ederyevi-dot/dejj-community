// DEJJ Community — application principale
// Un mouvement pour tous. 0 € d'abonnement : hébergement GitHub Pages + offre gratuite Firebase (Spark).
import { firebaseConfig } from './firebase-config.js';
import { SEED_CARDS, SEED_ANECDOTES, SEED_QUIZ } from './seed.js';
import { SAGA_TESTIMONIALS } from './saga-testimonials.js';
import { FICHES_JUIVES } from './fiches-juives.js';
// Le SDK Firebase est chargé dynamiquement : en mode démo (ou hors ligne), l'application
// fonctionne sans aucun appel réseau. En production, les modules officiels sont récupérés au démarrage.
let app = null, auth = null, db = null;
let initializeApp, getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, sendPasswordResetEmail, updateProfile, deleteUser,
  getFirestore, collection, collectionGroup, doc, getDoc, getDocs, setDoc, deleteDoc, updateDoc,
  onSnapshot, writeBatch, runTransaction, increment, serverTimestamp, Timestamp, query, where, orderBy, limit;

const CONFIGURED = firebaseConfig.apiKey && !String(firebaseConfig.apiKey).startsWith('COLLE');
// MODE DÉMO (tests locaux et aperçu) : ajouter ?demo=1 à l'adresse. Aucune connexion Firebase,
// les données restent dans ce navigateur. À ne pas utiliser pour de vraies données de membres.
const DEMO = /[?&]demo=1/.test(location.search) || localStorage.getItem('dejj-demo') === '1';

if (CONFIGURED && !DEMO) {
  try {
    const base = 'https://www.gstatic.com/firebasejs/10.14.1/';
    const [mApp, mAuth, mStore, mAppCheck] = await Promise.all([
      import(base + 'firebase-app.js'),
      import(base + 'firebase-auth.js'),
      import(base + 'firebase-firestore.js'),
      import(base + 'firebase-app-check.js')
    ]);
    ({ initializeApp } = mApp);
    ({ getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, sendPasswordResetEmail, updateProfile, deleteUser } = mAuth);
    ({ getFirestore, collection, collectionGroup, doc, getDoc, getDocs, setDoc, deleteDoc, updateDoc, onSnapshot,
       writeBatch, runTransaction, increment, serverTimestamp, Timestamp, query, where, orderBy, limit } = mStore);
    app = initializeApp(firebaseConfig);
    // App Check avec reCAPTCHA Enterprise : initialisé avant Auth et Firestore.
    // La clé de site est publique ; l'enforcement sera activé après les tests.
    try {
      const appCheck = mAppCheck.initializeAppCheck(app, {
        provider: new mAppCheck.ReCaptchaEnterpriseProvider('6LcIA0wuAAAAAG8KT7ylSn2BPWVLTNBuKSl78oZ9'),
        isTokenAutoRefreshEnabled: true
      });
      console.info('Firebase App Check initialisé', !!appCheck);
    } catch (appCheckError) {
      console.warn('Firebase App Check non initialisé ; les services Firebase restent disponibles tant que l’enforcement n’est pas activé.', appCheckError);
    }
    auth = getAuth(app);
    db = getFirestore(app);
  } catch (e) {
    console.error('Firebase indisponible', e);
    const b = document.getElementById('cfg-banner');
    if (b) { b.hidden = false; b.textContent = 'Connexion à Firebase impossible (réseau). L’application fonctionne en lecture limitée ; réessaie avec une connexion.'; }
  }
} else if (!CONFIGURED) {
  const b = document.getElementById('cfg-banner');
  if (b) { b.hidden = false; b.textContent = 'Configuration Firebase manquante (firebase-config.js) : comptes, inscriptions et boosters sont désactivés.'; }
}

/* ============================== Outils ============================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Validate URLs before inserting data originating from Firestore into link attributes.
const safeExternalUrl = (value) => {
  try {
    const u = new URL(String(value ?? '').trim());
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : '';
  } catch { return ''; }
};
const safeInternalHref = (value) => {
  const v = String(value ?? '').trim();
  return /^#\/[a-z0-9/_-]*$/i.test(v) ? v : '';
};
// Résout les fichiers statiques depuis le dossier réel de l’application, y compris sous /dejj-community/.
const assetUrl = (path) => new URL(String(path || '').replace(/^\/+/, ''), document.baseURI).href;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pad = (n) => String(n).padStart(2, '0');
const localDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const utcKey = () => { const d = new Date(); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); };
const dayNumber = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
// On garde les accents pour la comparaison des réponses (ex. « tsédaka » = « tsedaka »).
const normWord = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9\u0590-\u05FF]/g, '');
const slug = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
const toDate = (v) => (v && v.toDate ? v.toDate() : v instanceof Date ? v : v ? new Date(v) : null);
const fmtDay = (d) => cap(d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }));
const fmtTime = (d) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const fmtMonth = (d) => cap(d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }));
const toLocalInput = (d) => `${localDay(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const plural = (n, s, p = s + 's') => `${n} ${n > 1 ? p : s}`;

function cut(text, cls = 'big') {
  const spans = [...String(text)].map((ch) => (ch === ' ' ? '<span class="sp"></span>' : `<span>${esc(ch)}</span>`)).join('');
  return `<h2 class="cut ${cls}" aria-label="${esc(text)}">${spans}</h2>`;
}
function toast(msg) {
  const t = $('#toast'); if (!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3600);
}

// Micro-interaction ponctuelle : le pied de page rebondit une seule fois à son arrivée à l'écran.
function initFooterArrival() {
  const footer = $('.foot');
  if (!footer || !('IntersectionObserver' in window)) return;
  let played = false;
  const observer = new IntersectionObserver((entries) => {
    if (played || !entries.some((entry) => entry.isIntersecting)) return;
    played = true;
    footer.classList.add('is-reached');
    setTimeout(() => footer.classList.remove('is-reached'), 300);
    observer.disconnect();
  }, { threshold: 0.35 });
  observer.observe(footer);
}
initFooterArrival();
const go = (h) => { location.hash = h; };

/* ============================== Constantes ============================== */
// Raretés. Les poids par défaut respectent le cahier des charges (60 / 28 / 9 / 3).
// Ils sont modifiables par l'administrateur (collection config/booster) sans toucher au code.
const RAR = {
  commune: { label: 'Commune', w: 60, sym: '●', desc: 'La carte la plus fréquente. Elle peut présenter un objet, un lieu, un rituel ou un événement.', col: '#b9c2cf' },
  rare: { label: 'Rare', w: 28, sym: '◆', desc: 'Moins fréquente qu’une commune. Elle met en avant une personne, un objet ou un moment du DEJJ.', col: '#e0ac2b' },
  epique: { label: 'Épique', w: 9, sym: '★', desc: 'Peu fréquente, elle met en valeur un souvenir, un événement ou une figure importante.', col: '#a757d8' },
  legendaire: { label: 'Légendaire', w: 3, sym: '✦', desc: 'La plus difficile à obtenir, réservée aux cartes emblématiques du DEJJ.', col: '#ffcf3a' }
};
const ROLES = {
  admin: { label: 'Administrateur', rank: 4, desc: 'Tout gérer : contenus, cartes, membres, rôles, probabilités.' },
  responsable: { label: 'Responsable', rank: 3, desc: 'Gérer les événements, les inscriptions, les exports et le planning des contenus.' },
  animateur: { label: 'Animateur', rank: 2, desc: 'Consulter les événements, les inscrits et les contenus.' },
  member: { label: 'Membre', rank: 1, desc: 'Participer aux événements, ouvrir le booster du jour, remplir son album.' }
};
const DELS = { Marseille: 2995469, Paris: 2988507, Nice: 2990440, Lyon: 2996944 };
const CATS = { personne: 'Personnalité', animateur: 'Animateur', objet: 'Objet', lieu: 'Lieu', evenement: 'Événement', rituel: 'Rituel' };
const DEFAULT_BOOSTER = {
  packSize: 3, mode: 'card', // 'card' = probabilités appliquées à chaque carte · 'pack' = un tirage par booster
  perCard: { commune: 60, rare: 28, epique: 9, legendaire: 3 },
  packOdds: { commune: 60, rare: 28, epique: 9, legendaire: 3 },
  minRareLast: true, dailyLimit: 1, allowDuplicates: true
};
const CITY_TZ = 'Europe/Paris';

/* ============================== Mode démo (local) ============================== */
const DEMO_KEY = 'dejj-demo-db-v1';
const demoDefaults = () => ({
  users: { 'demo-admin': { name: 'Admin démo', email: 'admin@dejj.local', delegation: 'Marseille', role: 'admin', lastBoosterDay: 0 },
           'demo-membre': { name: 'Membre démo', email: 'membre@dejj.local', delegation: 'Marseille', role: 'member', lastBoosterDay: 0 } },
  cards: Object.fromEntries(SEED_CARDS.map((c) => [c.id, c])), events: {}, news: {}, anecdotes: {}, quiz: {}, words: {}, daily: {},
  config: {}, collections: {}, rsvps: {}, names: {}, rsvpCounts: {}, boosters: {}
});
let D = null;
function demoLoad() {
  try { D = JSON.parse(localStorage.getItem(DEMO_KEY)) || demoDefaults(); } catch { D = demoDefaults(); }
  if (!D.cards || !Object.keys(D.cards).length) D.cards = Object.fromEntries(SEED_CARDS.map((c) => [c.id, c]));
  demoPersist();
}
function demoPersist() { try { localStorage.setItem(DEMO_KEY, JSON.stringify(D)); } catch (e) { console.warn('demo plein', e); } }
function demoBeacon() {
  if (!DEMO) return;
  const b = document.getElementById('cfg-banner');
  if (!b) return;
  b.hidden = false;
  b.innerHTML = `MODE DÉMO · données locales (aucune donnée réelle) · <a href="#/" data-act="demoreset">réinitialiser</a> · <a href="index.html">quitter</a>`;
}
function demoReset() { localStorage.removeItem(DEMO_KEY); demoLoad(); location.hash = '#/'; refresh(true); toast('Données de démonstration réinitialisées.'); }
function demoSignIn(role) {
  const uid = role === 'admin' ? 'demo-admin' : 'demo-membre';
  D.user = uid; demoPersist();
  S.user = { uid, email: D.users[uid].email };
  startDemoUser();
  refresh(true);
}

/* ============================== État ============================== */
const S = {
  user: null, profile: null,
  events: [], news: [], cards: [], anecdotes: [], quiz: [], words: [], dailies: [], parashot: [],
  cfgBooster: null, cfgApp: null, cfgChabbat: null,
  rsvpCounts: {}, rsvpNames: {}, myRsvps: [], collection: new Map(),
  dayCard: null, dayWord: null, boosterLog: null,
  lock: false, authMode: 'login', pendingProfile: null,
  del: localStorage.getItem('dejj-del') || 'Marseille',
  wordState: { guess: '', hint: false, revealed: false, result: '' },
  quizState: { i: 0, score: 0, picked: null, done: false, order: null },
  album: { filter: 'toutes', cat: 'toutes', sort: 'rarete', q: '', owned: 'toutes' },
  saga: { cat: 'toutes' },
  adm: { tab: 'events', docs: [], edit: null, q: '', planMonth: new Date(), busy: false, loadedTab: null, loadingTab: null },
  modal: null, rsvpBusy: false, loading: false
};

// Catalogue complet (Firestore si disponible, sinon contenu de départ).
// Les fiches Firestore peuvent contenir d'anciennes valeurs vides (ex. « À compléter »).
// On les fusionne avec les fiches de référence : un champ vide en base ne doit jamais effacer
// un nom déjà confirmé dans le catalogue local.
const allCards = () => {
  if (!S.cards.length) return SEED_CARDS;
  const remote = new Map(S.cards.map((c) => [c.id, c]));
  return SEED_CARDS.map((base) => {
    const cloud = remote.get(base.id);
    if (!cloud) return base;
    const merged = { ...base, ...cloud };
    for (const key of ['name', 'role', 'anecdote', 'image', 'collection']) {
      if (typeof cloud[key] === 'string' && (!cloud[key].trim() || (key === 'name' && /^(à|a)\s+compléter$/i.test(cloud[key].trim())))) merged[key] = base[key];
    }
    if (!Array.isArray(cloud.career) || !cloud.career.length) merged.career = base.career;
    // Les cartes Souvenirs font partie du catalogue de référence : une ancienne
    // valeur Firestore (published:false ou collection modifiée) ne doit pas les faire disparaître.
    if (base.collection === 'Souvenirs') {
      merged.collection = 'Souvenirs';
      merged.published = true;
      merged.image = base.image;
      merged.imageCredit = base.imageCredit;
      merged.imageLicense = base.imageLicense;
      merged.imageSource = base.imageSource;
    }
    // Remplacement complet du badge historique : les champs Firestore hérités ne doivent pas le rétablir.
    if (base.id === 'badge') Object.assign(merged, base);
    return merged;
  }).concat(S.cards.filter((c) => !SEED_CARDS.some((b) => b.id === c.id)));
};
const sortCards = (list) => [...list].sort((a, b) => {
  const oa = a.order ?? 999, ob = b.order ?? 999;
  return oa - ob || String(a.name || '').localeCompare(String(b.name || ''), 'fr');
});
// Cartes réellement montrables (published !== false). « inPack:false » = visible dans La Saga mais hors boosters.
const visibleCards = () => sortCards(allCards().filter((c) => c.published !== false));
const packPool = () => visibleCards().filter((c) => c.inPack !== false);
const cardById = (id) => allCards().find((c) => c.id === id) || null;
const roleRank = (r) => (ROLES[r] ? ROLES[r].rank : 1);
const myRole = () => S.profile?.role || 'member';
const can = (min) => roleRank(myRole()) >= roleRank(min);
const isAdmin = () => myRole() === 'admin';
const canManageEvents = () => can('responsable');
const canManageContent = () => can('responsable');
const canSeeRsvps = () => can('animateur');
const boosterCfg = () => {
  const c = S.cfgBooster || {};
  return {
    ...DEFAULT_BOOSTER, ...c, packSize: 3,
    perCard: { ...DEFAULT_BOOSTER.perCard, ...(c.perCard || {}) },
    packOdds: { ...DEFAULT_BOOSTER.packOdds, ...(c.packOdds || {}) }
  };
};


/* Icônes SVG (aucune dépendance externe, pas de police emoji) */
const ICONS = {
  home: '<path d="M3 11.2 12 4l9 7.2V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  calendar: '<path d="M7 2v3M17 2v3M3.5 8.5h17M4 5h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>',
  cards: '<rect x="8" y="3" width="12" height="17" rx="2"/><path d="M5 6v13a2 2 0 0 0 2 2h9"/>',
  album: '<path d="M4 4h11a2 2 0 0 1 2 2v14H6a2 2 0 0 1-2-2z"/><path d="M17 6h3v14H8"/>',
  news: '<path d="M4 5h13a2 2 0 0 1 2 2v12H6a2 2 0 0 1-2-2z"/><path d="M8 9h6M8 13h6M8 17h4"/>',
  candle: '<path d="M12 3c2.2 2.2 3 3.1 3 4.4A3 3 0 0 1 9 7.4C9 6.1 9.8 5.2 12 3z"/><rect x="8.5" y="11" width="7" height="10" rx="1"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22z"/><path d="M4 5.5v16.5M8 7h8M8 11h8"/>',
  shield: '<path d="M12 3 20 6v5c0 5-3.4 8.3-8 10-4.6-1.7-8-5-8-10V6z"/><path d="m8.5 12 2.2 2.2 4.8-5"/>',
  bell: '<path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 2 6H4c.5-.5 2-2 2-6z"/><path d="M10 20a2 2 0 0 0 4 0"/>'
};
const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ''}</svg>`;

/* ============================== Routage ============================== */
const NAV = [
  ['#/agenda', 'Agenda', 'calendar'], ['#/boosters', 'Booster', 'cards'], ['#/album', 'Album', 'album'],
  ['#/', 'Accueil', 'home'], ['#/animateurs', 'Animateurs', 'user'], ['#/chabbat', 'Chabbat', 'candle']
];
const MOBILE_NAV = [
  ['#/agenda', 'Agenda', 'calendar'], ['#/animateurs', 'Animateurs', 'user'], ['#/chabbat', 'Chabbat', 'candle'],
  ['#/', 'Accueil', 'home', 'nav-home'], ['#/boosters', 'Ouvrir', 'cards', 'nav-open-booster'],
  ['#/album', 'Cartes', 'album'], ['#/compte', 'Profil', 'user']
];
const route = () => location.hash || '#/';

const SEO_BASE = 'https://dejj-community.pages.dev';
const SEO_ROUTES = {
  '#/': { title: 'DEJJ Community – Un mouvement pour tous', description: 'Découvrez DEJJ Community : événements, activités, cartes à collectionner, Chabbat et mémoire du mouvement.', path: '/' },
  '#/agenda': { title: 'Agenda DEJJ Community – Activités et événements', description: 'Consultez les prochains événements et activités du DEJJ, leurs horaires, lieux et inscriptions.', path: '/agenda/' },
  '#/chabbat': { title: 'Chabbat à Marseille – Horaires et paracha | DEJJ Community', description: 'Retrouvez les horaires de Chabbat à Marseille, la paracha de la semaine et des ressources de vie juive.', path: '/chabbat/' },
  '#/saga': { title: 'Histoire du DEJJ – Archives et témoignages', description: 'Découvrez l’histoire du DEJJ depuis 1949 à travers ses archives, témoignages et anecdotes.', path: '/saga/' },
  '#/animateurs': { title: 'Boîte à outils des animateurs | DEJJ Community', description: 'Ressources pédagogiques, fiches d’activités et contenus juifs pour les animateurs du DEJJ.', path: '/animateurs/' },
  '#/album': { title: 'Album de cartes DEJJ Community', description: 'Consultez votre collection de cartes DEJJ Community.', path: '/album/', private: true },
  '#/compte': { title: 'Mon compte | DEJJ Community', description: 'Connectez-vous à votre espace personnel DEJJ Community.', path: '/compte/', private: true },
  '#/admin': { title: 'Administration | DEJJ Community', description: 'Espace d’administration DEJJ Community.', path: '/admin/', private: true },
  '#/mentions-legales': { title: 'Mentions légales | DEJJ Community', description: 'Identité et hébergement de DEJJ Community.', path: '/mentions-legales/' },
  '#/confidentialite': { title: 'Confidentialité | DEJJ Community', description: 'Politique de confidentialité et gestion des données personnelles.', path: '/confidentialite/' },
  '#/cgu': { title: 'Conditions d’utilisation | DEJJ Community', description: 'Conditions d’utilisation de DEJJ Community.', path: '/cgu/' }
};
function seoMeta(name, content) {
  let el = document.head.querySelector(`meta[name="${name}"]`);
  if (!el) { el = document.createElement('meta'); el.setAttribute('name', name); document.head.appendChild(el); }
  el.setAttribute('content', content);
}
function seoProperty(property, content) {
  let el = document.head.querySelector(`meta[property="${property}"]`);
  if (!el) { el = document.createElement('meta'); el.setAttribute('property', property); document.head.appendChild(el); }
  el.setAttribute('content', content);
}
function updateSeo(currentRoute = route()) {
  const key = currentRoute.startsWith('#/admin') ? '#/admin' : currentRoute;
  const seo = SEO_ROUTES[key] || SEO_ROUTES['#/'];
  const canonical = `${SEO_BASE}${seo.path}`;
  document.title = seo.title;
  seoMeta('description', seo.description);
  seoMeta('robots', seo.private ? 'noindex,nofollow' : 'index,follow,max-image-preview:large');
  seoProperty('og:title', seo.title);
  seoProperty('og:description', seo.description);
  seoProperty('og:url', canonical);
  seoProperty('og:type', 'website');
  seoProperty('og:site_name', 'DEJJ Community');
  seoProperty('og:locale', 'fr_FR');
  seoProperty('og:image', `${SEO_BASE}/logo-tagline.png`);
  seoProperty('og:image:alt', 'Logo DEJJ Community — Un mouvement pour tous');
  seoMeta('twitter:title', seo.title);
  seoMeta('twitter:description', seo.description);
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link); }
  link.href = canonical;
}


function renderNav() {
  const r = route();
  const items = NAV.slice();
  if (isAdmin()) items.push(['#/admin', 'Admin', 'gear']);
  const on = (h) => (h === '#/' ? r === '#/' : r.startsWith(h));
  const markup = items.map(([h, l, ic]) => `<a href="${h}" class="${on(h) ? 'on' : ''}" aria-label="${l}">${icon(ic)}<span>${l}</span></a>`).join('');
  $('#nav').innerHTML = markup;
  const mobile = $('#mobile-nav');
  if (mobile) {
    const mobileItems = MOBILE_NAV.slice();
    if (isAdmin()) mobileItems.push(['#/admin', 'Admin', 'gear']);
    mobile.innerHTML = mobileItems.map(([h, l, ic, cls = '']) => {
      const active = h === '#/' ? r === '#/' : r.startsWith(h);
      return `<a href="${h}" class="${active ? 'on ' : ''}${cls}" aria-label="${h === '#/boosters' ? 'Ouvrir un booster' : l}">${icon(ic)}<span>${l}</span></a>`;
    }).join('');
  }
  const acc = $('#head-account');
  acc.textContent = S.user ? (S.profile?.name || 'Mon compte') : 'Connexion';
  const n = notifications().length;
  const bn = $('#bell-n'); bn.hidden = !n; bn.textContent = n;
}

let refreshQueued = false;
function refresh(force = false) {
  if (refreshQueued && !force) return;
  refreshQueued = true;
  requestAnimationFrame(() => {
    refreshQueued = false;
    renderNav();
    if (S.modal) renderModal();
    if (S.lock) return;
    if (!force && route().startsWith('#/admin')) return; // ne pas effacer un formulaire en cours
    render();
  });
}
window.addEventListener('hashchange', () => { closeModal(); refresh(true); window.scrollTo(0, 0); });

function render() {
  const r = route();
  updateSeo(r);
  const v = $('#view');
  let html;
  if (r === '#/agenda') html = pageAgenda();
  else if (r === '#/boosters') html = pageBoosters();
  else if (r === '#/album') html = pageAlbum();
  else if (r === '#/saga') html = pageSaga();
  else if (r === '#/animateurs') html = pageAnimateurs();
  else if (r === '#/infos') { location.replace('#/'); html = pageHome(); }
  else if (r === '#/chabbat') html = pageChabbat();
  else if (r === '#/mentions-legales') html = pageLegalMentions();
  else if (r === '#/confidentialite') html = pagePrivacy();
  else if (r === '#/cgu') html = pageTerms();
  else if (r === '#/compte') html = pageAccount();
  else if (r.startsWith('#/admin')) html = pageAdmin();
  else html = pageHome();
  v.innerHTML = html;
  v.querySelectorAll('.pack-preview .djFoil').forEach(enablePackRotation);
  hydrate();
}

/* ============================== Cartes ============================== */
const initials = (name) => String(name || '?').split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

// Essaie d'autres extensions si la photo n'est pas trouvée (.png, .jpg, .jpeg, .webp).
window.imgFallback = (img) => {
  const alt = (img.dataset.alt || '').split('|').filter(Boolean);
  if (!alt.length) { img.style.opacity = 0; return; }
  img.src = alt.shift();
  img.dataset.alt = alt.join('|');
};

// Ancienneté : uniquement à partir d'une date confirmée (joinYear) ou d'une période renseignée (years).
function seniority(c) {
  const nowY = new Date().getFullYear();
  if (c.joinYear) {
    const y = Number(c.joinYear);
    if (y > 1900 && y <= nowY) {
      const n = nowY - y;
      return { main: `Depuis ${y}`, sub: n <= 0 ? '1re année' : plural(n, 'an', 'ans') + ' au DEJJ', year: y };
    }
  }
  if (c.years) return { main: String(c.years), sub: 'période confirmée', year: null };
  return null;
}

const cardImage = (c) => (c.image || c.imageUrl || '').trim();

function cardArt(c, lock) {
  if (lock) return '';
  const src = cardImage(c);
  if (!src) return '';
  const base = src.replace(/\.(png|jpe?g|webp)$/i, '');
  const cands = [...new Set([src, base + '.png', base + '.jpg', base + '.jpeg', base + '.webp'])];
  const pos = c.imagePos || '50% 28%';
  const zoom = c.imageZoom ? `scale(${Number(c.imageZoom)})` : '';
  return `<img src="${esc(cands[0])}" data-alt="${esc(cands.slice(1).join('|'))}" alt="${esc(c.name || 'Photo')}" loading="lazy"
    onerror="window.imgFallback(this)" style="object-position:${esc(pos)};transform:${esc(zoom)}">`;
}

// Anecdote d'abord, parcours ensuite, ancienneté enfin (ordre imposé par le cahier des charges).
function cardHTML(c, { full = false, count = 0, lock = false, tilt = true, num = 0, total = 0 } = {}) {
  const r = RAR[c.rarity] ? c.rarity : 'commune';
  const s = seniority(c);
  const career = (c.career || c.timeline || []).filter(Boolean).slice(0, full ? 4 : 3);
  const anecdote = (c.anecdote || c.quote || '').trim();
  const quoteOnly = !c.anecdote && c.quote;
  const seal = c.seal === false || lock ? '' : `<span class="tcg-seal" title="DEJJ · Un mouvement pour tous"><img src="logo-flame.png" alt="Logo DEJJ" onerror="this.replaceWith(Object.assign(document.createElement('b'),{textContent:'DEJJ'}))"></span>`;
  const ageBadge = s && s.year && !lock ? `<span class="tcg-sen" title="Année d’arrivée confirmée">DEJJ<b>${esc(String(s.year))}</b></span>` : '';
  const careerHtml = lock ? '<ul class="tcg-path"><li class="tcg-hide">Parcours à découvrir</li></ul>' : career.length
    ? `<ul class="tcg-path">${career.map((t) => {
      const m = String(t).match(/^([0-9]{4}(?:\s*[-–]\s*[0-9]{4})?)\s*:\s*(.+)$/);
      return m ? `<li><span class="yr">${esc(m[1])}</span> · ${esc(m[2])}</li>` : `<li>${esc(t)}</li>`;
    }).join('')}</ul>`
    : (full ? `<p class="tcg-nodata">Parcours à compléter par l’équipe.</p>` : '');
  return `<div class="tcg r-${r} ${full ? 'full' : 'mini'} ${lock ? 'lock' : ''} ${tilt && !lock ? 'tilt' : ''}" data-card="${esc(c.id)}">
  <div class="tcg-in">
    <div class="tcg-face">
      <div class="tcg-head"><h3>${esc(lock ? 'Carte à découvrir' : (c.name || 'Nom à compléter'))}</h3><span class="tcg-sym" title="${RAR[r].label}">${RAR[r].sym}</span></div>
      <div class="tcg-art">
        ${cardArt(c, lock)}
        ${!lock && !cardImage(c) ? '<span class="tcg-ph photo-missing">Photo à ajouter</span>' : ''}
        ${lock ? '' : seal}${lock ? '' : ageBadge}
        ${!lock && c.nickname ? `<span class="tcg-nick">Totem · ${esc(c.nickname)}</span>` : ''}
        <i class="tcg-shine"></i>
      </div>
      <div class="tcg-type"><span>${esc(c.role || CATS[c.category] || RAR[r].label)}</span>${c.years ? `<b>${esc(c.years)}</b>` : ''}</div>
      <div class="tcg-anecdote">
        <b>${quoteOnly ? 'Sa phrase' : 'Anecdote'}</b>
        <p>${esc(anecdote || 'Anecdote à compléter par l’équipe.')}</p>
      </div>
      ${careerHtml}
      ${s ? `<div class="tcg-age"><small>${s.year ? 'Ancienneté' : 'Période'}</small><b>${esc(s.main)}</b></div>` : `<div class="tcg-age"><small>Ancienneté</small><b>À confirmer</b></div>`}
      <div class="tcg-foot">
        <span class="lab"><img src="logo-flame.png" alt="Logo DEJJ" onerror="this.remove()">${esc(c.collection || 'DEJJ')}</span>
        <span class="num">${total ? `${String(num || 1).padStart(3, '0')}/${String(total).padStart(3, '0')}` : RAR[r].label}</span>
      </div>
    </div>
    <i class="tcg-holo"></i><i class="tcg-spark"></i><i class="tcg-glare"></i>
  </div>
  ${count > 1 ? `<span class="qty">×${count}</span>` : ''}</div>`;
}

function cardDetails(c) {
  const s = seniority(c);
  const career = (c.career || c.timeline || []).filter(Boolean);
  const anecdote = (c.anecdote || c.quote || '').trim();
  return `<div class="card-details">
    <p class="order-note">Anecdote parcours ancienneté</p>
    <div class="cd-block anecdote"><h4>1 · ${c.anecdote ? 'Anecdote' : 'Sa phrase'}</h4><p>${esc(anecdote || 'À compléter par l’équipe.')}</p>
      ${c.quote && c.anecdote ? `<blockquote>« ${esc(c.quote)} »${c.quoteBy ? `<cite>${esc(c.quoteBy)}</cite>` : ''}</blockquote>` : (c.quote && !c.anecdote && c.quoteBy ? `<cite style="display:block;font:.8rem var(--f-type);color:#6b6248">${esc(c.quoteBy)}</cite>` : '')}
    </div>
    <div class="cd-block"><h4>2 · Parcours</h4>
      ${career.length ? `<ul class="tl">${career.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="muted">Parcours à compléter par l’équipe.</p>'}
    </div>
    <div class="cd-block age"><h4>3 · Ancienneté</h4>
      ${s ? `<p><b>${esc(s.main)}</b>${s.sub ? ` · ${esc(s.sub)}` : ''}</p>${s.year ? '' : '<p class="muted" style="font-size:.82rem">Année d’arrivée au DEJJ non confirmée : seule la période ci-dessus est affichée.</p>'}`
        : '<p>Année d’arrivée non confirmée : à renseigner par l’équipe (aucune date n’est inventée).</p>'}
    </div>
    <p class="muted" style="font-size:.82rem">Catégorie : ${esc(CATS[c.category] || '—')} · Collection : ${esc(c.collection || 'DEJJ')} · Rareté : ${esc(RAR[c.rarity]?.label || 'Commune')}${c.role ? ` · Fonction : ${esc(c.role)}` : ''}${c.sources ? `<br>Source : ${esc(c.sources)}` : ''}${c.toVerify ? '<br>⚠️ Fiche à valider par un administrateur avant diffusion.' : ''}</p>
  </div>`;
}

/* Inclinaison 3D et reflets (cartes et paquet) */
function tiltMove(e) {
  const c = e.target.closest?.('.tilt'); if (!c) return;
  const r = c.getBoundingClientRect();
  const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
  c.classList.add('hot');
  c.style.setProperty('--mx', (x * 100).toFixed(1));
  c.style.setProperty('--my', (y * 100).toFixed(1));
  c.style.setProperty('--rx', ((0.5 - y) * 14).toFixed(1) + 'deg');
  c.style.setProperty('--ry', ((x - 0.5) * 18).toFixed(1) + 'deg');
}
function tiltEnd(e) {
  const c = e.target.closest?.('.tilt'); if (!c) return;
  if (e.relatedTarget && c.contains(e.relatedTarget)) return;
  c.classList.remove('hot');
  ['--mx', '--my', '--rx', '--ry'].forEach((p) => c.style.removeProperty(p));
}
document.addEventListener('pointermove', tiltMove, { passive: true });
document.addEventListener('pointerout', tiltEnd, { passive: true });
document.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') tiltEnd({ target: e.target, relatedTarget: null }); }, { passive: true });

/* ============================== Tirage du booster ============================== */
function rollRarity(weights) {
  const entries = Object.entries(RAR).filter(([k]) => Number(weights?.[k]) > 0);
  const total = entries.reduce((s, [k]) => s + Number(weights[k]), 0);
  if (!total) return 'commune';
  let x = Math.random() * total;
  for (const [k] of entries) { if ((x -= Number(weights[k])) < 0) return k; }
  return entries[0][0];
}
function poolFor(rarity) {
  const exact = packPool().filter((c) => c.rarity === rarity);
  if (exact.length) return exact;
  // Repli : rareté la plus proche disponible (on ne fabrique jamais de carte).
  const order = ['legendaire', 'epique', 'rare', 'commune'];
  const i = order.indexOf(rarity);
  for (let j = i + 1; j < order.length; j++) { const p = packPool().filter((c) => c.rarity === order[j]); if (p.length) return p; }
  for (let j = i - 1; j >= 0; j--) { const p = packPool().filter((c) => c.rarity === order[j]); if (p.length) return p; }
  return packPool();
}
function pickFrom(pool, avoid) {
  if (!pool.length) return null;
  const fresh = pool.filter((c) => !avoid.has(c.id));
  const src = fresh.length ? fresh : pool;
  return src[Math.floor(Math.random() * src.length)];
}
// mode 'card' : chaque carte est tirée avec ses propres probabilités depuis le pool complet.
// mode 'pack' : un seul tirage de rareté détermine la rareté dominante du booster (dernière carte ≥ rare si activé).
function drawPack(model) {
  const cfg = boosterCfg();
  const pool = packPool();
  if (!pool.length) return [];
  const out = [], used = new Set();
  const n = Math.max(1, Math.min(20, Number(cfg.packSize) || 5));
  if (cfg.mode === 'pack') {
    const main = model || rollRarity(cfg.packOdds);
    for (let i = 0; i < n; i++) {
      let r = main;
      if (i === n - 1 && cfg.minRareLast && main === 'commune') r = 'rare';
      const c = pickFrom(poolFor(r), used);
      if (c) { out.push(c); used.add(c.id); }
    }
  } else {
    for (let i = 0; i < n; i++) {
      let r = rollRarity(cfg.perCard);
      if (i === n - 1 && cfg.minRareLast && r === 'commune') r = 'rare';
      const c = pickFrom(poolFor(r), used);
      if (c) { out.push(c); used.add(c.id); }
    }
  }
  return out;
}
// Le premier booster du jour : jour calendaire local (Europe/Paris), indépendant du fuseau de l'appareil en pratique.
function currentBoosterDayKey() { return localDay(); }
function canOpenBooster() {
  if (!S.user) return false;
  if (isAdmin()) return true; // l'administrateur peut ouvrir autant de boosters qu'il le souhaite
  if (S.boosterLog) return false;
  return (S.profile?.lastBoosterDay || 0) < utcKey();
}
function nextBoosterText() {
  const d = new Date();
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0);
  return `Prochain booster gratuit demain à minuit (dans ${Math.max(1, Math.round((next - d) / 36e5))} h).`;
}

/* ============================== Page : Accueil ============================== */
function eventDate(e) {
  const date = toDate(e?.date);
  return date instanceof Date && Number.isFinite(date.getTime()) ? date : null;
}
function upcomingEvents() {
  const now = Date.now() - 3 * 36e5;
  return S.events
    .map((event) => ({ event, date: eventDate(event) }))
    // Les événements publiés sont communs à l'agenda : la délégation est affichée
    // dans la fiche, mais ne doit pas masquer un événement public à l'accueil.
    .filter(({ event, date }) => event.published === true && date && date.getTime() >= now)
    .sort((a, b) => a.date - b.date)
    .map(({ event }) => event);
}

// Compteurs publics par événement (document events/{id}/stats/public) : aucune donnée personnelle.
function evCounts(ev) {
  const c = S.rsvpCounts[ev.id] || {};
  const yes = Number(c.yes) || 0, no = Number(c.no) || 0, wait = Number(c.wait) || 0;
  const capN = Number(ev.capacity) || 0;
  const confirmedN = capN ? Math.min(yes, capN) : yes;
  const waitN = capN ? Math.max(0, yes - capN) + wait : wait;
  return { yes, no, wait, capN, confirmedN, waitN, left: capN ? Math.max(0, capN - confirmedN) : null };
}
// Statut de l'utilisateur courant, à partir de ses propres inscriptions uniquement.
function evStats(ev) {
  const c = evCounts(ev);
  const mine = S.user ? (S.myRsvps || []).find((r) => (r._eventId || r.eventId) === ev.id) : null;
  const myStatus = !mine ? null : mine.answer === 'no' ? 'no' : mine.answer === 'wait' ? 'wait'
    : c.capN && c.left === 0 && (mine.answer === 'yes') ? (S.rsvpNames[ev.id] ? 'yes' : 'yes') : 'yes';
  let waitRank = 0;
  if (mine && mine.answer === 'wait') waitRank = Math.max(1, c.waitN - c.wait + c.wait);
  if (mine && mine.answer === 'yes' && c.capN && c.left === 0) waitRank = Math.max(1, c.waitN);
  return {
    ...c, mine, myStatus, waitRank,
    confirmed: { length: c.confirmedN }, waitlist: { length: c.waitN }, no: { length: c.no }
  };
}

function participantList(ev) {
  const names = S.rsvpNames[ev.id];
  if (!names || !names.size) return '<p class="muted">Aucun nom enregistré pour le moment.</p>';
  const list = [...names.values()].filter((r) => r && r.name);
  const yes = list.filter((r) => r.answer !== 'wait' && r.answer !== 'no');
  const wait = list.filter((r) => r.answer === 'wait');
  return `<div class="people">${yes.slice(0, 200).map((r) => `<span class="chip y">${esc(r.name)}${r.delegation ? ` · ${esc(r.delegation)}` : ''}</span>`).join('')}</div>
    ${wait.length ? `<p class="type" style="margin:.4rem 0 0">En attente</p><div class="people">${wait.map((r, i) => `<span class="chip">${i + 1}. ${esc(r.name)}${r.delegation ? ` · ${esc(r.delegation)}` : ''}</span>`).join('')}</div>` : ''}`;
}

function eventRow(ev) {
  const d = toDate(ev.date); const st = evStats(ev);
  const places = st.capN ? (st.left ? `${plural(st.left, 'place')} restante${st.left > 1 ? 's' : ''}` : 'Complet') : 'Places illimitées';
  const chip = st.myStatus === 'yes' ? '<span class="chip g">Tu participes</span>'
    : st.myStatus === 'wait' ? '<span class="chip y">Liste d’attente</span>'
      : st.myStatus === 'no' ? '<span class="chip">Absent</span>' : '';
  const img = ev.image ? `<span class="ev-thumb"><img src="${esc(ev.image)}" alt="${esc(ev.title || 'Image de l’événement')}" loading="lazy"></span>` : '';
  return `<button class="event" style="display:grid;grid-template-columns:${ev.image ? '60px 64px minmax(0,1fr)' : '60px minmax(0,1fr)'};align-items:center;background:#fff;gap:12px;border-radius:12px" data-act="event" data-id="${esc(ev.id)}">
    ${img}
    <div class="datebox"><small>${esc(d.toLocaleDateString('fr-FR', { month: 'short' }))}</small><b>${d.getDate()}</b><small>${esc(d.toLocaleDateString('fr-FR', { weekday: 'short' }))}</small></div>
    <div style="flex:1;min-width:0"><h3>${esc(ev.title)}</h3>
      <div class="meta">${fmtTime(d)} · ${esc(ev.place || 'Lieu à préciser')}${ev.delegation ? ` · ${esc(ev.delegation)}` : ''}</div>
      <div class="row" style="margin-top:.4rem"><span class="chip o">${places}</span>${S.user ? `<span class="chip">${plural(st.confirmed.length, 'inscrit')}</span>` : ''}${chip}</div>
    </div></button>`;
}

function anecdoteOfDay() {
  const today = localDay();
  const authored = (S.anecdotes || []).filter((a) => a.published !== false && a.id !== 'bienvenue');
  const list = authored.length ? authored : SAGA_TESTIMONIALS;
  if (!list.length) return null;
  const scheduled = list.find((a) => a.date === today);
  if (scheduled) return scheduled;
  return list[dayNumber() % list.length];
}
function sagaUrlFor(an) {
  const seed = SAGA_TESTIMONIALS.find((item) =>
    String(item.id) === String(an?.id) || (an?.title && norm(item.title) === norm(an.title))
  );
  return seed?.url || 'https://www.dejjlasaga.com/fr/temoignages.php';
}

function pageHome() {
  const evs = upcomingEvents().slice(0, 3);
  const dc = S.dayCard || dailyCard();
  const an = anecdoteOfDay();
  const sagaUrl = an ? sagaUrlFor(an) : '#/saga';
  const all = visibleCards();
  const ownedCards = all.filter((c) => S.collection?.has(c.id)).slice(0, 3);
  const memberName = S.profile?.name || S.user?.displayName || S.user?.email?.split('@')[0] || 'Bienvenue';
  const roleName = ROLES[myRole()]?.label || 'Membre';
  const featured = evs[0];
  const featuredDate = featured ? toDate(featured.date) : null;
  const featuredPct = featured && Number(featured.capacity) > 0
    ? Math.min(100, Math.round((evCounts(featured).confirmedN / Number(featured.capacity)) * 100)) : null;
  const news = activeNews().slice(0, 3);
  return `
  <div class="home-mobile">
    <section class="mobile-welcome">
      <div class="mobile-welcome-copy">
        <span class="mobile-eyebrow">${S.user ? 'Ravi de te retrouver' : 'Bienvenue dans la communauté'}</span>
        <h1>Bonjour, ${esc(memberName)} !</h1>
        <span class="mobile-role">${esc(roleName)}</span>
      </div>
      <button class="mobile-notif" data-act="notifs" aria-label="Voir les notifications">${icon('bell')}${notifications().length ? `<span>${notifications().length}</span>` : ''}</button>
    </section>
    <section class="mobile-brandline">
      <img src="logo-flame.png" alt="Logo DEJJ">
      <div><strong>DEJJ COMMUNITY</strong><small>Le réseau de la jeunesse DEJJoise</small></div>
    </section>

    <section class="mobile-shabbat-panel">
      <div class="mobile-section-head"><span>Chabbat & vie juive</span><a href="#/chabbat">Tout voir</a></div>
      <div class="mobile-shabbat-content">
        <div class="mobile-shabbat-title">Prochain Chabbat · ${esc(S.del)}</div>
        <div id="js-shabbat-mobile" data-mini="1">Chargement des horaires…</div>
        <a class="mobile-shabbat-link" href="#/chabbat">Horaires, paracha et infos communautaires</a>
      </div>
    </section>

    <nav class="mobile-shortcuts" aria-label="Accès rapides">
      <a href="#/agenda"><span class="mobile-shortcut-icon">${icon('calendar')}</span><strong>Agenda</strong><small>Les activités</small></a>
      <a href="#/album"><span class="mobile-shortcut-icon">${icon('album')}</span><strong>Album & cartes</strong><small>${S.collection?.size || 0} débloquée(s)</small></a>
      <a href="#/chabbat"><span class="mobile-shortcut-icon">${icon('candle')}</span><strong>Chabbat</strong><small>${esc(S.del)}</small></a>
      <a href="#/compte"><span class="mobile-shortcut-icon">${icon('user')}</span><strong>Mon espace</strong><small>${S.user ? 'Mon profil' : 'Connexion'}</small></a>
    </nav>

    ${evs.length ? `<section class="mobile-home-section">
      <div class="mobile-section-head"><h2>Événements à la une</h2><a href="#/agenda">Voir l’agenda</a></div>
      <button class="mobile-featured-event" data-act="event" data-id="${esc(featured.id)}">
        ${featured.image ? `<img class="mobile-featured-image" src="${esc(featured.image)}" alt="${esc(featured.title || 'Image de l’événement')}" loading="lazy">` : `<div class="mobile-featured-image mobile-event-placeholder">${icon('calendar')}</div>`}
        <span class="mobile-featured-copy">
          <strong>${esc(featured.title)}</strong>
          <small>${esc(featuredDate.toLocaleDateString('fr-FR',{day:'numeric',month:'long'}))}${featured.place ? ' · '+esc(featured.place) : ''}</small>
          <span class="mobile-event-status">${featured.registrationOpen === false ? 'Inscriptions fermées' : featured.registrationUrl || S.user ? 'Inscriptions ouvertes' : 'Connecte-toi pour t’inscrire'}</span>
          ${featuredPct !== null ? `<span class="mobile-progress"><i style="width:${featuredPct}%"></i></span><small>${featuredPct}% des places réservées</small>` : ''}
          <span class="mobile-event-cta">Découvrir l’événement</span>
        </span>
      </button>
      ${evs.slice(1,3).map((ev) => `<button class="mobile-event-row" data-act="event" data-id="${esc(ev.id)}"><span>${icon('calendar')}</span><span><strong>${esc(ev.title)}</strong><small>${esc(fmtDay(toDate(ev.date)))} · ${esc(ev.place || 'Lieu à préciser')}</small></span><b></b></button>`).join('')}
    </section>` : ''}

    <section class="mobile-home-section mobile-collection-section">
      <div class="mobile-section-head"><h2>Mon album & cartes</h2><a href="#/album">Ouvrir l’album</a></div>
      <div class="mobile-collection-summary"><span>${icon('album')}</span><strong>${S.collection?.size || 0} / ${all.length}</strong><small>cartes débloquées</small><a href="#/boosters">Ouvrir un booster </a></div>
      <div class="mobile-card-strip">
        ${ownedCards.length ? ownedCards.map((c) => `<button class="mobile-card-tile" data-act="card" data-id="${esc(c.id)}">${cardImage(c) ? `<img src="${esc(cardImage(c))}" alt="Carte DEJJ : ${esc(c.name || 'sans nom')}" loading="lazy">` : '<span class="mobile-card-placeholder">DEJJ</span>'}<strong>${esc(c.name || 'Carte DEJJ')}</strong></button>`).join('') : '<p class="mobile-empty">Tes premières cartes t’attendent dans les boosters.</p>'}
      </div>
    </section>

    <section class="mobile-home-section mobile-history-section">
      <div class="mobile-section-head"><h2>L’histoire du DEJJ</h2><a href="#/saga">Toute l’histoire</a></div>
      <ul class="dejj-history-points">
        <li><b>1949 · Fondation au Maroc</b><span>Naissance du DEJJ et premières activités éducatives.</span></li>
        <li><b>1962 · L’arrivée en France</b><span>Accueil des familles juives d’Afrique du Nord à Marseille, Lyon et Paris.</span></li>
        <li><b>ALEH DEJJ · Un réseau pour la vie</b><span>Transmission entre générations et engagement des anciens.</span></li>
      </ul>
    </section>

    ${an ? `<section class="mobile-home-section mobile-saga-card">
      <div class="mobile-section-head"><h2>Anecdote du jour</h2><span class="mobile-saga-label">DEJJ La Saga</span></div>
      ${an.year ? `<p class="mobile-saga-year">${esc(an.year)}</p>` : ''}
      <h3>${esc(an.title || 'Une anecdote de la Saga')}</h3>
      <p>${esc(an.body || an.summary || '')}</p>
      <a class="mobile-saga-link" href="${esc(sagaUrl)}" ${sagaUrl.startsWith('http') ? 'target="_blank" rel="noopener noreferrer"' : ''}>Lire dans DEJJ La Saga</a>
    </section>` : ''}
    ${news.length ? `<section class="mobile-home-section">
      <div class="mobile-section-head"><h2>Actualités</h2><button data-act="notifs">Notifications</button></div>
      ${news.map((n) => `<article class="mobile-news-item"><span class="mobile-news-dot"></span><div><strong>${esc(n.title)}</strong><p>${esc(n.body)}</p></div></article>`).join('')}
    </section>` : ''}
  </div>

  <div class="home-desktop">
    <section class="desktop-hero">
      <span class="desktop-date">${esc(fmtDay(new Date()))}</span>
      ${cut('DEJJ Community', 'big')}
      <p>Événements, cartes à collectionner, mémoire de l’association : toute la communauté au même endroit.</p>
      <div class="desktop-hero-actions">
        <span>${!S.user ? 'Ton booster du jour t’attend.' : canOpenBooster() ? 'Ton booster du jour t’attend.' : 'Booster du jour déjà ouvert.'}</span>
        <a class="btn desktop-gold-btn" href="#/boosters">${S.user && canOpenBooster() ? 'Ouvrir mon booster' : 'Voir les boosters'}</a>
        <a class="btn desktop-outline-btn" href="#/agenda">Voir l’agenda</a>
      </div>
      <div class="desktop-hero-mark" aria-label="Logos DEJJ"><div class="desktop-hero-logo-stack" aria-hidden="true"><img src="logo-flame.png" alt="Logo DEJJ"><img src="logo-flame.png" alt="Logo DEJJ"><img src="logo-flame.png" alt="Logo DEJJ"><img src="logo-flame.png" alt="Logo DEJJ"><img src="logo-flame.png" alt="Logo DEJJ"></div><span><b>DEJJ</b><small>Un mouvement pour tous</small></span></div>
    </section>

    <div class="desktop-feature-grid">
      <section class="desktop-panel desktop-saga">
        <div class="desktop-panel-heading">          <h2>Anecdote du jour</h2>
          ${an?.region ? `<span class="desktop-tag">${esc(an.region)}</span>` : ''}
        </div>
        ${an ? `
          <h3>${esc(an.year || '')} · ${esc(an.title)}</h3>
          ${an.image || an.photo || an.imageUrl ? `<img class="desktop-saga-image" src="${esc(an.image || an.photo || an.imageUrl)}" alt="${esc(an.title || 'Anecdote historique du DEJJ')}" loading="lazy">` : ''}
          <p>${esc(an.body || an.summary || '')}</p>
          ${sagaUrl.startsWith('http') ? `<a class="desktop-text-link" href="${esc(sagaUrl)}" target="_blank" rel="noopener noreferrer">Lire dans DEJJ La Saga</a>` : `<a class="desktop-text-link" href="#/saga">Découvrir DEJJ La Saga</a>`}
          ${an.category ? `<span class="desktop-tag desktop-saga-tag">${esc(an.category)} · Archives DEJJ</span>` : ''}
        ` : '<p class="muted">Une anecdote de la Saga sera publiée ici chaque jour.</p>'}
      </section>

      <div class="desktop-right-stack">
        <section class="desktop-panel desktop-shabbat">
          <span class="desktop-eyebrow">Chabbat · ${esc(S.del)}</span>
          <div id="js-shabbat-desktop" data-mini="1">Chargement des horaires…</div>
          <a href="#/chabbat">Horaires et paracha</a>
        </section>
${evs.length ? `<section class="desktop-panel desktop-events">
          <h2>Prochains événements</h2>
          <div class="events">${evs.slice(0,2).map(eventRow).join('')}</div>
          <a class="desktop-agenda-link" href="#/agenda">▣ Consulter l’agenda complet</a>
        </section>` : ''}
      </div>
    </div>

    <section class="desktop-panel desktop-history">
      <div class="desktop-history-heading">
        <h2>Mémoire · Depuis 1949 — L’histoire du DEJJ</h2>
      </div>
      <ul class="dejj-history-points">
        <li><b>1949 · Fondation au Maroc</b><span>Création du Département Éducatif de la Jeunesse Juive, avec des activités éducatives, la formation des cadres et les premiers camps d’été.</span></li>
        <li><b>1962 · L’arrivée en France</b><span>Accueil et accompagnement des familles juives d’Afrique du Nord, notamment à Marseille, Lyon et Paris.</span></li>
        <li><b>ALEH DEJJ · Un réseau pour la vie</b><span>Transmission entre générations, mémoire du mouvement et engagement continu des anciens.</span></li>
      </ul>
      <a class="desktop-text-link" href="#/saga">Découvrir toute l’histoire et les archives</a>
    </section>

    <section class="desktop-news">
      <h2>Actualités du moment — Les nouvelles de la communauté</h2>
      <div>${activeNews().length ? activeNews().slice(0, 6).map(newsItem).join('') : '<p>Aucune actualité en cours. <span class="desktop-tag">Info communauté</span></p>'}</div>
    </section>
  </div>`;
}
function pageSaga() {
  const chapters = [
    { date: '1949–1960', title: 'Les débuts au Maroc', paragraphs: [
      'Le Département Éducatif de la Jeunesse Juive naît au Maroc en 1949, autour d’Edgar Guedj, connu dans le mouvement sous le totem « Lynclair ». Des cadres issus notamment des Éclaireurs Israélites de France s’engagent avec des institutions et des éducateurs locaux pour organiser une action de jeunesse à grande échelle.',
      'Le projet associe éducation populaire, vie juive, activités collectives et formation de responsables. Selon le récit historique de DEJJ La Saga, le mouvement rassemble bientôt plus de 750 responsables et encadre environ 4 000 enfants. Des unités de jeunesse, des foyers socio-éducatifs et des centres de vacances complètent le réseau.',
      'Après l’indépendance du Maroc en 1956, le contexte change et oblige les équipes à adapter leur action. Elles poursuivent leur travail éducatif et communautaire dans une période de transformations profondes pour les communautés juives du pays.'
    ]},
    { date: '1961–1963', title: 'Une nouvelle mission en France', paragraphs: [
      'Au début des années 1960, les bouleversements en Afrique du Nord et la fin de la guerre d’Algérie entraînent l’arrivée en France de nombreuses familles juives. L’accueil des enfants et des adolescents devient un besoin immédiat.',
      'En 1962, le Fonds Social Juif Unifié demande au DEJJ de mettre son expérience éducative au service de cette jeunesse. Edgar Guedj présente un plan d’action qui est adopté par le FSJU. Des cadres du Maroc rejoignent la France et organisent des haltes d’enfants, des centres aérés et des séjours de vacances.',
      'En 1963, le mouvement inaugure un premier Centre communautaire à Paris, qui accueille aussi les équipes nationale et régionale. Des délégations se développent ensuite à Marseille, Lyon, Nice, Toulouse et dans d’autres territoires.'
    ]},
    { date: 'Années 1960', title: 'Grandir, former et transmettre', paragraphs: [
      'Le DEJJ adapte ses propositions aux âges et aux besoins : unités communautaires, REDEF, Pionniers et Jeune Action Communautaire (JAC). Les activités, les séjours et les rencontres donnent aux jeunes des occasions de prendre des responsabilités et de construire une vie collective.',
      'La formation des animateurs et des cadres occupe une place essentielle. Des stages et rassemblements, notamment à Boltigen, Gwatt et Messery, contribuent à transmettre des méthodes éducatives et une culture de l’engagement. Les séjours à Levens, La Tour de Mare, La Mure ou Ashkelon marquent la mémoire de nombreuses générations.',
      'Le mouvement réunit des jeunes aux histoires diverses. Il cherche à bâtir une communauté ouverte sur la société française, attachée à la transmission juive et solidaire d’Israël.'
    ]},
    { date: '1965–1967', title: 'Un engagement communautaire affirmé', paragraphs: [
      'Le Congrès Aleph de 1965 contribue à formuler l’idée d’un sionisme communautaire : un engagement à la fois enraciné dans la société française et tourné vers Israël. La JAC adopte également des orientations qui structurent l’engagement de ses jeunes militants.',
      'Après la guerre des Six Jours en 1967, la solidarité avec Israël et l’implication communautaire prennent une place renouvelée dans les discussions et les actions du mouvement.'
    ]},
    { date: '1972–fin des années 1970', title: 'ALEH DEJJ : une aventure collective en Israël', paragraphs: [
      'L’idée d’ALEH DEJJ prend forme lors du rassemblement Nitsavim de Pessah 1972, où des cadres rencontrent des responsables et intellectuels en Israël. Le projet veut former des professionnels de l’éducation et du travail social, capables de prolonger les méthodes et les valeurs du DEJJ.',
      'À partir de 1973, plusieurs promotions s’engagent dans des quartiers de Jérusalem, notamment à Shmuel Hanavi, à travers des foyers éducatifs, des ludothèques, des fêtes populaires et des camps. À la fin des années 1970, des membres s’installent aussi à Safed et poursuivent leur engagement dans l’éducation, le social et la culture.'
    ]},
    { date: '1995', title: 'Nitsavim 2 et le retour aux origines', paragraphs: [
      'En 1995, des anciens du DEJJ du Maroc et de France se retrouvent en Israël lors d’un second rassemblement Nitsavim. La même année, des responsables et anciens cadres retournent au Maroc, notamment à Fès, Meknès, Rabat et Casablanca, sur les lieux où le mouvement s’est développé.',
      'Ces rencontres font vivre la mémoire des équipes et des centres de vacances, et renouent des liens entre générations.'
    ]},
    { date: 'Aujourd’hui', title: 'Une histoire qui se poursuit', paragraphs: [
      'L’histoire du DEJJ se lit aussi dans les parcours de ses anciens, les témoignages, les photos et les souvenirs des délégations. Les équipes d’aujourd’hui en prolongent l’esprit par leurs activités, leurs formations et leur engagement auprès des jeunes.',
      'Les dates et les récits présentés ici synthétisent les archives de DEJJ La Saga. Les témoignages peuvent refléter des souvenirs personnels et des points de vue différents ; la mémoire collective continue de s’enrichir.'
    ]}
  ];
  return `<section class="saga-hero"><span class="saga-eyebrow">DEJJ COMMUNITY · MÉMOIRE VIVANTE</span><h1>Toute l’histoire du DEJJ</h1><p>Du Maroc à la France, jusqu’en Israël : une aventure éducative et humaine transmise de génération en génération.</p><div class="saga-hero-tags"><span>Maroc</span><span>France</span><span>Israël</span><span>Depuis 1949</span></div></section>
    <nav class="saga-toc" aria-label="Parcourir les périodes de l’histoire"><span class="saga-toc-label">Parcourir l’histoire</span><div class="saga-toc-periods">${chapters.map((c,i)=>`<button type="button" data-act="jump-saga" data-target="saga-chapter-${i}">${esc(c.date)}</button>`).join('')}</div></nav>
    <div class="saga-timeline">${chapters.map((c,i) => `<section class="block saga-chapter" id="saga-chapter-${i}"><div class="saga-chapter-index">CHAPITRE ${String(i+1).padStart(2,'0')}</div><div class="saga-date">${esc(c.date)}</div><div class="saga-chapter-content"><h2 class="serif">${esc(c.title)}</h2>${c.paragraphs.map(p => `<p>${esc(p)}</p>`).join('')}</div></section>`).join('')}</div>
    <section class="saga-source"><div class="saga-source-mark">DEJJ</div><div><span class="saga-eyebrow">POUR ALLER PLUS LOIN</span><h2>Les archives et les voix de celles et ceux qui l’ont vécu</h2><p>Cette page propose une synthèse chronologique. Les témoignages, portraits et archives photographiques de DEJJ La Saga complètent cette mémoire.</p><a class="btn" href="https://www.dejjlasaga.com/fr/story.php" target="_blank" rel="noopener noreferrer">Explorer les archives DEJJ</a></div></section>
    <p class="saga-back"><a class="btn alt" href="#/">Retour à l’accueil</a></p>`;
}

function activeNews() {
  const now = Date.now();
  return (S.news || []).filter((n) => {
    if (n.published === false) return false;
    const end = toDate(n.expiresAt);
    return !end || end.getTime() > now;
  }).sort((a, b) => (toDate(b.createdAt) || 0) - (toDate(a.createdAt) || 0));
}
function newsItem(n) {
  const d = toDate(n.createdAt);
  return `<article class="timeline-item"><h3>${esc(n.title)}</h3>${d ? `<div class="muted type">${esc(fmtDay(d))}</div>` : ''}<p>${esc(n.body).replace(/\n/g, '<br>')}</p></article>`;
}

/* ============================== Page : Agenda ============================== */
function pageAgenda() {
  const evs = upcomingEvents();
  const past = S.events
    .map((event) => ({ event, date: eventDate(event) }))
    .filter(({ event, date }) => event.published === true && date && !evs.includes(event))
    .sort((a, b) => b.date - a.date)
    .slice(0, 6)
    .map(({ event }) => event);
  let html = `<span class="kicker">Calendrier · Marseille</span>${cut('Agenda', 'big')}`;
  if (!S.user) html += `<div class="block" style="margin-top:1rem"><p>Connecte-toi pour t’inscrire aux événements et voir les places restantes.</p><a class="btn" href="#/compte">Connexion</a></div>`;
  if (!evs.length) html += '<div class="empty" style="margin-top:1rem">Aucun événement à venir.</div>';
  let lastMonth = '';
  evs.forEach((e) => {
    const m = fmtMonth(toDate(e.date));
    if (m !== lastMonth) { html += `<div class="month">${esc(m)}</div>`; lastMonth = m; }
    html += `<div class="events" style="margin-bottom:.8rem">${eventRow(e)}</div>`;
  });
  if (past.length) html += `<h3 class="sec-title type">Événements passés</h3><div class="events" style="opacity:.7">${past.map(eventRow).join('')}</div>`;
  return html;
}

function renderModal() {
  const m = $('#modal');
  if (!S.modal) { m.hidden = true; m.innerHTML = ''; return; }
  m.hidden = false;
  let inner = '';
  if (S.modal.type === 'event') {
    const ev = S.events.find((e) => e.id === S.modal.id);
    if (!ev) { closeModal(); return; }
    const d = toDate(ev.date); const st = evStats(ev);
    let actions = '';
    const registrationEnabled = ev.registrationOpen !== false;
    const registrationUrl = safeExternalUrl(ev.registrationUrl);
    if (!registrationEnabled) actions = '<p class="muted">Les inscriptions ne sont pas ouvertes pour cet événement.</p>';
    else if (registrationUrl) actions = `<a class="btn" href="${esc(registrationUrl)}" target="_blank" rel="noopener noreferrer">S’inscrire</a>`;
    else if (ev.registrationUrl) actions = '<p class="muted">Lien d’inscription indisponible : adresse HTTPS invalide.</p>';
    else if (!S.user) actions = '<a class="btn" href="#/compte">Connecte-toi pour participer</a>';
    else if (st.capN) {
      actions = st.myStatus === 'yes' || st.myStatus === 'wait'
        ? `<button class="btn navy" data-act="rsvp" data-id="${esc(ev.id)}" data-ans="no">Me désister</button>`
        : `<button class="btn" data-act="rsvp" data-id="${esc(ev.id)}" data-ans="${st.left ? 'yes' : 'wait'}">${st.left ? 'Je participe' : 'Rejoindre la liste d’attente'}</button>`;
    } else {
      actions = `<button class="btn ${st.myStatus === 'yes' ? '' : 'alt'}" data-act="rsvp" data-id="${esc(ev.id)}" data-ans="yes">${st.myStatus === 'yes' ? '✓ ' : ''}Je participe</button>
                 <button class="btn ${st.myStatus === 'no' ? 'navy' : 'alt'}" data-act="rsvp" data-id="${esc(ev.id)}" data-ans="no">${st.myStatus === 'no' ? '✓ ' : ''}Je ne participe pas</button>`;
    }
    const status = st.myStatus === 'yes' ? '<p class="good">Ta participation est confirmée.</p>'
      : st.myStatus === 'wait' ? `<p class="bad" style="color:#b36b00">Tu es en liste d’attente (position ${st.waitRank}). L’équipe devra traiter les désistements et recontacter les personnes en attente.</p>` : '';
    const pct = st.capN ? Math.min(100, Math.round((st.confirmed.length / st.capN) * 100)) : 0;
    const canSee = canSeeRsvps() && S.user;
    inner = `<button class="x" data-act="close" aria-label="Fermer">✕</button>
      ${ev.image ? `<img src="${esc(ev.image)}" alt="${esc(ev.title || 'Image de l’événement')}" class="ev-hero">` : ''}
      <span class="kicker">${esc(fmtDay(d))} · ${fmtTime(d)}${ev.endDate ? ` ${fmtTime(toDate(ev.endDate))}` : ''}</span>
      <h2 class="serif" style="font-size:1.8rem;margin:.5rem 0">${esc(ev.title)}</h2>
      <p class="type">${esc(ev.place || 'Lieu à préciser')}${ev.delegation ? ` · ${esc(ev.delegation)}` : ''}</p>
      ${ev.animators?.length ? `<p><b>Animateurs :</b> ${ev.animators.map(esc).join(', ')}</p>` : ''}
      <p>${esc(ev.description || '').replace(/\n/g, '<br>')}</p>
      ${S.user ? (st.capN ? `<div class="bar"><i style="width:${pct}%"></i></div><p><b>${st.confirmed.length}</b> ${st.confirmed.length > 1 ? 'inscrits' : 'inscrit'} sur ${st.capN} · ${st.left ? `<b>${plural(st.left, 'place')} restante${st.left > 1 ? 's' : ''}</b>` : '<b>Complet</b>'}${st.waitlist.length ? ` · ${st.waitlist.length} en attente` : ''}</p>`
        : `<p><span class="chip g">${plural(st.confirmed.length, 'présent')}</span> <span class="chip r">${plural(st.no.length, 'absent')}</span></p>`) : '<p class="muted">Connecte-toi pour voir les inscriptions.</p>'}
      ${status}
      <div class="row" style="margin:.8rem 0">${actions}</div>
      ${canSee && st.confirmedN ? `<h3 class="type">Participants (${st.confirmedN})</h3>${participantList(ev)}` : ''}
      ${canSee && st.waitN ? `<h3 class="type">Liste d’attente (${st.waitN})</h3><p class="muted">Les noms sont protégés : consulte la liste complète dans l’export CSV/Excel.</p>` : ''}
      `;
  } else if (S.modal.type === 'card') {
    const c = cardById(S.modal.id); if (!c) { closeModal(); return; }
    const all = visibleCards();
    const owned = S.collection.has(c.id) || can('admin');
    if (!owned && S.user) {
      inner = `<button class="x" data-act="close" aria-label="Fermer">✕</button>
        <div style="padding-top:1.2rem;width:min(300px,100%);margin:0 auto">${cardHTML(c, { full: true, lock: true })}</div>
        <div class="card-details"><h3 class="serif" style="font-size:1.3rem">Carte non encore découverte</h3>
          <p>Aperçu : « ${esc((c.anecdote || c.quote || '').slice(0, 120))}${(c.anecdote || '').length > 120 ? '…' : ''} »</p>
          <p class="muted">Ouvre des boosters pour compléter ton album : le parcours complet et l’ancienneté se révèlent quand tu obtiens la carte.</p>
          <a class="btn" href="#/boosters" data-act="close">Ouvrir le booster du jour</a></div>`;
      m.innerHTML = `<div class="modal-in${m.type === 'notifs' ? ' notification-modal' : ''}">${inner}</div>`; return;
    }
    inner = `<button class="x" data-act="close" aria-label="Fermer">✕</button><div style="padding-top:1.2rem;width:min(310px,100%);margin:0 auto">${cardHTML(c, { full: true, count: S.collection.get(c.id)?.count || 0, num: all.indexOf(c) + 1, total: all.length })}</div>${cardDetails(c)}`;
  } else if (S.modal.type === 'notifs') {
    const ns = notifications();
    inner = `<button class="x" data-act="close" aria-label="Fermer">✕</button>${cut('Notifications', 'mid')}
      <div class="notification-list">${ns.length ? ns.map((n) => `<div class="notification-item"><span class="notification-text">${esc(n.text)}</span>${safeInternalHref(n.href) ? `<a class="btn btn-small" href="${safeInternalHref(n.href)}">Voir</a>` : ''}</div>`).join('') : '<p class="muted">Rien de nouveau pour le moment.</p>'}</div>`;
  }
  m.innerHTML = `<div class="modal-in">${inner}</div>`;
}
function openModal(m) {
  S.modal = m; renderModal();
  if (m.type === 'event' && canSeeRsvps() && !DEMO) loadRsvpNames([m.id]);
}
function closeModal() { S.modal = null; renderModal(); }

/* ============================== Page : Boosters ============================== */
function pageBoosters() {
  const cfg = boosterCfg();
  const ok = canOpenBooster();
  const pool = packPool();
  const owned = [...S.collection.keys()].filter((id) => packPool().some((c) => c.id === id)).length;
  const rarLine = `<div class="odds">${Object.entries(RAR).map(([k, v]) => `<div class="odd r-${k}"><b>${cfg.perCard[k] ?? 0} %</b><span>${v.label}</span></div>`).join('')}</div>`;
  return `<span class="kicker">${isAdmin() ? 'Ouvertures illimitées pour l’administrateur' : 'Un booster gratuit par jour'}</span>${cut('Boosters', 'big')}
  <div class="block" style="margin-top:1.2rem;text-align:center">
    <div class="pack-preview"><div class="booster-rotation-stage">${packHTML("booster-preview")}</div></div>
    <button class="btn ghost btn-small booster-spin-toggle" type="button" data-act="toggle-pack-spin" data-pack="booster-preview" aria-pressed="false">Pause rotation</button>
    <p class="serif" style="font-size:1.2rem">${cfg.packSize} cartes par booster${cfg.minRareLast ? ', la dernière au moins rare' : ''}.</p>
    ${!S.user ? '<a class="btn" href="#/compte">Se connecter pour ouvrir</a>'
      : ok ? '<button class="btn" data-act="openpack">Ouvrir mon booster</button>'
        : `<p class="chip y" style="font-size:.9rem">Déjà ouvert aujourd’hui · ${esc(nextBoosterText())}</p>`}
    <p class="muted" style="margin-top:1rem">${isAdmin() ? 'Mode administrateur : ouvertures illimitées, sans quota quotidien.' : 'Un seul booster gratuit par jour et par compte. Le tirage est enregistré sur ton compte.'}</p>
  </div>
  ${S.user ? `<div class="progress" style="margin-top:1.2rem"><b class="type">${owned} / ${pool.length} cartes découvertes</b><div class="bar"><i style="width:${pool.length ? Math.round((owned / pool.length) * 100) : 0}%"></i></div><a class="btn btn-small" href="#/album">Mon album</a></div>` : ''}
  <h3 class="sec-title type">Probabilités affichées (par carte)</h3>
  ${rarLine}
  <p class="muted">${cfg.mode === 'card' ? 'Les probabilités s’appliquent à chaque carte du booster.' : 'Un tirage unique par booster détermine la rareté dominante du paquet.'} Elles sont modifiables par l’administrateur (Admin Boosters), sans modifier le code.</p>
  <h3 class="sec-title type">Les niveaux de rareté</h3>
  <p class="muted">La rareté indique à quelle fréquence une carte peut être obtenue, pas sa catégorie : une carte peut parler d’une personne, d’un animateur, d’un objet, d’un lieu, d’un rituel ou d’un événement.</p>
  <div class="grid g2">${Object.entries(RAR).map(([k, v]) => `<div class="block"><span class="chip ${k === 'legendaire' ? 'o' : k === 'epique' ? '' : k === 'rare' ? 'y' : ''}">${v.label}</span><p style="margin:.4rem 0 0">${v.desc}</p></div>`).join('')}</div>`;
}

function pageAlbum() {
  if (!S.user) return `<span class="kicker">Collection</span>${cut('Album', 'big')}<div class="block" style="margin-top:1rem"><p>Connecte-toi pour voir ta collection.</p><a class="btn" href="#/compte">Connexion</a></div>`;
  const catalogue = visibleCards();
  const cards = isAdmin() ? catalogue : catalogue.filter((c) => S.collection.has(c.id));
  const a = S.album;
  const ownedIds = cards.filter((c) => S.collection.has(c.id));
  const dups = [...S.collection.values()].reduce((s, c) => s + Math.max(0, (Number(c.count) || 1) - 1), 0);
  const cols = [...new Set(cards.map((c) => c.collection || 'Autres'))].sort((x, y) => x.localeCompare(y, 'fr'));
  const cats = [...new Set(cards.map((c) => c.category).filter(Boolean))];
  const order = { legendaire: 0, epique: 1, rare: 2, commune: 3 };
  let shown = cards.filter((c) => (a.filter === 'toutes' || (c.collection || 'Autres') === a.filter)
    && (a.cat === 'toutes' || c.category === a.cat)
    && (isAdmin() ? (a.owned === 'toutes' || (a.owned === 'possedees') === S.collection.has(c.id)) : S.collection.has(c.id))
    && (!a.q || norm(c.name || '').includes(norm(a.q))));
  if (a.sort === 'rarete') shown.sort((x, y) => (order[x.rarity] ?? 9) - (order[y.rarity] ?? 9));
  else if (a.sort === 'nom') shown.sort((x, y) => String(x.name).localeCompare(String(y.name), 'fr'));
  else if (a.sort === 'doublons') shown.sort((x, y) => (S.collection.get(y.id)?.count || 0) - (S.collection.get(x.id)?.count || 0));
  const pct = catalogue.length ? Math.round((ownedIds.length / catalogue.length) * 100) : 0;
  const byRar = Object.keys(RAR).map((r) => ({ r, all: catalogue.filter((c) => c.rarity === r).length, got: catalogue.filter((c) => c.rarity === r && S.collection.has(c.id)).length }));
  return `<span class="kicker">Collection</span>${cut('Mon album', 'big')}
  <p class="album-intro">${isAdmin() ? 'Vue administrateur : catalogue complet et cartes à compléter.' : 'Ton classeur personnel : seules les cartes que tu as obtenues apparaissent ici.'}</p>
  <div class="album-head">
    <div class="progress" style="margin:.8rem 0"><b class="type">${ownedIds.length} / ${catalogue.length} découvertes · ${pct} %</b><div class="bar"><i style="width:${pct}%"></i></div></div>
    <div class="album-stats">${byRar.map(({ r, all, got }) => `<span class="chip ${r === 'legendaire' ? 'o' : r === 'rare' ? 'y' : ''}">${RAR[r].label} ${got}/${all}</span>`).join('')}<span class="chip">${plural(dups, 'doublon')}</span></div>
  </div>
  <div class="tabs"><button class="${a.filter === 'toutes' ? 'on' : ''}" data-act="albumfilter" data-v="toutes">Toutes</button>${cols.map((c) => `<button class="${a.filter === c ? 'on' : ''}" data-act="albumfilter" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div>
  <div class="album-toolbar">
    <select aria-label="Catégorie" data-album-control="cat"><option value="toutes">Toutes catégories</option>${cats.map((cat) => `<option value="${esc(cat)}" ${a.cat === cat ? 'selected' : ''}>${esc(CATS[cat] || cat)}</option>`).join('')}</select>
    <select aria-label="Trier les cartes" data-album-control="sort">
      <option value="rarete" ${a.sort === 'rarete' ? 'selected' : ''}>Tri : rareté</option>
      <option value="nom" ${a.sort === 'nom' ? 'selected' : ''}>Tri : nom</option>
      <option value="doublons" ${a.sort === 'doublons' ? 'selected' : ''}>Tri : doublons</option>
    </select>
    ${isAdmin() ? `<select aria-label="État des cartes" data-album-control="owned">
      <option value="toutes" ${a.owned === 'toutes' ? 'selected' : ''}>Toutes les cartes</option>
      <option value="possedees" ${a.owned === 'possedees' ? 'selected' : ''}>Possédées</option>
      <option value="manquantes" ${a.owned === 'manquantes' ? 'selected' : ''}>Manquantes</option>
    </select>` : ''}
    <input id="album-q" placeholder="Rechercher une carte…" value="${esc(a.q)}" aria-label="Rechercher une carte">
  </div>
  <div class="cards">${shown.map((c) => { const q = S.collection.get(c.id); return `<div data-act="card" data-id="${esc(c.id)}">${cardHTML(c, { count: q?.count || 0, lock: !q, tilt: !!q })}</div>`; }).join('') || '<div class="empty">Aucune carte avec ces filtres.</div>'}</div>`;
}

async function openBooster() {
  if (!S.user) return go('#/compte');
  if (!db && !DEMO) return toast('Connexion à Firebase indisponible.');
  if (S.loading) return;
  if (!canOpenBooster()) return toast('Ton booster du jour est déjà ouvert.');
  if (!packPool().length) return toast('Aucune carte disponible dans les boosters.');
  const cfg = boosterCfg();
  const pack = drawPack();
  if (!pack.length) return toast('Tirage impossible : aucune carte disponible.');
  const tally = new Map();
  pack.forEach((c) => tally.set(c.id, (tally.get(c.id) || 0) + 1));
  const wasNew = new Set([...tally.keys()].filter((id) => !S.collection.has(id)));
  const uid = S.user.uid;
  const day = utcKey();
  const adminOpening = isAdmin();
  const logId = adminOpening ? `${uid}_${day}_admin_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` : `${uid}_${day}`;
  const model = pack.reduce((best, c) => (roleRank('member') && (RAR[c.rarity]?.w ?? 0) > (RAR[best]?.w ?? 0) ? c.rarity : best), 'commune');
  if (DEMO) {
    if (!adminOpening && (D.boosters[logId] || (D.users[uid]?.lastBoosterDay || 0) >= day)) return toast('Booster déjà ouvert aujourd’hui. Reviens demain !');
    D.boosters[logId] = { uid, day, cards: [...tally.keys()], counts: Object.fromEntries(tally), model, packSize: pack.length };
    if (!adminOpening) D.users[uid].lastBoosterDay = day;
    D.collections[uid] = D.collections[uid] || {};
    tally.forEach((n, cid) => { const prev = D.collections[uid][cid]; D.collections[uid][cid] = { cardId: cid, count: (prev?.count || 0) + n }; });
    demoPersist(); startDemoData();
    S.lock = true; showStage(pack, wasNew); return;
  }
  S.loading = true;
  try {
    const logRef = doc(db, 'boosters', logId);
    const userRef = doc(db, 'users', uid);
    console.info('booster transaction payload', { uid, day, cards: [...tally.keys()], counts: Object.fromEntries(tally), packSize: pack.length, adminOpening });
    const cardIds = [...tally.keys()];
    const cardRefs = cardIds.map((id) => doc(db, 'users', uid, 'collection', id));
    const [logSnap, userSnap, ...cardSnaps] = await Promise.all([
      getDoc(logRef), getDoc(userRef), ...cardRefs.map((ref) => getDoc(ref))
    ]);
    if (!adminOpening && logSnap.exists()) throw new Error('already');
    if (!adminOpening && (userSnap.data()?.lastBoosterDay || 0) >= day) throw new Error('already');
    const batch = writeBatch(db);
    batch.set(logRef, { uid, day, cards: [...tally.keys()], counts: Object.fromEntries(tally), model, packSize: pack.length, adminOpening, createdAt: Timestamp.now() });
    if (!adminOpening) batch.update(userRef, { lastBoosterDay: day });
    cardIds.forEach((id, index) => {
      const n = tally.get(id);
      const current = cardSnaps[index].exists() ? cardSnaps[index].data() : null;
      const update = { count: (Number(current?.count) || 0) + n, lastAt: Timestamp.now() };
      if (!current) {
        update.cardId = id;
        update.firstAt = Timestamp.now();
      } else {
        if (current.cardId !== undefined) update.cardId = current.cardId;
        if (current.firstAt !== undefined) update.firstAt = current.firstAt;
      }
      batch.set(cardRefs[index], update);
    });
    await batch.commit();

  } catch (e) {
    S.loading = false;
    if (e.message === 'already') return toast('Booster déjà ouvert aujourd’hui. Reviens demain !');
    console.error(e);
    return toast('Impossible d’ouvrir le booster (règles Firestore ou connexion). ' + (e.code || e.message || ''));
  }
  S.loading = false;
  S.profile = { ...(S.profile || {}), lastBoosterDay: day };
  S.boosterLog = { day, cards: [...tally.keys()] };
  S.lock = true;
  showStage(pack, wasNew);
}

/* ---------- Paquet et ouverture façon Pokémon TCG ---------- */
function packHTML(id = '') {
  const logo = '<img src="logo-flame.png" alt="Logo DEJJ" draggable="false">';
  const panel = (side, design) => `<div class="djPanel ${side}"><i class="djFold top"></i><div class="djPrint"><div class="djDesign">${design}</div>${side === 'back' ? '<i class="djWeld"></i>' : ''}</div><i class="djFold"></i></div>`;
  return `<div class="djFoil" id="${id}" tabindex="0" role="group" aria-label="Booster DEJJ Community. Glisse ou utilise les flèches pour le tourner à 360 degrés.">
    <div class="djRotor" aria-hidden="true">
      ${panel('front', `${logo}<strong>DEJJ</strong><b>COMMUNITY</b><span class="djBand">BOOSTER DU JOUR</span><small>${boosterCfg().packSize} CARTES</small>`)}
      ${panel('back', `<div class="djBackLayout"><div class="djBackBrand">${logo}<b>DEJJ<br>COMMUNITY</b><em>COLLECTION 2026</em></div><div class="djBackInfo"><strong>BOOSTER DU JOUR</strong><span>3 CARTES</span><small>À DÉCOUVRIR</small></div><div class="djBackMark"><label>CODE PRODUIT</label><i class="djBarcode"></i><small>DEJJ · 2026</small></div><p>UN MOUVEMENT POUR TOUS</p></div>`)}
      <i class="djEdge"></i><i class="djEdge right"></i><i class="djCrimp"></i><i class="djCrimp end"></i>
    </div>
  </div>`;
}
const backHTML = () => '<div class="cback" aria-label="Dos de carte"><div class="cb-in"><div class="cb-ornament cb-top"></div><div class="cb-center"><div class="cb-tagline">UN MOUVEMENT POUR TOUS</div><div class="cb-rule"></div><div class="cb-edition">COMMUNITY · COLLECTION</div></div><div class="cb-ornament cb-bottom"></div><span class="cb-corner cb-c1"></span><span class="cb-corner cb-c2"></span><span class="cb-corner cb-c3"></span><span class="cb-corner cb-c4"></span></div></div>';
const FX_COL = { commune: '#ffffff', rare: '#ffc934', epique: '#c36bff', legendaire: '#ffd23c' };

// Film souple : relief calculé une fois, éclairage adapté à la rotation.
let foilRelief;
function foilLighting(pack) {
  const w = 288, h = 408;
  const canvas = document.createElement('canvas');
  canvas.className = 'djReflection';
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const faces = pack.querySelectorAll('.djPrint');
  const pixels = ctx.createImageData(w, h);
  const rgba = new Uint32Array(pixels.data.buffer);
  const light = new Uint32Array(512);
  if (!foilRelief) {
    foilRelief = new Uint16Array(w * h);
    const {sin, cos, exp, abs} = Math;
    // Les plis partent des soudures et s'atténuent au centre du sachet.
    for (let j = 0; j < h; j++) {
      const v = j / h, end = Math.min(v, 1-v);
      for (let i = 0; i < w; i++) {
        const u = i / w, edge = Math.min(u, 1-u);
        const t = u + .014*sin(7*v+u*5) + .008*cos(13*v+u*11);
        const pinch = exp(-end*14) * (sin(76*t+v*11)+.54*cos(163*t-v*15)+.36*sin(251*t));
        const side = exp(-edge*24) * (sin(147*t+v*4)+.48*cos(283*t-v*8));
        const crease = (v-.76+.13*u+.023*sin(5*u)) / (.004+.016*u);
        const ridge = crease*exp(-crease*crease)*(1-u);
        const slope = (u-.5)*.62 + .034*sin(18*t+v*4) + .015*sin(47*t)
          + .21*pinch + .33*side + .48*ridge + (Math.random()-.5)*.014;
        const shade = .5 + .31*pinch + .33*side - .54*ridge + .05*sin(25*t+v);
        foilRelief[j*w+i] = Math.max(0,Math.min(255,Math.round(128+slope*130)))
          + (shade < .38 ? 256 : 0);
      }
    }
  }
  let previous = -1;
  return (yaw, pitch) => {
    const back = Math.cos(yaw) < 0;
    const angle = Math.round(100*Math.sin(yaw)*(back ? -1 : 1)+pitch*.55);
    if (canvas.parentNode !== faces[+back]) faces[+back].append(canvas);
    if (angle === previous) return;
    previous = angle;
    for (let i = 0; i < 256; i++) {
      const x = i - 128 + angle;
      const shine = 47*Math.exp(-(((x+24)/14)**2)) + 77*Math.exp(-(((x-37)/5)**2))
        + 32*Math.exp(-(((x-50)/19)**2)) + 60*Math.exp(-(((x+76)/7)**2));
      light[i] = (Math.round(shine) << 24) | 0xfff0d7;
      light[i+256] = (Math.round(shine*.38+34) << 24) | (shine > 48 ? 0xffe6c6 : 0x170701);
    }
    for (let i = 0; i < rgba.length; i++) rgba[i] = light[foilRelief[i]];
    ctx.putImageData(pixels, 0, 0);
  };
}

function enablePackRotation(pack) {
  if (!pack || pack.dataset.rotationReady) return;
  pack.dataset.rotationReady = '1';
  const illuminate = foilLighting(pack);
  let pointerId = null, startX = 0, startY = 0, baseX = 0, baseY = 0, moved = false, lastFrame = 0;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const readAngle = (name) => Number.parseFloat(pack.style.getPropertyValue(name)) || 0;
  const setAngle = (x, y) => {
    pack.style.setProperty('--rx', `${Math.max(-35, Math.min(35, x))}deg`);
    pack.style.setProperty('--ry', `${y}deg`);
    const rad = y * Math.PI / 180;
    illuminate(rad, x);
    pack.style.setProperty('--shine', (50 + 68*Math.sin(rad)) + '%');
    pack.style.setProperty('--rear', (50 - 68*Math.sin(rad)) + '%');
    pack.style.setProperty('--shadow', .32 + .68*Math.abs(Math.cos(rad)));
    pack.style.setProperty('--home', Math.round(y / 360) * 360 + 'deg');
  };
  let velocity = 0, lastX = 0, lastMove = 0;
  setAngle(-5, -21);
  if (reduceMotion) {
    pack.dataset.spinPaused = '1';
    const button = document.querySelector('[data-pack="' + pack.id + '"]');
    if (button) { button.textContent = 'Lancer la rotation'; button.setAttribute('aria-pressed', 'true'); }
  }
  const spinFrame = (now) => {
    if (!pack.isConnected || pack.classList.contains('charge') || pack.classList.contains('tear') || pack.classList.contains('out')) return;
    if (lastFrame && pointerId === null && pack.dataset.spinPaused !== '1') {
      const dt = Math.min(50, now - lastFrame);
      velocity *= Math.exp(-dt / 320);
      setAngle(readAngle('--rx'), readAngle('--ry') + dt * (0.025 + velocity));
    }
    lastFrame = now;
    requestAnimationFrame(spinFrame);
  };
  if (!reduceMotion) pack.classList.add('is-spinning');
  requestAnimationFrame(spinFrame);
  pack.addEventListener('pointerdown', (event) => {
    if (pointerId !== null || pack.classList.contains('charge') || pack.classList.contains('tear') || pack.classList.contains('out')) return;
    if (event.button !== undefined && event.button !== 0) return;
    pointerId = event.pointerId; moved = false;
    lastX = event.clientX; lastMove = event.timeStamp; velocity = 0;
    startX = event.clientX; startY = event.clientY; baseX = readAngle('--rx'); baseY = readAngle('--ry');
    pack.classList.add('is-dragging');
    try { pack.setPointerCapture(event.pointerId); } catch {}
    event.preventDefault();
  });
  pack.addEventListener('pointermove', (event) => {
    if (pointerId !== event.pointerId) return;
    const dx = event.clientX - startX, dy = event.clientY - startY;
    if (Math.hypot(dx, dy) > 4) moved = true;
    const speed = 300 / pack.offsetWidth;
    const rate = (event.clientX - lastX) * speed / Math.max(8, event.timeStamp - lastMove);
    velocity = reduceMotion || pack.dataset.spinPaused === '1' ? 0 : Math.max(-1, Math.min(1, velocity * .55 + rate * .45));
    lastX = event.clientX; lastMove = event.timeStamp;
    setAngle(baseX - dy * .31, baseY + dx * speed);
  });
  const finish = (event) => {
    if (pointerId !== event.pointerId) return;
    try { if (pack.hasPointerCapture(event.pointerId)) pack.releasePointerCapture(event.pointerId); } catch {}
    if (event.timeStamp - lastMove > 85 || event.type !== 'pointerup') velocity = 0;
    pack.classList.remove('is-dragging');
    if (moved) pack.dataset.draggedUntil = String(Date.now() + 450);
    pointerId = null;
  };
  pack.addEventListener('pointerup', finish);
  pack.addEventListener('pointercancel', finish);
  pack.addEventListener('lostpointercapture', finish);
  pack.addEventListener('click', (event) => {
    if (Date.now() < Number(pack.dataset.draggedUntil || 0)) { event.preventDefault(); event.stopImmediatePropagation(); }
  }, true);
  pack.addEventListener('keydown', (event) => {
    const x = readAngle('--rx'), y = readAngle('--ry');
    if (event.key === 'ArrowLeft') { setAngle(x, y - 25); event.preventDefault(); }
    else if (event.key === 'ArrowRight') { setAngle(x, y + 25); event.preventDefault(); }
    else if (event.key === 'ArrowUp') { setAngle(x - 10, y); event.preventDefault(); }
    else if (event.key === 'ArrowDown') { setAngle(x + 10, y); event.preventDefault(); }
  });
}

function showStage(pack, wasNew) {
  const seen = new Set();
  const items = pack.map((c) => { const dup = !wasNew.has(c.id) || seen.has(c.id); seen.add(c.id); return { c, dup }; });
  const all = visibleCards();
  const st = $('#stage');
  st.hidden = false;
  st.innerHTML = `<button class="x" data-act="closestage" aria-label="Fermer">✕</button><div class="st-bg"></div><div class="rays" id="rays"></div><div class="fx-layer" id="fx"></div><div class="stage-in" id="stage-body"></div>`;
  const body = $('#stage-body');
  let i = 0, flipped = false, busy = false;

  const fxLayer = () => $('#fx');
  const sparks = (n, col, power = 1) => {
    const L = fxLayer(); if (!L) return;
    for (let k = 0; k < n; k++) {
      const s = document.createElement('i'); s.className = 'spark';
      const ang = Math.random() * Math.PI * 2, d = (80 + Math.random() * 260) * power;
      s.style.setProperty('--dx', Math.cos(ang) * d + 'px');
      s.style.setProperty('--dy', Math.sin(ang) * d + 'px');
      s.style.setProperty('--c', col); s.style.animationDuration = (0.8 + Math.random() * 0.9) + 's';
      s.style.width = s.style.height = (4 + Math.random() * 8) + 'px';
      L.appendChild(s); setTimeout(() => s.remove(), 1900);
    }
  };
  const ring = (col) => { const L = fxLayer(); if (!L) return; const r = document.createElement('i'); r.className = 'ring'; r.style.setProperty('--c', col); L.appendChild(r); setTimeout(() => r.remove(), 1100); };
  const flash = () => { const f = document.createElement('div'); f.className = 'flash'; st.appendChild(f); setTimeout(() => f.remove(), 900); };
  const shake = (cls) => { st.classList.add(cls); setTimeout(() => st.classList.remove(cls), 700); };
  const fx = (r) => {
    const col = FX_COL[r];
    if (r === 'commune') { sparks(8, col, 0.5); return; }
    if (r === 'rare') { sparks(20, col, 0.9); ring(col); return; }
    if (r === 'epique') { sparks(38, col, 1.1); ring(col); shake('shake1'); $('#rays')?.classList.add('on', 'purple'); return; }
    // Légendaire : flash, pluie d'étincelles, rayons or et secousse
    flash(); sparks(80, col, 1.6); sparks(34, '#ffffff', 1.2); ring(col); shake('shake2'); $('#rays')?.classList.add('on');
  };
  const showPack = () => {
    body.innerHTML = `<div class="st-center pack-opening-scene"><div class="opening-step" id="opening-step">1 · Booster scellé</div><div class="pk-cards-under" aria-hidden="true"><i></i><i></i><i></i></div>${packHTML('pack')}<p class="hint">Fais tourner le booster ou touche-le pour l’ouvrir.</p><button class="btn ghost btn-small" type="button" data-act="toggle-pack-spin" data-pack="pack" aria-pressed="false">Pause rotation</button><button class="btn" id="tear">Déchirer et ouvrir</button></div>`;
    let started = false;
    const start = async () => {
      if (started) return; started = true;
      const pk = $('#pack'); const tb = $('#tear'); if (tb) tb.disabled = true;
      const h = $('.hint', body); if (h) h.textContent = '';
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      pk.classList.add('charge'); const step = $('#opening-step'); if (step) step.textContent = '2 · Début du déchirement'; await sleep(reduceMotion ? 0 : 650);
      pk.classList.remove('charge'); pk.classList.add('tear'); if (step) step.textContent = '3 · Ouverture du haut'; body.querySelector('.pk-cards-under')?.classList.add('emerge');
      sparks(18, '#ffdca0', .75); await sleep(900);
      pk.classList.add('out'); if (step) step.textContent = '4 · Sortie du paquet'; await sleep(500);
      showDeck();
    };
    enablePackRotation($('#pack'));
    $('#pack').onclick = () => { if (Date.now() < Number($('#pack').dataset.draggedUntil || 0)) return; start(); };
    $('#tear').onclick = start;
  };
  const showDeck = () => {
    body.innerHTML = `<div class="st-center"><div class="banner" id="banner"></div><div class="deck" id="deck"></div><p class="hint" id="hint"></p><div class="dots" id="dots"></div><button class="btn ghost light" id="skip">Tout révéler</button></div>`;
    $('#skip').onclick = showSummary;
    drawTop();
  };
  const drawTop = () => {
    if (i >= items.length) return showSummary();
    const { c, dup } = items[i]; flipped = false;
    const left = items.length - i;
    $('#deck').innerHTML = (left > 2 ? '<div class="stk s2"></div>' : '') + (left > 1 ? '<div class="stk s1"></div>' : '') +
      `<div class="flip hint-${c.rarity}" id="top"><div class="flip-in"><div class="fl-back">${backHTML()}</div><div class="fl-front">${cardHTML(c, { full: true, num: all.indexOf(c) + 1, total: all.length })}<span class="rv-badge ${dup ? 'dup' : ''}">${dup ? 'Doublon' : 'Nouvelle'}</span></div></div></div>`;
    $('#dots').innerHTML = items.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'cur' : ''}"></i>`).join('');
    $('#hint').textContent = `Carte ${i + 1} sur ${items.length} · touche pour la retourner`;
    $('#banner').innerHTML = '';
    $('#rays').className = 'rays';
    $('#top').onclick = onTop;
  };
  const onTop = async () => {
    if (busy) return; busy = true;
    const top = $('#top'); if (!top) { busy = false; return; }
    const { c } = items[i];
    if (!flipped) {
      flipped = true; top.classList.add('on');
      await sleep(320); fx(c.rarity);
      if (c.rarity === 'legendaire') $('#banner').innerHTML = cut('Légendaire', 'mid');
      $('#hint').textContent = i === items.length - 1 ? 'Touche pour voir le résumé' : 'Touche pour la carte suivante';
      await sleep(c.rarity === 'legendaire' ? 1100 : 350);
      busy = false;
    } else {
      top.classList.add('gone'); await sleep(450);
      i++; busy = false; drawTop();
    }
  };
  const showSummary = () => {
    $('#rays')?.classList.remove('on', 'purple');
    body.innerHTML = `<div class="st-center wide"><div class="banner">${cut('Ton booster', 'mid')}</div>
      <div class="sum">${items.map(({ c, dup }) => `<div class="sum-item" data-act="card" data-id="${esc(c.id)}">${cardHTML(c, { num: all.indexOf(c) + 1, total: all.length })}<span class="rv-badge ${dup ? 'dup' : ''}">${dup ? 'Doublon' : 'Nouvelle'}</span></div>`).join('')}</div>
      <p class="type" style="color:var(--yellow);margin:0">${esc(nextBoosterText())} Les cartes sont déjà ajoutées à ton album.</p>
      <div class="row" style="justify-content:center"><a class="btn alt" href="#/album" data-act="closestage">Voir mon album</a><button class="btn ghost light" data-act="closestage">Fermer</button></div></div>`;
  };
  showPack();
}
function closeStage() { S.lock = false; const st = $('#stage'); st.hidden = true; st.innerHTML = ''; refresh(true); }

/* ============================== Carte du jour ============================== */
function dailyCard() {
  const cards = visibleCards(); if (!cards.length) return null;
  if (S.dayCard) return S.dayCard;
  // Rotation automatique si aucune carte n'est programmée pour aujourd'hui.
  return cards[dayNumber() % cards.length];
}

/* ============================== Bibliothèque pédagogique des animateurs ============================== */
const animatorState = { query: '', theme: 'tous', age: 'redef' };
const AGE_LABELS = { redef: 'Redef', pionniers: 'Pionniers', jac: 'JAC' };
const ficheThemes = () => [...new Map(FICHES_JUIVES.map(f => [f.theme_num, f.theme_name])).entries()].sort((a,b)=>a[0]-b[0]);
function ficheContentBlock(block) {
  const content = (block.contenu || []).map(c => c.type === 'bullets'
    ? `<ul>${(c.items || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`
    : `<p>${esc(c.text || '')}</p>`).join('');
  return `<section class="fiche-section"><h4>${esc(block.titre || '')}</h4>${content}</section>`;
}
function ficheCard(f) {
  const level = f[animatorState.age] || f.redef || {};
  const note = f.note_animateur || {};
  const history = (f.histoire?.paragraphes || []).map(x => `<p>${esc(x)}</p>`).join('');
  return `<article class="block fiche-card" id="fiche-page-${f.theme_num}-${f.page_num}"><div class="fiche-meta"><span class="chip">Thème ${f.theme_num} · ${esc(f.theme_name)}</span><span class="muted type">Page ${f.page_num}/${f.pages_total}</span></div><h3 class="serif">${esc(f.titre)}</h3>${f.sous_titre ? `<p class="muted">${esc(f.sous_titre)}</p>` : ''}<details><summary>Ouvrir la page de contenu</summary>
    ${note.points_cles?.length ? `<div class="fiche-section"><h4>Repères pour l’animateur</h4><ul>${note.points_cles.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>${note.morale ? `<p><span class="fiche-label">À retenir :</span> ${esc(note.morale)}</p>` : ''}</div>` : ''}
    ${history ? `<div class="fiche-section"><h4>Histoire et mise en contexte</h4>${history}${f.histoire?.question_pivot ? `<p class="fiche-question"><span class="fiche-label">Question pivot :</span> ${esc(f.histoire.question_pivot)}</p>` : ''}</div>` : ''}
    <div class="fiche-section"><h4>Contenu · ${AGE_LABELS[animatorState.age]}</h4>${(level.questions || []).length ? `<h5>Questions pour lancer l’échange</h5><ol>${level.questions.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>` : ''}${(level.sections || []).map(ficheContentBlock).join('')}</div>
    ${f.citation?.texte ? `<blockquote class="fiche-quote">« ${esc(f.citation.texte)} »<cite>${esc(f.citation.source || '')}</cite></blockquote>` : ''}
    </details></article>`;
}
const ACTIVITY_SHEET_LAYOUT = {
  title: { left: '5.6%', top: '17.3%', width: '37.5%', height: '2.5%' },
  age: { left: '46.8%', top: '17.3%', width: '19.1%', height: '2.5%' },
  duration: { left: '70.1%', top: '17.3%', width: '17.9%', height: '2.5%' },
  objectives: { left: '11.4%', top: '24.6%', width: '82.5%', height: '5.7%' },
  theme: { left: '11.4%', top: '34.5%', width: '34.1%', height: '5.8%' },
  place: { left: '53.4%', top: '34.5%', width: '40.5%', height: '5.8%' },
  materials: { left: '7.5%', top: '48.1%', width: '37.2%', height: '20.2%' },
  steps: { left: '51.2%', top: '47.6%', width: '42.9%', height: '20.5%' },
  roles: { left: '11.4%', top: '73.9%', width: '82.5%', height: '5.4%' },
  safety: { left: '11.4%', top: '83.6%', width: '36.1%', height: '8.5%' },
  assessment: { left: '54.2%', top: '83.6%', width: '40.2%', height: '8.5%' }
};
function activityPrepDraft() {
  try { return JSON.parse(localStorage.getItem('dejj-activity-prep') || '{}') || {}; } catch { return {}; }
}
function activityPrepValues(form) {
  return Object.fromEntries([...form.querySelectorAll('[data-prep-field]')].map(el => [el.name, String(el.value || '')]));
}
async function downloadActivityTemplate(button) {
  if (!button) return;
  const original = button.textContent;
  button.disabled = true;
  button.textContent = 'Téléchargement…';
  try {
    const response = await fetch(assetUrl('fiche-activite-dejj.pdf'), { cache: 'no-store' });
    if (!response.ok) throw new Error(`PDF indisponible (${response.status})`);
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = 'fiche-activite-dejj.pdf';
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
    const status = $('#prep-saved');
    if (status) { status.textContent = 'PDF vierge téléchargé ✓'; status.classList.add('is-saved'); }
    toast('Le PDF vierge a été téléchargé.');
  } catch (error) {
    console.error('activity template download failed', error);
    const fallback = assetUrl('fiche-activite-dejj.pdf');
    window.open(fallback, '_blank', 'noopener,noreferrer');
    toast('Le téléchargement direct a échoué : le PDF vierge a été ouvert dans un nouvel onglet.');
  } finally {
    button.disabled = false;
    button.textContent = original;
  }
}
async function saveActivityDraft(form) {
  const data = activityPrepValues(form);
  try { localStorage.setItem('dejj-activity-prep', JSON.stringify(data)); } catch {}
  if (!DEMO && db && S.user?.uid) {
    try {
      await setDoc(doc(db, 'users', S.user.uid, 'activitySheets', 'current'), { ...data, updatedAt: serverTimestamp() }, { merge: true });
      return { data, cloud: true };
    } catch (error) {
      console.warn('activity sheet Firestore save failed', error?.code || error?.message || error);
      return { data, cloud: false, error };
    }
  }
  return { data, cloud: false };
}
function activityPrepField(name, label, type = 'text', rows = 2) {
  const d = activityPrepDraft();
  const value = esc(d[name] || '');
  const p = ACTIVITY_SHEET_LAYOUT[name];
  const style = `left:${p.left};top:${p.top};width:${p.width};height:${p.height};`;
  const control = type === 'textarea'
    ? `<textarea id="prep-${name}" name="${name}" rows="${rows}" data-prep-field>${value}</textarea>`
    : `<input id="prep-${name}" name="${name}" type="${type}" value="${value}" data-prep-field>`;
  return `<label class="activity-sheet-slot slot-${name}" style="${style}"><span class="activity-sheet-label">${label}</span>${control}</label>`;
}
function pageAnimateurs() {
  if (!S.user) return `<span class="kicker">Créer un compte pour continuer</span>${cut('Boîte à outils des animateurs','big')}<section class="block"><p>Crée un compte gratuit ou connecte-toi pour accéder aux fiches d’activités et aux pages de contenu juif.</p><a class="btn" href="#/compte">Créer un compte / Se connecter</a></section>`;
  const q = norm(animatorState.query);
  const selectedTheme = animatorState.theme;
  const items = FICHES_JUIVES.filter(f => (selectedTheme === 'tous' || String(f.theme_num) === selectedTheme) && (!q || norm([f.titre,f.sous_titre,f.theme_name,...(f.note_animateur?.points_cles||[]),...(f[animatorState.age]?.questions||[])].join(' ')).includes(q)));
  const themes = ficheThemes();
  return `<span class="kicker">Espace équipe · bibliothèque pédagogique</span><h2 class="cut big animator-page-title" aria-label="Boîte à outils des animateurs">${['Boîte','à','outils','des','animateurs'].map(w=>'<span class="cut-word">'+[...w].map(ch=>'<span>'+esc(ch)+'</span>').join('')+'</span>').join(' ')}</h2>
    <p class="serif" style="font-size:1.08rem;max-width:52rem">La boîte à outils distingue les activités à préparer des pages de contenu juif. Ces pages sont proposées le matin aux enfants qui ne souhaitent pas participer à la tephila.</p>
    <section class="block animator-activities"><span class="kicker">Priorité · activités</span><h2 class="serif">Préparer une activité</h2><p>La fiche d’activité sert à concevoir une activité à part entière. Elle reste indépendante des pages de contenu juif : on ne transforme pas une page en activité et une activité n’est pas une page de contenu.</p></section>
    <details class="block animator-downloads activity-prep-print" style="margin:1rem 0"><summary class="activity-prep-summary"><strong>Fiche officielle DEJJ</strong><span>Ouvrir pour préparer ou imprimer une activité</span></summary>
      <p>Renseigne la fiche puis télécharge-la remplie en PDF sur le modèle officiel. Le brouillon reste aussi enregistré sur cet appareil.</p><button class="btn ghost activity-pdf-link" type="button" data-act="download-activity-template">Télécharger le PDF vierge</button>
      <form id="activity-prep-form" class="activity-prep-form">
        <div class="activity-sheet" role="group" aria-label="Fiche d’activité DEJJ">
          <img class="activity-sheet-art" src="${esc(assetUrl('fiche-activite-dejj.jpg'))}" alt="Aperçu de la fiche officielle d’activité DEJJ">
          ${activityPrepField('title','Nom de l’activité')}
          ${activityPrepField('age','Tranche d’âge')}
          ${activityPrepField('duration','Durée','text')}
          ${activityPrepField('objectives','Objectif(s)','textarea',3)}
          ${activityPrepField('theme','Thème / message','textarea',3)}
          ${activityPrepField('place','Lieu','textarea',3)}
          ${activityPrepField('materials','Matériel / ressources nécessaires','textarea',9)}
          ${activityPrepField('steps','Déroulement / étapes','textarea',5)}
          ${activityPrepField('roles','Rôle de l’animateur','textarea',2)}
          ${activityPrepField('safety','Points de vigilance / adaptations','textarea',3)}
          ${activityPrepField('assessment','Évaluation / critères de réussite','textarea',3)}
        </div>
        <div class="form-actions prep-actions">
          <button class="btn" type="button" data-act="save-activity">Télécharger la fiche remplie en PDF</button>
          <button class="btn alt" type="button" data-act="print-activity">Imprimer la fiche</button>
          <button class="btn ghost" type="button" data-act="clear-activity">Effacer la fiche</button>
          <span class="prep-saved" id="prep-saved" role="status" aria-live="polite">Enregistrement automatique sur cet appareil</span>
        </div>
      </form>
    </details>

    <section class="block jewish-pages-intro" style="margin:2rem 0 1rem"><span class="kicker">Ressources distinctes · pas des activités</span><h2 class="serif">Pages de contenu juif</h2><p>Le matin, tu peux proposer une de ces pages aux enfants qui ne souhaitent pas participer à la tephila. Elles apportent un contenu à lire ou à découvrir avec l’animateur ; elles ne sont pas des activités et ne servent pas à remplir la fiche d’activité.</p><p>Choisis un thème et un niveau (Redef, Pionniers ou JAC), puis ouvre une page pour consulter son contenu et les repères destinés à l’animateur.</p></section>
    <section class="block fiche-examples"><h3 class="serif">Exemples de pages à proposer</h3><div class="fiche-example-list">${FICHES_JUIVES.slice(0,3).map(f => `<button class="btn ghost" type="button" data-act="open-jewish-page" data-target="fiche-page-${f.theme_num}-${f.page_num}">${esc(f.titre)} · ${esc(f.theme_name)}</button>`).join("")}</div></section>
    <section class="block fiche-tools"><form id="fiche-search" class="fiche-search"><label for="fiche-q">Rechercher dans les pages de contenu</label><div class="row"><input id="fiche-q" type="search" value="${esc(animatorState.query)}" placeholder="Ex. Chabbat, Israël, tsédaka…"><button class="btn" type="submit">Rechercher</button></div></form>
    <div class="fiche-filters"><label for="fiche-theme">Thème</label><select id="fiche-theme"><option value="tous">Tous les thèmes</option>${themes.map(([n,t])=>`<option value="${n}" ${selectedTheme===String(n)?'selected':''}>${esc(t.replace(/_/g,' '))}</option>`).join('')}</select>
    <label for="fiche-age">Niveau</label><select id="fiche-age">${Object.entries(AGE_LABELS).map(([v,l])=>`<option value="${v}" ${animatorState.age===v?'selected':''}>${l}</option>`).join('')}</select></div></section>
    <p class="type muted">${items.length} page${items.length>1?'s':''} affichée${items.length>1?'s':''} sur ${FICHES_JUIVES.length} · ${themes.length} thèmes</p>
    <div class="fiche-grid">${items.map(ficheCard).join('') || '<div class="empty">Aucune fiche ne correspond à cette recherche. Essaie un autre mot-clé ou un autre thème.</div>'}</div>`;
}

/* ============================== Chabbat ============================== */
const shabbatCacheKey = (del) => 'dejj-shabbat-' + del;
const shabbatCities = () => (S.cfgChabbat?.cities?.length ? S.cfgChabbat.cities : Object.entries(DELS).map(([name, geonameid]) => ({ name, geonameid })));
const cityId = (name) => (shabbatCities().find((c) => c.name === name) || {}).geonameid || DELS[name] || DELS.Marseille;

async function fetchShabbat(del, { force = false } = {}) {
  const key = shabbatCacheKey(del);
  const cfg = S.cfgChabbat || {};
  const cached = (() => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } })();
  if (!force && cached && Date.now() - cached.t < 6 * 36e5) return { ...cached.out, cached: true, age: Date.now() - cached.t };
  const params = new URLSearchParams({ cfg: 'json', geonameid: String(cityId(del)), M: cfg.havdalah === 'off' ? 'off' : 'on', lg: 's', tzid: CITY_TZ });
  if (cfg.candleMinutes) params.set('b', String(cfg.candleMinutes));
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    const r = await fetch(`https://www.hebcal.com/shabbat?${params}`, { signal: ctrl.signal, cache: 'no-store' });
    if (!r.ok) throw new Error('hebcal HTTP ' + r.status);
    const j = await r.json();
    const it = j.items || [];
    const c = it.find((i) => i.category === 'candles');
    const h = it.find((i) => i.category === 'havdalah');
    const p = it.find((i) => i.category === 'parashat');
    if (!c && !h) throw new Error('réponse Hebcal sans horaire');
    const out = {
      candles: c?.date || null, havdalah: h?.date || null,
      parasha: p ? String(p.title).replace(/^Parashat\s+/i, '') : '', hebrew: p?.hebrew || '', link: p?.link || '',
      place: j.location?.title || del, fetchedAt: new Date().toISOString()
    };
    localStorage.setItem(key, JSON.stringify({ t: Date.now(), out }));
    return out;
  } catch (e) {
    console.warn('shabbat', e);
    if (cached) return { ...cached.out, cached: true, stale: true, age: Date.now() - cached.t };
    return { error: e.name === 'AbortError' ? 'Délai dépassé' : (e.message || 'réseau indisponible') };
  } finally { clearTimeout(timer); }
}
const hhmm = (iso) => (iso ? new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: CITY_TZ }) : null);
const dayOf = (iso) => (iso ? cap(new Date(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: CITY_TZ })) : '');

function shabbatBlock(d, { mini = false, city = '' } = {}) {
  if (!d) return '<p>Chargement…</p>';
  if (d.error) return `<p class="err">Horaires indisponibles pour le moment (${esc(d.error)}). Aucun horaire n’est affiché pour ne pas risquer une erreur : réessaie en te connectant à Internet ou consulte le calendrier de ta communauté.</p><button class="btn btn-small alt" data-act="shabbat-reload">Réessayer</button>`;
  const inTime = hhmm(d.candles), outTime = hhmm(d.havdalah);
  return `${d.parasha ? `<p class="serif" style="font-size:1.1rem;margin:0 0 .4rem">Paracha <b>${esc(d.parasha)}</b> ${esc(d.hebrew)}</p>` : ''}
    <div class="times">
      <div class="time-box"><small>Allumage des bougies</small><b>${esc(inTime || '—')}</b><small>${esc(dayOf(d.candles))}</small></div>
      <div class="time-box"><small>Havdala</small><b>${esc(outTime || '—')}</b><small>${esc(dayOf(d.havdalah))}</small></div>
    </div>
    <p class="muted" style="font-size:.8rem">${esc(city || d.place || '')} · données horaires : Hebcal (CC BY 4.0)${d.stale ? ' · données enregistrées (hors ligne)' : ''}. Vérifie auprès de ta communauté en cas de doute.</p>`;
}

function pageChabbat() {
  const cities = shabbatCities();
  if (!cities.some((c) => c.name === S.del)) S.del = cities[0]?.name || 'Marseille';
  return `<span class="kicker">Horaires automatiques</span>${cut('Chabbat', 'big')}
  <div class="tabs" style="margin-top:1rem">${cities.map((c) => `<button class="${S.del === c.name ? 'on' : ''}" data-act="del" data-v="${esc(c.name)}">${esc(c.name)}</button>`).join('')}</div>
  <div class="grid g2">
    <section class="block dark"><span class="kicker" style="background:var(--yellow);color:var(--navy)">${esc(S.del)}</span><div id="js-shabbat" style="margin-top:.8rem">Chargement des horaires…</div></section>
    <section class="block"><span class="kicker">Paracha de la semaine</span><div id="js-parasha" style="margin-top:.8rem">Chargement…</div></section>
  </div>
  <p class="muted" style="margin-top:1rem">Horaires calculés automatiquement selon la ville, la date et le fuseau horaire Europe/Paris (données horaires : Hebcal (CC BY 4.0)). En cas d’indisponibilité, un message clair s’affiche : aucune heure n’est inventée. <button class="btn btn-small alt" data-act="shabbat-reload">Actualiser</button></p>`;
}

async function hydrateChabbat() {
  const boxes = [...document.querySelectorAll('#js-shabbat, #js-shabbat-mobile, #js-shabbat-desktop')];
  if (boxes.length) {
    const del = S.del;
    boxes.forEach((box) => { box.innerHTML = '<p>Chargement…</p>'; });
    const d = await fetchShabbat(del);
    if (del !== S.del) return;
    boxes.forEach((box) => {
      if (box.isConnected) box.innerHTML = shabbatBlock(d, { mini: box.dataset.mini === '1', city: del });
    });
  }
  const pb = $('#js-parasha');
  if (pb) {
    const del = S.del;
    const d = await fetchShabbat(del);
    const el = $('#js-parasha'); if (!el) return;
    if (d.error || !d.parasha) { el.innerHTML = `<p>${d.error ? `Paracha indisponible (${esc(d.error)}).` : 'Paracha indisponible pour le moment.'}</p>`; return; }
    let story = null;
    if (db) { try { const s = await getDoc(doc(db, 'parashot', norm(d.parasha))); if (s.exists()) story = s.data(); } catch (e) { /* lecture publique facultative */ } }
    const el2 = $('#js-parasha'); if (!el2) return;
    el2.innerHTML = `<h3 class="serif" style="font-size:1.6rem">${esc(d.parasha)} ${esc(d.hebrew)}</h3>
      ${story && story.story ? `<p class="story">${esc(story.story).replace(/\n/g, '<br>')}</p>${story.source ? `<p class="muted">Source : ${esc(story.source)}</p>` : ''}`
        : norm(d.parasha) === 'vayechi' ? `<p class="story">Yaakov passe ses dernières années en Égypte auprès de sa famille. Avant de mourir, il demande à Yossef de l’enterrer auprès de ses ancêtres en Canaan, puis bénit ses petits-fils Ephraïm et Menaché. Il rassemble ensuite ses fils pour leur transmettre ses dernières paroles.</p><p class="story">Après sa mort, Yossef tient sa promesse et accompagne la famille pour l’enterrement. La paracha se termine avec la mort de Yossef en Égypte et son souhait que ses ossements soient emportés lors du retour futur en Terre d’Israël.</p><p class="muted"><b>À retenir :</b> la transmission, la fidélité aux promesses et l’unité familiale.</p>` : `<p class="muted">Le résumé de cette paracha sera bientôt ajouté par l’équipe.</p>`}
      <p class="muted">Résumé pédagogique rédigé par DEJJ Community.</p>`;
  }
}

async function hydrate() {
  hydrateChabbat();
  if (route().startsWith('#/admin') && (can('animateur'))) {
    if (DEMO && !(S.adm.docs || []).length) loadAdmin(S.adm.tab); else hydrateAdmin();
  }}

/* ============================== Espace membre ============================== */
function photoField(v = '', name = 'image') {
  return `<label class="f">Photo d’origine (fichier personnel ou visuel officiel)</label>
    <div class="photo-row">
      ${v ? `<img src="${esc(v)}" alt="Aperçu de la photo sélectionnée" class="photo-prev">` : '<span class="photo-prev empty-prev">?</span>'}
      <div style="flex:1;min-width:190px">
        <input type="file" accept="image/*" data-photo-input="${esc(name)}" aria-label="Choisir une photo">
        <input name="${esc(name)}" id="f-${esc(name)}" value="${esc(v)}" placeholder="Choisir un fichier ou coller une URL publique" style="margin-top:.35rem">
        <small class="muted">Choisis une image depuis ton appareil. Elle sera automatiquement allégée et enregistrée avec la carte ou l’événement, sans Firebase Storage. Pour une image très lourde, utilise plutôt une URL ou un chemin GitHub.</small>
      </div>
    </div>`;
}


function legalLayout(title, body) {
  return `<article class="block legal-page"><h1 class="serif">${title}</h1>${body}<p class="legal-links"><a href="#/mentions-legales">Mentions légales</a> · <a href="#/confidentialite">Confidentialité</a> · <a href="#/cgu">Conditions d’utilisation</a></p></article>`;
}
function pageLegalMentions() {
  return legalLayout('Mentions légales', `
    <h2>Éditeur</h2>
    <p><b>Responsable déclaré :</b> Evi Edery</p>
    <p><b>Contact :</b> <a href="mailto:ederyevi@gmail.com">ederyevi@gmail.com</a></p>
    <p><b>Adresse postale :</b> à compléter avant toute ouverture publique.</p>
    <p>DEJJ Community est un projet personnel destiné aux animateurs et responsables du DEJJ. Il ne s’agit pas d’un service officiel du DEJJ tant qu’une validation écrite de l’association n’a pas été obtenue.</p>
    <h2>Hébergement et services techniques</h2>
    <p>Le site est publié via Cloudflare Pages. L’authentification, la base de données et les notifications utilisent Firebase/Google. Les polices web sont fournies par Google Fonts.</p>
    <h2>Propriété intellectuelle</h2>
    <p>Les logos, textes, photos, cartes et contenus appartiennent à leurs auteurs ou titulaires de droits. Toute réutilisation externe nécessite leur autorisation ou une licence applicable.</p>
  `);
}
function pagePrivacy() {
  return legalLayout('Politique de confidentialité', `
    <p>Cette politique explique les données utilisées par DEJJ Community.</p>
    <h2>Responsable du traitement</h2>
    <p>Evi Edery — <a href="mailto:ederyevi@gmail.com">ederyevi@gmail.com</a>.</p>
    <h2>Données collectées</h2>
    <p>Lors de la création d’un compte : prénom, nom, e-mail, délégation, âge déclaré, ancienneté d’animation et projet de formation. L’application peut aussi enregistrer les inscriptions aux événements, les cartes obtenues, les brouillons de fiches et, uniquement après activation, un jeton de notification.</p>
    <h2>Finalités et bases</h2>
    <p>Ces données servent à créer le compte, afficher les fonctions réservées aux animateurs, gérer les inscriptions, enregistrer la collection et envoyer les alertes demandées. Les données nécessaires au service sont traitées pour l’exécution du service ; les notifications reposent sur l’autorisation de l’utilisateur.</p>
    <h2>Durée et suppression</h2>
    <p>Les données du compte sont conservées tant que le compte existe. Chaque utilisateur peut demander la suppression depuis son profil ; les données du compte et ses sous-collections sont alors supprimées. Les journaux techniques éventuellement conservés par les prestataires suivent leurs propres délais légaux et techniques.</p>
    <h2>Destinataires et transferts</h2>
    <p>Les données peuvent être traitées par Firebase/Google et Cloudflare pour fournir l’hébergement, l’authentification, Firestore et les notifications. Aucun fichier n’est vendu ni utilisé pour de la publicité personnalisée.</p>
    <h2>Droits</h2>
    <p>Tu peux demander l’accès, la rectification, la suppression ou la limitation du traitement à <a href="mailto:ederyevi@gmail.com">ederyevi@gmail.com</a>. Tu peux également saisir la CNIL.</p>
    <h2>Mineurs</h2>
    <p>L’inscription est réservée aux personnes âgées d’au moins 15 ans. L’âge est demandé à l’inscription ; une personne de moins de 15 ans ne peut pas créer de compte.</p>
  `);
}
function pageTerms() {
  return legalLayout('Conditions d’utilisation', `
    <p>DEJJ Community fournit des outils internes pour les animateurs et responsables : agenda, inscriptions, fiches, ressources, Chabbat et collection de cartes.</p>
    <h2>Compte</h2>
    <p>L’utilisateur doit fournir des informations exactes, garder son mot de passe confidentiel et demander la suppression de son compte s’il ne souhaite plus utiliser le service.</p>
    <h2>Utilisation autorisée</h2>
    <p>Les listes de participants et les ressources internes ne doivent pas être copiées, diffusées ou utilisées en dehors du cadre prévu. Les contenus historiques provenant de tiers restent soumis à leurs droits.</p>
    <h2>Disponibilité</h2>
    <p>Le service est fourni sans garantie de disponibilité permanente. Les horaires de Chabbat doivent être vérifiés auprès de la communauté locale.</p>
    <h2>Contact</h2>
    <p>Pour toute question : <a href="mailto:ederyevi@gmail.com">ederyevi@gmail.com</a>.</p>
  `);
}

function pageAccount() {
  if (!S.user) {
    const reg = S.authMode === 'register';
    const cities = shabbatCities().map((c) => c.name);
    return `<div class="auth block tape"><span class="kicker">${reg ? 'Rejoindre' : 'Bon retour'}</span>${cut(reg ? 'Inscription' : 'Connexion', 'mid')}
      ${!CONFIGURED && !DEMO ? '<p class="err">Firebase n’est pas encore configuré (firebase-config.js).</p>' : ''}
      ${DEMO ? `<div class="demo-box"><b>Mode démo</b><p>Choisis un compte de test (aucune donnée réelle) :</p>
        <div class="row"><button class="btn btn-small" type="button" data-act="demosignin" data-v="member">Membre</button><button class="btn btn-small navy" type="button" data-act="demosignin" data-v="admin">Administrateur</button></div></div>` : ''}
      <form data-form="auth">
        ${reg ? `<label class="f" for="a-first-name">Prénom</label><input id="a-first-name" name="firstName" required maxlength="60" autocomplete="given-name">
        <label class="f" for="a-last-name">Nom de famille</label><input id="a-last-name" name="lastName" required maxlength="80" autocomplete="family-name">
        <label class="f" for="a-age">Âge</label><input id="a-age" name="age" type="number" min="15" max="120" required inputmode="numeric" autocomplete="bday-year">
        <p class="muted age-notice">L’inscription est réservée aux personnes âgées de 15 ans ou plus.</p>
        <label class="f" for="a-del">Délégation</label><select id="a-del" name="delegation" required><option value="" selected disabled>Choisir une délégation</option>${cities.map((d) => `<option value="${esc(d)}">${esc(d)}</option>`).join('')}</select>
        <label class="f" for="a-animator-since">Depuis combien de temps es-tu animateur ?</label><select id="a-animator-since" name="animatorSince" required>
          <option value="" selected disabled>Choisir une réponse</option><option value="not-yet">Je ne suis pas encore animateur</option><option value="under-1">Moins d’un an</option><option value="1-3">Entre 1 et 3 ans</option><option value="over-3">Plus de 3 ans</option>
        </select>
        <label class="f" for="a-training">Formation envisagée</label><select id="a-training" name="trainingPlan" required>
          <option value="none">Aucune pour le moment</option><option value="maayan">Je vais passer Maayan</option>
        </select>` : ''}
        <label class="f" for="a-mail">E-mail</label><input id="a-mail" name="email" type="email" required autocomplete="email">
        <label class="f" for="a-pw">Mot de passe</label><input id="a-pw" name="password" type="password" required minlength="6" autocomplete="${reg ? 'new-password' : 'current-password'}">
        <label class="chk legal-consent"><input type="checkbox" name="legalConsent" required> J’ai lu et j’accepte les <a href="#/confidentialite">règles de confidentialité</a> et les <a href="#/cgu">conditions d’utilisation</a>.</label>
        <p class="muted" style="font-size:.82rem">Les données servent au fonctionnement de l’application. Les animateurs et responsables voient ton nom et ta délégation ; les e-mails restent réservés aux administrateurs.</p>
        <p class="err" id="auth-err" hidden></p>
        <div class="form-actions"><button class="btn" type="submit">${reg ? 'Créer mon compte' : 'Me connecter'}</button>
          <button class="btn ghost" type="button" data-act="authmode">${reg ? 'J’ai déjà un compte' : 'Créer un compte'}</button></div>
        ${!reg ? '<p><button class="btn ghost btn-small" type="button" data-act="resetpw" style="box-shadow:none;padding-left:0">Mot de passe oublié</button></p>' : ''}
      </form></div>`;
  }
  const p = S.profile || {};
  const cards = visibleCards();
  const owned = cards.filter((c) => S.collection.has(c.id));
  const dups = [...S.collection.values()].reduce((s, c) => s + Math.max(0, (Number(c.count) || 1) - 1), 0);
  const pct = cards.length ? Math.round((owned.length / cards.length) * 100) : 0;
  const myEvents = S.events.filter((e) => evStats(e).myStatus === 'yes' || evStats(e).myStatus === 'wait');
  return `<span class="kicker">Mon espace</span>${cut('Mon compte', 'big')}
  <div class="grid g2" style="margin-top:1rem">
    <section class="block">
      <h3 class="serif" style="font-size:1.5rem">${esc(p.name || S.user.email)}</h3>
      <p class="type">${esc(S.user.email)}</p>
      <p><span class="chip ${isAdmin() ? 'o' : ''}">${esc(ROLES[myRole()]?.label || 'Membre')}</span> <span class="chip y">${esc(p.delegation || S.del)}</span>${p.photoURL ? '' : ''}</p>
      <form data-form="profile">
        <label class="f" for="pf-name">Prénom ou pseudo</label><input id="pf-name" name="name" value="${esc(p.name || '')}" required maxlength="60">
        <label class="f" for="pf-del">Délégation</label><select id="pf-del" name="delegation">${shabbatCities().map((c) => `<option ${(p.delegation || S.del) === c.name ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
        ${photoField(p.photoURL || '', 'photoURL')}
        ${('Notification' in window && Notification.permission === 'granted') ? '' : `<h4 class="type" style="margin:1rem 0 .3rem">Préférences d’alertes</h4>
        <label class="chk"><input type="checkbox" name="notifyEvents" ${p.notifyEvents !== false ? 'checked' : ''}> Rappels d’événements (J-7, J-3, jour J)</label>
        <label class="chk"><input type="checkbox" name="notifyCards" ${p.notifyCards !== false ? 'checked' : ''}> Nouvelle carte et carte du jour</label>
        <label class="chk"><input type="checkbox" name="notifyContent" ${p.notifyContent !== false ? 'checked' : ''}> Nouveaux contenus (anecdotes et quiz)</label>`}
        <div class="form-actions"><button class="btn" type="submit">Enregistrer</button><button class="btn navy" type="button" data-act="logout">Se déconnecter</button></div>
      </form>
      <hr>
      <h3 class="serif">Supprimer mon compte</h3>
      <p class="muted">Cette action supprime ton profil, tes inscriptions, tes cartes enregistrées, tes fiches et tes jetons de notification. Elle est définitive.</p>
      <button class="btn danger" type="button" data-act="delete-account">Supprimer définitivement mon compte</button>
    </section>
    <section class="block alt">
      <h3 class="serif">Mes statistiques</h3>
      <div class="stats"><div><b>${owned.length}</b><small>cartes découvertes</small></div><div><b>${pct} %</b><small>album complété</small></div><div><b>${dups}</b><small>doublons</small></div><div><b>${myEvents.length}</b><small>événements</small></div></div>
      <h3 class="serif" style="margin-top:1.2rem">Mes inscriptions</h3>
      ${myEvents.length ? myEvents.map((e) => { const st = evStats(e); return `<div class="admin-item"><span><b>${esc(e.title)}</b><br><small class="muted">${esc(fmtDay(toDate(e.date)))} · ${esc(st.myStatus === 'wait' ? `liste d’attente (n°${st.waitRank})` : 'confirmé')}</small></span><button class="btn btn-small navy" data-act="rsvp" data-id="${esc(e.id)}" data-ans="no">Me désister</button></div>`; }).join('') : '<p class="muted">Aucune inscription pour le moment.</p>'}
      <h3 class="serif" style="margin-top:1.2rem">Alertes et installation</h3>
      <p>Les alertes de l’application (rappels, nouveautés) s’affichent dans la cloche. Pour recevoir les alertes sur l’appareil, active-les ici.</p>
      <button class="btn btn-small" data-act="askperm">Activer les alertes locales</button>
      <p class="muted" style="font-size:.85rem">Les notifications push quand l’application est fermée demandent Firebase Cloud Messaging et un serveur d’envoi (gratuit dans l’offre Spark pour un volume normal, voir Admin Règles &amp; limites).</p>
      <p class="muted">Installer sur téléphone : menu du navigateur « Ajouter à l’écran d’accueil ».</p>
      <a class="btn btn-small alt" href="#/album">Mon album</a>
    </section>
  </div>`;
}

/* ============================== Notifications ============================== */
function notifications() {
  const list = [];
  if (!S.user) return list;
  const p = S.profile || {};
  const today0 = new Date(); today0.setHours(0, 0, 0, 0);
  if (p.notifyEvents !== false) {
    upcomingEvents().forEach((ev) => {
      const st = evStats(ev);
      if (st.myStatus !== 'yes' && st.myStatus !== 'wait') return;
      const d = toDate(ev.date); const e0 = new Date(d); e0.setHours(0, 0, 0, 0);
      const diff = Math.round((e0 - today0) / 864e5);
      const label = { 7: 'J-7', 3: 'J-3', 0: 'Aujourd’hui', 1: 'Demain' }[diff];
      if (label) list.push({ key: `ev-${ev.id}-${diff}`, icon: '📅', text: `${label} : ${ev.title} (${fmtTime(d)})`, href: '#/agenda' });
    });
    const seenEv = Number(localStorage.getItem('dejj-seen-events') || 0);
    if (seenEv) S.events.forEach((ev) => { const c = toDate(ev.createdAt); if (c && c.getTime() > seenEv) list.push({ key: `new-${ev.id}`, icon: '🆕', text: `Nouvel événement : ${ev.title}`, href: '#/agenda' }); });
  }
  if (p.notifyCards !== false) {
    if (canOpenBooster()) list.push({ key: `boost-${localDay()}`, icon: '🎴', text: 'Ton booster gratuit du jour est disponible.', href: '#/boosters' });
    const dc = dailyCard(); if (dc) list.push({ key: `card-${localDay()}-${dc.id}`, icon: '▣', text: `Carte du jour : ${dc.name}`, href: '#/' });
  }
  if (p.notifyContent !== false) {
    const an = anecdoteOfDay(); if (an) list.push({ key: `an-${localDay()}-${an.id}`, icon: '📖', text: `Anecdote du jour : ${an.title}`, href: '#/' });
  }
  return list;
}
function fireBrowserNotifs() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const done = (() => { try { return JSON.parse(localStorage.getItem('dejj-notified') || '[]'); } catch { return []; } })();
  const fresh = notifications().filter((n) => !done.includes(n.key));
  if (!fresh.length) return;
  fresh.forEach((n) => {
    navigator.serviceWorker?.getRegistration()
      .then((reg) => (reg ? reg.showNotification('DEJJ Community', { body: n.text, icon: 'icon.svg', badge: 'icon.svg', tag: n.key })
        : new Notification('DEJJ Community', { body: n.text, icon: 'icon.svg' })))
      .catch(() => {});
    done.push(n.key);
  });
  localStorage.setItem('dejj-notified', JSON.stringify(done.slice(-120)));
}
async function askPermission() {
  if (!('Notification' in window)) return toast('Les alertes ne sont pas disponibles sur ce navigateur.');
  const r = await Notification.requestPermission();
  toast(r === 'granted' ? 'Alertes activées sur cet appareil.' : 'Alertes refusées.');
  if (r === 'granted') {
    // L’accord système active les trois catégories d’alertes et masque leurs réglages individuels.
    const allAlerts = { notifyEvents: true, notifyCards: true, notifyContent: true };
    if (S.profile) S.profile = { ...S.profile, ...allAlerts };
    if (DEMO && D?.users?.[S.user?.uid]) {
      Object.assign(D.users[S.user.uid], allAlerts); demoPersist();
    } else if (db && S.user) {
      try { await updateDoc(doc(db, 'users', S.user.uid), allAlerts); }
      catch (e) { console.warn('Préférences d’alertes', e?.code || e?.message); }
    }
    fireBrowserNotifs(); registerPushToken();
  }
  refresh(true);
}
// Push réel (facultatif) : nécessite FCM + clé VAPID + un serveur d'envoi. Voir Admin Règles & limites.
async function registerPushToken() {
  const vapidKey = S.cfgApp?.vapidKey;
  if (!vapidKey || !app || !S.user || !('serviceWorker' in navigator)) return;
  try {
    const { getMessaging, getToken } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging.js');
    const messaging = getMessaging(app);
    const reg = await navigator.serviceWorker.ready;
    const token = await getToken(messaging, { vapidKey, serviceWorkerRegistration: reg });
    if (token) await setDoc(doc(db, 'users', S.user.uid, 'pushTokens', token.slice(0, 60)), { token, at: serverTimestamp(), ua: navigator.userAgent.slice(0, 120) }, { merge: true });
  } catch (e) { console.warn('push', e?.code || e?.message); }
}

/* ============================== Administration ============================== */
const F = (n, l, t = 'text', o = {}) => ({ n, l, t, ...o });
const CITY_OPTS = () => [['', 'Toutes'], ...shabbatCities().map((c) => [c.name, c.name])];
const TABS = {
  events: {
    label: 'Événements', coll: 'events', min: 'responsable', stamp: true,
    title: (d) => d.title, sub: (d) => (toDate(d.date) ? `${localDay(toDate(d.date))} · ${d.place || ''}${d.capacity ? ` · ${d.capacity} places` : ' · illimité'}` : ''),
    sort: (a, b) => (toDate(b.date) || 0) - (toDate(a.date) || 0),
    fields: [F('title', 'Titre'), F('date', 'Date et heure de début', 'datetime'), F('endDate', 'Fin (facultatif)', 'datetime', { opt: 1 }),
      F('place', 'Lieu'), F('delegation', 'Délégation', 'select', { options: CITY_OPTS(), opt: 1 }),
      F('capacity', 'Places (0 = illimité, liste d’attente possible)', 'number', { def: 0 }),
      F('animators', 'Animateurs (facultatif, un nom par ligne)', 'lines', { rows: 3, opt: 1 }),
      F('registrationOpen', 'Activer les inscriptions sur l’application', 'bool', { def: true }),
      F('registrationUrl', 'Lien externe d’inscription (facultatif)', 'text', { opt: 1, ph: 'https://…' }),
      F('description', 'Description (visible sur la fiche)', 'textarea'),
      F('image', 'Visuel (photo)', 'photo', { opt: 1 }),
      F('published', 'Publié', 'bool', { def: true })]
  },
  rsvps: { label: 'Inscriptions', coll: 'events', min: 'animateur', special: 'rsvps' },
  news: {
    label: 'Actualités', coll: 'news', min: 'responsable', stamp: true, title: (d) => d.title, sub: (d) => `${(d.body || '').slice(0, 55)} · ${d.durationDays || 7} jours`,
    sort: (a, b) => (toDate(b.createdAt) || 0) - (toDate(a.createdAt) || 0),
    fields: [F('title', 'Titre'), F('body', 'Texte', 'textarea', { rows: 6 }), F('durationDays', 'Durée de publication (en jours)', 'number', { def: 7 }), F('published', 'Publié', 'bool', { def: true })]
  },
  cards: {
    label: 'Cartes', coll: 'cards', min: 'admin', id: { label: 'Identifiant (sans espace, ex. animateur-boucles)', from: 'name' },
    title: (d) => d.name, sub: (d) => `${RAR[d.rarity]?.label || ''} · ${d.collection || ''}${d.published === false ? ' · masquée' : ''}${d.inPack === false ? ' · hors booster' : ''}`,
    sort: (a, b) => (a.order ?? 999) - (b.order ?? 999),
    fields: [F('name', 'Nom (à confirmer par l’auteur de la fiche)'), F('nickname', 'Surnom ou totem', 'text', { opt: 1 }),
      F('role', 'Fonction', 'text', { opt: 1, ph: 'ex. Animatrice, Vice-présidente, Fondateur' }),
      F('category', 'Catégorie', 'select', { options: [['', '—'], ...Object.entries(CATS)] }),
      F('anecdote', '1 · Anecdote (mise en avant sur la carte)', 'textarea', { rows: 4, required: true }),
      F('career', '2 · Parcours (une étape par ligne, ex. 2019 : Animatrice)', 'lines', { rows: 5, opt: 1 }),
      F('joinYear', '3 · Année d’arrivée au DEJJ (uniquement si confirmée)', 'number', { opt: 1, ok: 1 }),
      F('years', 'Période affichée si année inconnue (ex. 1921-2007)', 'text', { opt: 1 }),
      F('quote', 'Citation exacte (facultatif)', 'textarea', { rows: 2, opt: 1 }), F('quoteBy', 'Auteur de la citation', 'text', { opt: 1 }),
      F('rarity', 'Rareté', 'select', { options: Object.entries(RAR).map(([k, v]) => [k, v.label]) }),
      F('collection', 'Collection (ex. Légendes du DEJJ, Animateurs, Souvenirs)', 'text', { def: 'Animateurs' }),
      F('order', 'Ordre d’affichage dans la collection', 'number', { opt: 1, ok: 1 }),
      F('image', 'Photo d’origine', 'photo', { opt: 1 }),
      F('imagePos', 'Cadrage (ex. 50% 22%)', 'text', { opt: 1, ph: '50% 22%' }), F('imageZoom', 'Zoom (1 = normal, 1.3 = rapproché)', 'number', { opt: 1, ok: 1, step: '0.05' }),
      F('sources', 'Source / vérification (lien La Saga, autorisation photo…)', 'text', { opt: 1 }),
      F('historical', 'Carte historique (La Saga)', 'bool', { def: false }),
      F('toVerify', 'Marquer « à valider » (visible en admin)', 'bool', { def: false }),
      F('published', 'Publiée', 'bool', { def: true }),
      F('inPack', 'Tirable dans les boosters', 'bool', { def: true })]
  },
  daily: {
    label: 'Carte du jour', coll: 'daily', min: 'responsable', id: { label: 'Date (AAAA-MM-JJ)', date: true },
    title: (d) => cardById(d.cardId)?.name || d.cardId, sub: (d) => d.id, sort: (a, b) => b.id.localeCompare(a.id), planning: 'daily',
    fields: [F('cardId', 'Carte à publier', 'cardselect')],
    note: 'Sans programmation, la carte du jour tourne automatiquement dans la collection (une carte par jour).'
  },
  anecdotes: {
    label: 'Anecdotes', coll: 'anecdotes', min: 'responsable', stamp: true, title: (d) => d.title, sub: (d) => `${d.year || ''}${d.date ? ` · publiée le ${d.date}` : ''}${d.published === false ? ' · masquée' : ''}`,
    sort: (a, b) => (toDate(b.createdAt) || 0) - (toDate(a.createdAt) || 0),
    fields: [F('title', 'Titre'), F('year', 'Année ou période', 'text', { opt: 1 }), F('date', 'Programmer pour le (AAAA-MM-JJ, facultatif)', 'text', { opt: 1 }),
      F('body', 'Texte', 'textarea', { rows: 6 }), F('published', 'Publiée', 'bool', { def: true })]
  },
  quiz: {
    label: 'Quiz', coll: 'quiz', min: 'responsable', stamp: true, title: (d) => d.question, sub: (d) => (d.options || [])[d.answer] || '',
    fields: [F('question', 'Question'), F('options', 'Réponses possibles (une par ligne)', 'lines', { rows: 4 }),
      F('answer', 'N° de la bonne réponse (1, 2, 3…)', 'number', { off: -1, def: 1, ok: 1 }), F('published', 'Publié', 'bool', { def: true })]
  },
  parasha: {
    label: 'Paracha', coll: 'parashot', min: 'responsable', id: { label: 'Nom de la paracha (ex. Vayera)', norm: true, from: 'name' },
    title: (d) => d.name, sub: (d) => (d.story || '').slice(0, 70),
    fields: [F('name', 'Nom (comme affiché par Hebcal : ex. Vayishlach)'), F('story', 'Explication de la paracha', 'textarea', { rows: 12 }),
      F('source', 'Source', 'text', { opt: 1 }), F('published', 'Publiée', 'bool', { def: true })]
  },
  members: { label: 'Membres & rôles', coll: 'users', min: 'admin', special: 'members' },
  config: { label: 'Boosters & réglages', coll: 'config', min: 'admin', special: 'config' },
  help: { label: 'Règles & limites', coll: 'config', min: 'animateur', special: 'help' }
};

function pageAdmin() {
  if (!can('animateur')) {
    return `<span class="kicker">Accès réservé</span>${cut('Administration', 'big')}<div class="block" style="margin-top:1rem"><p>Cette section est réservée aux animateurs, responsables et administrateurs. ${S.user ? 'Ton compte n’a pas encore ce rôle.' : ''}</p>${!S.user ? '<a class="btn" href="#/compte">Connexion</a>' : ''}</div>`;
  }
  const avail = Object.entries(TABS).filter(([, v]) => can(v.min));
  if (!avail.some(([k]) => k === S.adm.tab)) S.adm.tab = avail[0][0];
  const cfg = TABS[S.adm.tab];
  const tabs = `<div class="tabs">${avail.map(([k, v]) => `<button class="${S.adm.tab === k ? 'on' : ''}" data-act="admtab" data-v="${k}">${v.label}</button>`).join('')}</div>`;
  const importPanel = isAdmin() ? adminImportPanel() : '';
  let body = '<p>Chargement…</p>';
  if (cfg.special === 'members') body = adminMembers();
  else if (cfg.special === 'config') body = adminConfig();
  else if (cfg.special === 'help') body = adminHelp();
  else if (cfg.special === 'rsvps') body = adminRsvps();
  else body = adminCrud(cfg);
  return `<span class="kicker">Espace sécurisé</span>${cut('Administration', 'big')}<p class="muted">Rôle : <b>${esc(ROLES[myRole()]?.label || 'Membre')}</b> · ${esc(ROLES[myRole()]?.desc || '')}</p>${importPanel}${tabs}${body}`;
}

function adminImportPanel() {
  return `<section class="block admin-import" style="margin:1rem 0">
    <span class="kicker">Outils administrateur</span><h3 class="serif">Importer des contenus</h3>
    <p>Importe un fichier JSON pour ajouter ou mettre à jour plusieurs cartes, événements, actualités, anecdotes, quiz ou parachiot en une seule opération. Les images doivent être indiquées par une URL ou un chemin du dépôt GitHub dans le champ <code>image</code>.</p>
    <form data-form="bulkimport">
      <label class="f" for="admin-import-file">Fichier de contenus (.json)</label>
      <input id="admin-import-file" name="importFile" type="file" accept=".json,application/json" required>
      <small class="muted">Format attendu : un objet JSON avec des listes nommées « cards », « events », « news », « anecdotes », « quiz » ou « parashot ». Chaque élément doit contenir les champs habituels de sa rubrique.</small>
      <div class="form-actions"><button class="btn" type="submit">Importer le fichier</button></div>
    </form>
  </section>`;
}

function fieldValue(f, ed) {
  const d = ed?.data;
  if (!d || d[f.n] === undefined) return f.def ?? '';
  const v = d[f.n];
  if (f.t === 'datetime') return toDate(v) ? toLocalInput(toDate(v)) : '';
  if (f.t === 'lines' || f.t === 'cardselect') return f.t === 'lines' ? (v || []).join('\n') : v;
  if (f.off) return Number(v) - f.off;
  if (f.t === 'bool') return v !== false;
  return v;
}

function fieldHtml(f, ed) {
  const v = fieldValue(f, ed); const id = 'f-' + f.n;
  const req = f.required ? 'required' : '';
  let input;
  if (f.t === 'textarea') input = `<textarea id="${id}" name="${f.n}" rows="${f.rows || 4}" ${req}>${esc(v)}</textarea>`;
  else if (f.t === 'lines') input = `<textarea id="${id}" name="${f.n}" rows="${f.rows || 4}" ${req}>${esc(v)}</textarea>`;
  else if (f.t === 'select') input = `<select id="${id}" name="${f.n}">${f.options.map(([k, l]) => `<option value="${esc(k)}" ${v === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  else if (f.t === 'cardselect') input = `<select id="${id}" name="${f.n}">${visibleCards().map((c) => `<option value="${esc(c.id)}" ${v === c.id ? 'selected' : ''}>${esc(c.name)} (${RAR[c.rarity]?.label})</option>`).join('')}</select>`;
  else if (f.t === 'photo') input = photoField(v, f.n);
  else if (f.t === 'bool') input = `<label class="chk"><input type="checkbox" id="${id}" name="${f.n}" ${v !== false ? 'checked' : ''}> ${esc(f.l)}</label>`;
  else if (f.t === 'datetime') input = `<input id="${id}" name="${f.n}" type="datetime-local" value="${esc(v)}" ${req}>`;
  else if (f.t === 'number') input = `<input id="${id}" name="${f.n}" type="number" ${f.ok ? '' : 'min="0"'} step="${f.step || '1'}" value="${esc(v)}" ${req}>`;
  else input = `<input id="${id}" name="${f.n}" value="${esc(v)}" ${req} placeholder="${esc(f.ph || '')}">`;
  if (f.t === 'bool') return input;
  return `<label class="f" for="${id}">${esc(f.l)}</label>${input}`;
}

function planningGrid(kind) {
  const base = S.adm.planMonth instanceof Date ? S.adm.planMonth : new Date();
  const y = base.getFullYear(), m = base.getMonth();
  const first = new Date(y, m, 1);
  const start = (first.getDay() + 6) % 7; // lundi en premier
  const days = new Date(y, m + 1, 0).getDate();
  const docs = S.adm.docs || [];
  const map = new Map();
  docs.forEach((d) => {
    const key = kind === 'daily' ? d.id : d.id;
    if (!map.has(key)) map.set(key, d);
  });
  let cells = '';
  for (let i = 0; i < start; i++) cells += '<span class="plan-day empty"></span>';
  for (let d = 1; d <= days; d++) {
    const key = `${y}-${pad(m + 1)}-${pad(d)}`;
    const has = map.has(key) ? String(kind === 'daily' ? (cardById(map.get(key).cardId)?.name || 'carte') : (map.get(key).word || '')) : '';
    cells += `<button class="plan-day ${has ? 'has' : ''} ${key === localDay() ? 'today' : ''}" data-act="planpick" data-kind="${kind}" data-v="${key}" title="${esc(has || 'Ajouter')}"><b>${d}</b>${has ? `<small>${esc(has.slice(0, 12))}</small>` : ''}</button>`;
  }
  return `<div class="plan"><div class="plan-head"><button class="btn btn-small ghost" data-act="planprev">←</button><b>${esc(cap(base.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })))}</b><button class="btn btn-small ghost" data-act="plannext"></button></div>
    <div class="plan-grid"><span>L</span><span>M</span><span>M</span><span>J</span><span>V</span><span>S</span><span>D</span>${cells}</div></div>`;
}

function adminCrud(cfg) {
  const ed = S.adm.edit;
  const idField = cfg.id ? `<label class="f" for="f-docid">${cfg.id.label}</label><input id="f-docid" name="__id" ${cfg.id.date ? 'type="date"' : ''} value="${esc(ed?.id || (cfg.id.date ? localDay() : ''))}" ${ed ? 'readonly' : ''} placeholder="${cfg.id.from ? 'Laisser vide pour le générer depuis le nom' : ''}" ${cfg.id.from || cfg.id.date ? '' : 'required'}>` : '';
  const q = S.adm.q ? norm(S.adm.q) : '';
  const cardFilter = S.adm.cardFilter || 'all';
  const allDocs = S.adm.docs || [];
  const docs = allDocs.filter((d) => {
    if (cfg.coll === 'cards') {
      if (cardFilter === 'published' && d.published === false) return false;
      if (cardFilter === 'hidden' && d.published !== false) return false;
      if (cardFilter === 'pack' && d.inPack === false) return false;
      if (cardFilter === 'notpack' && d.inPack !== false) return false;
    }
    return !q || norm(`${cfg.title(d)} ${cfg.sub(d)} ${d.id}`).includes(q);
  });
  const form = `<form class="block" data-form="admin">${ed ? '<span class="chip o">Modification</span>' : '<span class="chip y">Nouveau</span>'}
    ${cfg.note ? `<p class="muted">${esc(cfg.note)}</p>` : ''}
    ${idField}${cfg.fields.map((f) => fieldHtml(f, ed)).join('')}
    <div class="form-actions"><button class="btn" type="submit">${ed ? 'Enregistrer' : 'Ajouter'}</button>${ed ? '<button type="button" class="btn ghost" data-act="admcancel">Annuler</button>' : ''}${['cards', 'words', 'anecdotes', 'quiz'].includes(cfg.coll) ? `<button type="button" class="btn alt" data-act="seedextra" data-coll="${cfg.coll}">Importer le contenu de départ</button>` : ''}</div></form>`;
  const cardCounts = cfg.coll === 'cards' ? {
    all: allDocs.length,
    published: allDocs.filter((d) => d.published !== false).length,
    hidden: allDocs.filter((d) => d.published === false).length,
    pack: allDocs.filter((d) => d.inPack !== false).length,
    notpack: allDocs.filter((d) => d.inPack === false).length
  } : null;
  const cardFilters = cardCounts ? `<div class="admin-card-filters" role="group" aria-label="Filtrer les cartes">
    <button type="button" class="btn btn-small ${cardFilter === 'all' ? 'navy' : 'alt'}" data-act="cardadminfilter" data-v="all">Toutes (${cardCounts.all})</button>
    <button type="button" class="btn btn-small ${cardFilter === 'published' ? 'navy' : 'alt'}" data-act="cardadminfilter" data-v="published">Publiées (${cardCounts.published})</button>
    <button type="button" class="btn btn-small ${cardFilter === 'hidden' ? 'navy' : 'alt'}" data-act="cardadminfilter" data-v="hidden">Non publiées (${cardCounts.hidden})</button>
    <button type="button" class="btn btn-small ${cardFilter === 'pack' ? 'navy' : 'alt'}" data-act="cardadminfilter" data-v="pack">Dans les boosters (${cardCounts.pack})</button>
    <button type="button" class="btn btn-small ${cardFilter === 'notpack' ? 'navy' : 'alt'}" data-act="cardadminfilter" data-v="notpack">Hors boosters (${cardCounts.notpack})</button>
  </div>` : '';
  const list = `${cardFilters}<div class="admin-tools"><input id="adm-q" placeholder="Filtrer…" value="${esc(S.adm.q)}"><span class="muted">${docs.length} / ${allDocs.length} carte${allDocs.length > 1 ? 's' : ''}</span></div>
    <div class="admin-list">${docs.map((d) => `<div class="admin-item"><span><b>${esc(cfg.title(d) || d.id)}</b><br><small class="muted">${esc(cfg.sub(d) || '')}${cfg.coll === 'events' && d.animators?.length ? ` · Animateurs : ${esc(d.animators.join(', '))}` : ''}${cfg.coll === 'events' && d.registrationOpen === false ? ' · inscriptions fermées' : ''}</small>${d.toVerify ? ' <span class="chip y">à valider</span>' : ''}${cfg.coll === 'cards' ? (d.published === false ? ' <span class="chip">Non publiée</span>' : ' <span class="chip g">Publiée</span>') : (d.published === false ? ' <span class="chip">masqué</span>' : '')}${cfg.coll === 'cards' ? (d.inPack === false ? ' <span class="chip">Hors booster</span>' : '') : ''}</span>
      <span class="row">${cfg.coll === 'events' ? `<button class="btn btn-small alt" data-act="csv" data-id="${esc(d.id)}">CSV</button><button class="btn btn-small alt" data-act="xls" data-id="${esc(d.id)}">Excel</button>` : ''}${cfg.coll === 'cards' ? `<button class="btn btn-small alt" data-act="cardpreview" data-id="${esc(d.id)}">Aperçu</button>` : ''}<button class="btn btn-small navy" data-act="admedit" data-id="${esc(d.id)}">Modifier</button><button class="btn btn-small danger" data-act="admdel" data-id="${esc(d.id)}">Supprimer</button></span></div>`).join('') || '<div class="empty">Rien pour le moment.</div>'}</div>`;
  return `${cfg.planning ? planningGrid(cfg.planning) : ''}${form}${list}`;
}

function adminMembers() {
  if (!isAdmin()) return '<p class="muted">La gestion des membres est réservée aux administrateurs.</p>';
  const q = norm(S.adm.q);
  const users = (S.adm.docs || []).filter((u) => !q || norm(`${u.name} ${isAdmin() ? u.email : ''} ${u.delegation}`).includes(q));
  const count = (r) => (S.adm.docs || []).filter((u) => (u.role || 'member') === r).length;
  const tenureLabel = { 'not-yet': 'Pas encore animateur', 'under-1': 'Moins d’un an', '1-3': '1 à 3 ans', 'over-3': 'Plus de 3 ans' };
  const trainingLabel = { none: 'Aucune formation prévue', maayan: 'Maayan prévu', bafa: 'Maayan prévu', both: 'Maayan prévu' };
  return `<div class="block"><h3 class="serif">Rôles et autorisations</h3>
    <p class="muted">Les rôles sont appliqués par les règles Firestore, pas seulement par l’interface : masquer un bouton ne suffit pas.</p>
    <div class="grid g2" style="margin-top:.6rem">${Object.entries(ROLES).map(([k, v]) => `<div class="role-card"><b>${esc(v.label)}</b> <span class="chip">${count(k)}</span><p>${esc(v.desc)}</p></div>`).join('')}</div></div>
    <div class="admin-tools"><input id="adm-q" placeholder="Rechercher un membre…" value="${esc(S.adm.q)}"><span class="muted">${users.length} membre${users.length > 1 ? 's' : ''}</span></div>
    <div class="admin-list">${users.map((u) => `<div class="admin-item"><span><b>${esc(u.name || '(sans nom)')}</b> · ${isAdmin() ? `${esc(u.email || '')} · ` : ''}${esc(u.delegation || '')}<br><small class="muted">${esc(tenureLabel[u.animatorSince] || 'Ancienneté non renseignée')} · ${esc(trainingLabel[u.trainingPlan] || 'Formation non renseignée')}</small> ${u.lastBoosterDay ? `<small class="muted">· dernier booster : ${esc(String(u.lastBoosterDay))}</small>` : ''}</span>
      <span class="row"><select data-act="setrole" data-id="${esc(u.id)}" ${u.id === S.user?.uid ? 'disabled' : ''} aria-label="Rôle de ${esc(u.name || u.id)}">
        ${Object.entries(ROLES).map(([k, v]) => `<option value="${k}" ${(u.role || 'member') === k ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}
      </select></span></div>`).join('') || '<div class="empty">Aucun membre.</div>'}</div>`;
}

function adminRsvps() {
  const evs = [...S.events].sort((a, b) => (toDate(b.date) || 0) - (toDate(a.date) || 0));
  return `<div class="block"><h3 class="serif">Listes de participants</h3>
    <p class="muted">Données personnelles : visibles uniquement par les animateurs, responsables et administrateurs. Export réservé à un usage interne (émargement, transport, intendance) — ne pas diffuser.</p>
    ${evs.map((e) => { const st = evStats(e); return `<div class="admin-item"><span><b>${esc(e.title)}</b><br><small class="muted">${esc(fmtDay(toDate(e.date)))} · ${plural(st.confirmed.length, 'inscrit')}${st.waitlist.length ? ` · ${st.waitlist.length} en attente` : ''}${st.no.length ? ` · ${st.no.length} absent(s)` : ''}</small></span>
      <span class="row"><button class="btn btn-small alt" data-act="csv" data-id="${esc(e.id)}">CSV</button><button class="btn btn-small alt" data-act="xls" data-id="${esc(e.id)}">Excel</button><button class="btn btn-small navy" data-act="rsvpview" data-id="${esc(e.id)}">Voir la liste</button></span></div>`; }).join('') || '<div class="empty">Aucun événement.</div>'}</div>`;
}

function adminConfig() {
  const cfg = boosterCfg();
  const ch = S.cfgChabbat || {};
  const ap = S.cfgApp || {};
  const cities = shabbatCities();
  return `<form class="block" data-form="booster">
    <span class="kicker">Boosters</span><h3 class="serif">Probabilités et règles</h3>
    <p class="muted">Par défaut : 60 % commune, 28 % rare, 9 % épique, 3 % légendaire. Le total n’a pas besoin de faire exactement 100 : les valeurs sont proportionnelles.</p>
    <div class="grid g2">
      <div><h4 class="type">Par carte</h4>${Object.entries(RAR).map(([k, v]) => `<label class="f" for="pc-${k}">${v.label} (%)</label><input id="pc-${k}" name="perCard_${k}" type="number" min="0" step="0.1" value="${esc(cfg.perCard[k])}">`).join('')}</div>
      <div><h4 class="type">Par booster (si mode « un tirage par booster »)</h4>${Object.entries(RAR).map(([k, v]) => `<label class="f" for="pk-${k}">${v.label} (%)</label><input id="pk-${k}" name="packOdds_${k}" type="number" min="0" step="0.1" value="${esc(cfg.packOdds[k])}">`).join('')}</div>
    </div>
    <label class="f" for="b-mode">Mode d’application des probabilités</label>
    <select id="b-mode" name="mode"><option value="card" ${cfg.mode === 'card' ? 'selected' : ''}>Chaque carte du booster (recommandé)</option><option value="pack" ${cfg.mode === 'pack' ? 'selected' : ''}>Un tirage global par booster</option></select>
    <label class="f" for="b-size">Nombre de cartes par booster</label><input id="b-size" name="packSize" type="number" min="1" max="20" value="${esc(cfg.packSize)}">
    <label class="chk"><input type="checkbox" name="minRareLast" ${cfg.minRareLast ? 'checked' : ''}> La dernière carte est au moins rare</label>
    <label class="chk"><input type="checkbox" name="allowDuplicates" ${cfg.allowDuplicates !== false ? 'checked' : ''}> Autoriser les doublons</label>
    <div class="form-actions"><button class="btn" type="submit">Enregistrer les probabilités</button></div>
  </form>
  <form class="block" data-form="chabbat">
    <span class="kicker">Chabbat</span><h3 class="serif">Villes et paramètres</h3>
    <p class="muted">Source Hebcal (gratuite, sans clé). Les horaires suivent le fuseau Europe/Paris et les changements d’heure automatiquement.</p>
    ${cities.map((c, i) => `<div class="row" style="align-items:end"><div style="flex:1"><label class="f" for="city-${i}">Ville ${i + 1}</label><input id="city-${i}" name="city_${i}" value="${esc(c.name)}"></div><div style="flex:1"><label class="f" for="geo-${i}">Identifiant GeoNames</label><input id="geo-${i}" name="geo_${i}" value="${esc(c.geonameid)}"></div></div>`).join('')}
    <label class="f" for="ch-b">Minutes avant le coucher du soleil pour l’allumage (0 = comme Hebcal)</label><input id="ch-b" name="candleMinutes" type="number" min="0" max="120" value="${esc(ch.candleMinutes || 0)}">
    <label class="chk"><input type="checkbox" name="havdalah" ${ch.havdalah !== 'off' ? 'checked' : ''}> Afficher la Havdala</label>
    <div class="form-actions"><button class="btn" type="submit">Enregistrer Chabbat</button></div>
  </form>
  <form class="block" data-form="appconfig">
    <span class="kicker">Application</span><h3 class="serif">Réglages généraux</h3>
    <label class="f" for="ap-title">Message d’accueil (facultatif)</label><input id="ap-title" name="welcome" value="${esc(ap.welcome || '')}">
    <label class="f" for="ap-vapid">Clé VAPID (notifications push, facultatif)</label><input id="ap-vapid" name="vapidKey" value="${esc(ap.vapidKey || '')}" placeholder="BExxxxxxxxx… (Firebase Cloud Messaging Web Push)">
    <label class="chk"><input type="checkbox" name="storageEnabled" ${ap.storageEnabled ? 'checked' : ''}> Téléversement des photos via Firebase Storage</label>
    <div class="form-actions"><button class="btn" type="submit">Enregistrer</button></div>
  </form>`;
}

function adminHelp() {
  return `<div class="block"><span class="kicker">Transparence</span><h3 class="serif">Ce qui est gratuit, ce qui ne l’est pas</h3>
  <ul class="help">
    <li><b>GitHub Pages</b> — hébergement : <b>0 €</b> (site public).</li>
    <li><b>Firebase Authentication</b> (e-mail/mot de passe), <b>Cloud Firestore</b>, <b>Security Rules</b> : offre <b>Spark gratuite</b> dans les quotas (50 000 lectures et 20 000 écritures par jour, 1 Gio stocké). Une communauté de quelques centaines de membres reste largement dedans.</li>
    <li><b>Photos</b> : l’administrateur peut choisir un fichier image directement depuis son appareil. L’application le compresse et l’enregistre dans la fiche Firestore (limite de taille volontairement réduite). Pour les images volumineuses ou nombreuses, privilégier les fichiers hébergés dans le dépôt GitHub.</li>
    <li><b>Hebcal</b> (horaires de Chabbat, paracha) : API <b>gratuite</b>, sans clé.</li>
    <li><b>Notifications push</b> (application fermée) : Firebase Cloud Messaging est gratuit, mais l’envoi programmé (J-7, J-3, jour J) demande <b>Cloud Functions</b> — plan Blaze obligatoire, avec un coût généralement de quelques centimes à quelques euros par mois selon le volume — ou un petit serveur. <b>Les alertes internes (cloche) et les notifications locales fonctionnent sans serveur et à 0 €.</b></li>
    <li><b>Booster</b> : le tirage et le quota quotidien sont vérifiés côté serveur (transaction + journal <code>boosters</code> + règles Firestore), ce qui empêche une seconde ouverture et le rejeu sur un autre appareil. Reste une limite honnête : un utilisateur malveillant qui connaît son propre navigateur peut inspecter le code du tirage ; la valeur marchande étant nulle, ce n’est pas un risque réel. Pour un tirage « aveugle » total, il faudrait une Cloud Function.</li>
    <li><b>Export Excel</b> : fichier .xls (tableur HTML) généré dans le navigateur, ouvert par Excel, LibreOffice et Google Sheets. Aucune bibliothèque payante.</li>
    <li><b>Photos</b> : aucune image générée par IA n’est utilisée pour représenter une personne ; l’écusson DEJJ est un visuel décoratif de la collection, la photo réelle de chaque personne reste visible et prioritaire.</li>
  </ul></div>
  <div class="block" style="margin-top:1rem"><span class="kicker">Données personnelles</span><h3 class="serif">Bonnes pratiques</h3>
  <ul class="help">
    <li>Les listes de participants (nom et délégation) sont lisibles par les animateurs, responsables et administrateurs ; les e-mails sont réservés aux administrateurs.</li>
    <li>Chaque membre ne peut lire que son propre profil et sa propre collection. Les profils complets des autres membres sont réservés aux administrateurs.</li>
    <li>Les rôles sont stockés dans <code>users/{uid}.role</code> et contrôlés par les règles Firestore.</li>
    <li>Avant diffusion, valider les cartes historiques (sources La Saga) et les droits sur les photos.</li>
  </ul></div>`;
}

/* ---------- Chargement de l'admin ---------- */
async function loadAdmin(tab = S.adm.tab) {
  const cfg = TABS[tab];
  if ((!db && !DEMO) || !cfg || !can(cfg.min)) return;
  if (S.adm.loadingTab === tab || S.adm.loadedTab === tab) return;
  S.adm = { ...S.adm, loadingTab: tab };
  try {
    if (tab === 'config' || tab === 'help') {
      S.adm = { ...S.adm, tab, docs: [S.cfgBooster, S.cfgChabbat, S.cfgApp], edit: null, loadedTab: tab };
    } else if (DEMO) {
      if (!D) demoLoad();
      let docs = [];
      if (cfg.special === 'members') docs = Object.entries(D.users).map(([id, v]) => ({ id, ...v }));
      else docs = Object.entries(D[cfg.coll] || {}).map(([id, v]) => ({ id, ...v }));
      if (tab === 'cards') {
        const merged = new Map(allCards().map((c) => [c.id, c]));
        docs.forEach((c) => merged.set(c.id, { ...(merged.get(c.id) || {}), ...c }));
        docs = [...merged.values()];
      }
      if (cfg.sort) docs.sort(cfg.sort);
      S.adm = { ...S.adm, tab, docs, edit: null, loadedTab: tab };
    } else {
      let docs = [];
      if (cfg.special === 'members') {
        if (!isAdmin()) throw new Error('admin-required');
        const snap = await getDocs(collection(db, 'users'));
        docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        docs.sort((a, b) => roleRank(b.role) - roleRank(a.role) || String(a.name || '').localeCompare(String(b.name || ''), 'fr'));
      } else {
        const snap = await getDocs(collection(db, cfg.coll));
        docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        if (tab === 'cards') {
          const merged = new Map(allCards().map((c) => [c.id, c]));
          docs.forEach((c) => merged.set(c.id, { ...(merged.get(c.id) || {}), ...c }));
          docs = [...merged.values()];
        }
        if (cfg.sort) docs.sort(cfg.sort);
      }
      S.adm = { ...S.adm, tab, docs, edit: null, loadedTab: tab };
    }
  } catch (e) {
    console.error(e);
    toast('Lecture impossible : vérifie les règles Firestore. ' + (e.code || ''));
    S.adm = { ...S.adm, tab, docs: [], edit: null, loadedTab: tab };
  } finally {
    if (S.adm.loadingTab === tab) S.adm = { ...S.adm, loadingTab: null };
  }
  if (route().startsWith('#/admin') && S.adm.tab === tab) refresh(true);
}
function hydrateAdmin() {
  const tab = S.adm.tab;
  if (can('animateur') && S.adm.loadedTab !== tab && S.adm.loadingTab !== tab) loadAdmin(tab);
}

async function loadRsvpNames(ids) {
  if (DEMO || !db || !canSeeRsvps() || !ids?.length) return;
  for (const evId of ids) {
    if (S.rsvpNames[evId]) continue;
    try {
      const snap = await getDocs(collection(db, 'events', evId, 'names'));
      S.rsvpNames[evId] = new Map(snap.docs.map((d) => [d.id, d.data()]));
    } catch (e) { /* droits : animateur requis */ }
  }
  refresh();
}

/* ---------- Écritures admin ---------- */
async function saveAdmin(form) {
  const cfg = TABS[S.adm.tab]; const fd = new FormData(form); const data = {};
  for (const f of cfg.fields) {
    if (f.t === 'photo') { data[f.n] = String(fd.get(f.n) || '').trim(); continue; }
    let v = fd.get(f.n);
    if (f.t === 'bool') v = fd.get(f.n) === 'on';
    else if (f.t === 'number') v = v === null || v === '' ? null : Number(v) + (f.off || 0);
    else if (f.t === 'datetime') v = v ? new Date(v) : null; // le SDK Firestore convertit les Date en Timestamp
    else if (f.t === 'lines') v = String(v || '').split('\n').map((s) => s.trim()).filter(Boolean);
    else v = String(v ?? '').trim();
    data[f.n] = v;
  }
  if (S.adm.tab === 'quiz') {
    if (!Array.isArray(data.options) || data.options.length < 2) return toast('Il faut au moins deux réponses possibles.');
    if (data.answer < 0 || data.answer >= data.options.length) return toast('Numéro de bonne réponse invalide.');
  }
  if (S.adm.tab === 'cards' && !data.anecdote) return toast('L’anecdote est obligatoire : elle doit apparaître avant le parcours sur la carte.');
  if (S.adm.tab === 'news') {
    const days = Number(data.durationDays);
    if (!Number.isFinite(days) || days < 1 || days > 365) return toast('La durée doit être comprise entre 1 et 365 jours.');
    data.expiresAt = new Date(Date.now() + days * 86400000);
  }
  let id = S.adm.edit?.id;
  if (S.adm.tab === 'events') {
    if (!(data.date instanceof Date) || Number.isNaN(data.date.getTime())) {
      return toast('Date de début invalide.');
    }
    if (!S.adm.edit) data.published = true;
    data.published = data.published === true;
  }
  if (!id) {
    if (cfg.id) {
      let raw = String(fd.get('__id') || '').trim();
      if (!raw && cfg.id.from) raw = data[cfg.id.from];
      id = cfg.id.date ? raw : cfg.id.norm ? norm(raw) : slug(raw);
      if (!id) return toast('Identifiant manquant.');
    } else id = DEMO ? `demo-${Date.now().toString(36)}` : doc(collection(db, cfg.coll)).id;
    if (cfg.stamp) data.createdAt = DEMO ? new Date().toISOString() : serverTimestamp();
  }
  if (DEMO) {
    const store = cfg.coll === 'users' ? D.users : (D[cfg.coll] = D[cfg.coll] || {});
    const plain = { ...data };
    // En mode démo, les dates sont stockées en texte ISO (pas de Timestamp Firestore).
    cfg.fields.forEach((f) => { if (f.t === 'datetime') plain[f.n] = data[f.n] instanceof Date ? data[f.n].toISOString() : (data[f.n] || null); });
    store[id] = { ...(store[id] || {}), ...plain, ...(cfg.stamp && !S.adm.edit ? { createdAt: new Date().toISOString() } : {}) };
    demoPersist(); startDemoData(); await loadAdmin();
    return toast('Enregistré (mode démo).');
  }
  try {
    await setDoc(doc(db, cfg.coll, id), data, { merge: true });
    toast('Enregistré.');
    // Invalide le cache de l’onglet : loadAdmin() ignorait le rechargement
    // quand loadedTab était déjà « events », laissant le nouvel événement invisible.
    S.adm = { ...S.adm, loadedTab: null };
    await loadAdmin();
  } catch (e) {
    console.error('Échec saveAdmin', { tab: S.adm.tab, uid: S.user?.uid, role: myRole(), code: e.code, message: e.message, error: e });
    toast(e.code === 'permission-denied'
      ? `Firestore a refusé l’écriture. Rôle détecté : ${ROLES[myRole()]?.label || myRole()} ; requis : ${ROLES[cfg.min]?.label || cfg.min}.`
      : 'Échec de l’enregistrement : ' + (e.code || e.message));
  }
}

const participantRows = (ev) => {
  const names = S.rsvpNames[ev.id];
  const rows = [['Nom', 'Statut', 'Inscrit le']];
  if (!names || !names.size) return rows;
  const c = evCounts(ev);
  const list = [...names.values()].filter((r) => r && r.name);
  const dt = (r) => (r.createdAt?.toDate ? r.createdAt.toDate().toLocaleString('fr-FR') : (r.at?.toDate ? r.at.toDate().toLocaleString('fr-FR') : ''));
  const yes = list.filter((r) => r.answer !== 'wait' && r.answer !== 'no');
  const wait = list.filter((r) => r.answer === 'wait');
  const no = list.filter((r) => r.answer === 'no');
  yes.forEach((r, i) => rows.push([r.name, c.capN && i >= c.capN ? `Liste d’attente (${i - c.capN + 1})` : 'Confirmé', dt(r)]));
  wait.forEach((r, i) => rows.push([r.name, `Liste d’attente (${Math.max(0, c.yes - c.capN) + i + 1})`, dt(r)]));
  no.forEach((r) => rows.push([r.name, 'Ne participe pas', dt(r)]));
  return rows;
};
const safeFile = (s) => slug(s).slice(0, 60) || 'export';

async function exportCsv(eventId) {
  const ev = S.events.find((e) => e.id === eventId); if (!ev) return;
  // Les noms sont protégés : on les charge avant l'export si l'animateur y a droit.
  if (!DEMO && canSeeRsvps() && !S.rsvpNames[eventId]) await loadRsvpNames([eventId]);
  const rows = participantRows(ev);
  if (rows.length < 2) return toast('Aucun nom à exporter pour cet événement (aucune inscription nominative accessible).');
  const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const blob = new Blob(['\ufeff' + rows.map((r) => r.map(q).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `participants-${safeFile(ev.title)}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('Export CSV généré. Données à usage interne uniquement.');
}
async function exportXls(eventId) {
  const ev = S.events.find((e) => e.id === eventId); if (!ev) return;
  if (!DEMO && canSeeRsvps() && !S.rsvpNames[eventId]) await loadRsvpNames([eventId]);
  const rows = participantRows(ev);
  if (rows.length < 2) return toast('Aucun nom à exporter pour cet événement.');
  const th = rows[0].map((h) => `<th style="background:#0f2a5c;color:#fff;padding:6px">${esc(h)}</th>`).join('');
  const tr = rows.slice(1).map((r) => `<tr>${r.map((c) => `<td style="padding:5px">${esc(c)}</td>`).join('')}</tr>`).join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><h2>${esc(ev.title)}</h2><p>${esc(fmtDay(toDate(ev.date)))} · ${esc(ev.place || '')}</p>
    <table border="1" cellspacing="0"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table>
    <p style="font-size:11px;color:#666">Export DEJJ Community — données personnelles, diffusion interdite.</p></body></html>`;
  const blob = new Blob(['\ufeff' + html], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `participants-${safeFile(ev.title)}.xls`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('Export Excel généré.');
}

/* ---------- Inscription aux événements ---------- */
async function setRsvp(eventId, answer) {
  if (!S.user || (!db && !DEMO) || S.rsvpBusy) return;
  const ev = S.events.find((e) => e.id === eventId);
  if (!ev) return;
  const st = evStats(ev);
  S.rsvpBusy = true;
  if (DEMO) {
    const uid = S.user.uid;
    const prev = st.mine?.answer || null;
    D.rsvps[eventId] = D.rsvps[eventId] || {};
    D.names[eventId] = D.names[eventId] || {};
    D.rsvpCounts[eventId] = D.rsvpCounts[eventId] || { yes: 0, no: 0, wait: 0 };
    const c = D.rsvpCounts[eventId];
    const dec = (k) => { if (k && c[k]) c[k] = Math.max(0, c[k] - 1); };
    if (answer === 'no' && Number(ev.capacity) > 0) {
      if (D.myRsvps?.[uid]) delete D.myRsvps[uid][eventId];
      delete D.rsvps[eventId][uid];
      delete D.names[eventId][uid];
      dec(prev);
      D.users[uid].lastRsvp = Date.now();
      demoPersist(); startDemoData(); S.rsvpBusy = false;
      return toast('Désistement enregistré. La liste d’attente doit maintenant être traitée par l’équipe.');
    }
    const next = answer === 'no' ? 'no' : (Number(ev.capacity) > 0
      ? (prev === 'yes' ? 'yes' : ((Number(c.yes) || 0) < Number(ev.capacity) ? 'yes' : 'wait'))
      : 'yes');
    if (prev === next) { S.rsvpBusy = false; return toast('C’est déjà enregistré.'); }
    D.rsvps[eventId][uid] = { eventId, uid, answer: next };
    D.names[eventId][uid] = { name: S.profile?.name || '', delegation: S.profile?.delegation || '', answer: next };
    D.myRsvps = D.myRsvps || {};
    D.myRsvps[uid] = D.myRsvps[uid] || {};
    D.myRsvps[uid][eventId] = { eventId, answer: next };
    dec(prev); c[next] = (c[next] || 0) + 1;
    demoPersist(); startDemoData(); S.rsvpBusy = false;
    return toast(next === 'yes' ? 'Inscription confirmée.' : 'Tu es sur la liste d’attente.');
  }
  try {
    const uid = S.user.uid;
    const ref = doc(db, 'events', eventId, 'rsvps', uid);
    const nameRef = doc(db, 'events', eventId, 'names', uid);
    const statRef = doc(db, 'events', eventId, 'stats', 'public');
    const mineRef = doc(db, 'users', uid, 'rsvps', eventId);
    let result = 'unchanged';
    await runTransaction(db, async (tx) => {
      const eventRef = doc(db, 'events', eventId);
      const [eventSnap, currentSnap, statsSnap] = await Promise.all([
        tx.get(eventRef), tx.get(ref), tx.get(statRef)
      ]);
      if (!eventSnap.exists()) throw new Error('event-not-found');
      const liveEvent = eventSnap.data();
      if (liveEvent.published === false || liveEvent.registrationOpen === false) throw new Error('registration-closed');
      const prev = currentSnap.exists() ? currentSnap.data().answer : null;
      const counts = statsSnap.exists() ? statsSnap.data() : {};
      const capacity = Number(liveEvent.capacity) || 0;

      if (answer === 'no' && capacity > 0) {
        if (!currentSnap.exists()) { result = 'unchanged'; return; }
        tx.delete(ref);
        tx.delete(nameRef);
        tx.delete(mineRef);
        if (statsSnap.exists()) {
          tx.set(statRef, {
            yes: increment(prev === 'yes' ? -1 : 0),
            wait: increment(prev === 'wait' ? -1 : 0),
            no: increment(0)
          }, { merge: true });
        }
        result = prev === 'yes' ? 'cancelled-yes' : 'cancelled-wait';
        return;
      }

      const next = answer === 'no' ? 'no' : (capacity > 0
        ? (prev === 'yes' ? 'yes' : ((Number(counts.yes) || 0) < capacity ? 'yes' : 'wait'))
        : 'yes');
      if (prev === next) { result = 'unchanged'; return; }

      const profile = S.profile || {};
      tx.set(ref, { eventId, uid, answer: next, createdAt: serverTimestamp() });
      tx.set(nameRef, { name: profile.name || '', delegation: profile.delegation || '', answer: next, createdAt: serverTimestamp() });
      tx.set(mineRef, { eventId, answer: next, createdAt: serverTimestamp() });
      const deltas = {
        yes: (next === 'yes' ? 1 : 0) - (prev === 'yes' ? 1 : 0),
        no: (next === 'no' ? 1 : 0) - (prev === 'no' ? 1 : 0),
        wait: (next === 'wait' ? 1 : 0) - (prev === 'wait' ? 1 : 0)
      };
      tx.set(statRef, statsSnap.exists() ? {
        yes: increment(deltas.yes), no: increment(deltas.no), wait: increment(deltas.wait)
      } : {
        yes: next === 'yes' ? 1 : 0, no: next === 'no' ? 1 : 0, wait: next === 'wait' ? 1 : 0
      }, { merge: true });
      result = next;
    });
    if (result === 'cancelled-yes' || result === 'cancelled-wait') {
      toast('Désistement enregistré. La liste d’attente doit être traitée par l’équipe.');
    } else if (result === 'unchanged') {
      toast('C’est déjà enregistré.');
    } else {
      toast(result === 'yes' ? 'Inscription confirmée.' : result === 'wait' ? 'Tu es sur la liste d’attente.' : 'Ta réponse a été enregistrée.');
    }
  } catch (e) {
    console.error(e);
    const msg = e.message === 'registration-closed' ? 'Les inscriptions ne sont pas ouvertes pour cet événement.'
      : e.message === 'event-not-found' ? 'Cet événement n’existe plus.'
      : 'Action impossible : ' + (e.code || e.message || 'erreur inconnue');
    toast(msg);
  } finally {
    S.rsvpBusy = false;
  }
}

/* ---------- Photos : compression légère puis téléversement (facultatif) ---------- */
async function uploadPhoto(file, fieldName) {
  if (!file) return;
  if (!file.type || !file.type.startsWith('image/')) return toast('Choisis un fichier image (JPG, PNG ou WEBP).');
  const input = $(`input[name="${fieldName}"]`);
  if (!input) return toast('Champ image introuvable.');
  const row = input.closest('.photo-row');
  const status = row?.querySelector('small.muted');
  if (status) status.textContent = 'Préparation de l’image…';
  toast('Préparation de la photo…');  try {
    const sourceUrl = URL.createObjectURL(file);
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Image illisible.'));
      image.src = sourceUrl;
    });
    const maxDim = 1000;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(sourceUrl);
    let blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.72));
    if (!blob) throw new Error('Conversion de la photo impossible.');
    let quality = 0.72;
    while (blob.size > 420 * 1024 && quality > 0.38) {
      quality -= 0.08;
      blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (!blob) throw new Error('Compression de la photo impossible.');
    }
    if (blob.size > 420 * 1024) throw new Error('Photo trop lourde après compression. Choisis une image plus petite ou utilise une URL GitHub.');
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Lecture du fichier impossible.'));
      reader.readAsDataURL(blob);
    });
    input.value = dataUrl;
    const prev = row?.querySelector('.photo-prev');
    if (prev) {
      if (prev.tagName === 'IMG') prev.src = dataUrl;
      else prev.outerHTML = `<img src="${esc(dataUrl)}" alt="Aperçu de la photo sélectionnée" class="photo-prev">`;
    }
    if (status) status.textContent = `Photo prête (${Math.round(blob.size / 1024)} Ko). Elle sera enregistrée quand tu cliqueras sur « Enregistrer » ou « Ajouter ».`;
    toast('Photo prête. Enregistre maintenant la carte ou l’événement.');
  } catch (e) {
    console.error(e);
    if (status) status.textContent = 'Échec de préparation : ' + (e.message || 'fichier invalide');
    toast('Photo non chargée : ' + (e.message || 'erreur inconnue'));
  }
}

/* Filtres de la bibliothèque pédagogique */
document.addEventListener('submit', (e) => {
  if (e.target.id === 'activity-prep-form') { e.preventDefault(); return; }
  if (e.target.id !== 'fiche-search') return;
  e.preventDefault(); animatorState.query = $('#fiche-q')?.value || ''; render();
});
document.addEventListener('input', (e) => {
  if (!e.target.matches('[data-prep-field]')) return;
  const form = $('#activity-prep-form');
  if (!form) return;
  const data = Object.fromEntries([...form.querySelectorAll('[data-prep-field]')].map(el => [el.name, el.value]));
  try { localStorage.setItem('dejj-activity-prep', JSON.stringify(data)); } catch {}
  const status = $('#prep-saved'); if (status) { status.textContent = 'Enregistrée automatiquement ✓'; status.classList.add('is-saved'); }
});
document.addEventListener('change', (e) => {
  const albumControl = e.target.closest('[data-album-control]');
  if (albumControl) {
    const key = albumControl.dataset.albumControl;
    if (key === 'cat') S.album.cat = albumControl.value;
    if (key === 'sort') S.album.sort = albumControl.value;
    if (key === 'owned') S.album.owned = albumControl.value;
    render();
  }
  if (e.target.id === 'fiche-theme') { animatorState.theme = e.target.value; render(); }
  if (e.target.id === 'fiche-age') { animatorState.age = e.target.value; render(); }
});

/* ============================== Actions (clics, saisies) ============================== */
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-act]');
  if (!t) { if (e.target.id === 'modal') closeModal(); return; }
  const a = t.dataset.act, id = t.dataset.id;
  switch (a) {
    case 'download-activity-template':
      await downloadActivityTemplate(t);
      break;
    case 'jump-saga': {
      document.getElementById(t.dataset.target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      break;
    }
    case 'open-jewish-page': {
      const card = document.getElementById(t.dataset.target);
      const details = card?.querySelector('details');
      if (details) details.open = true;
      card?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      break;
    }
    case 'save-activity': {
      const form = $('#activity-prep-form');
      if (!form) break;
      const saved = await saveActivityDraft(form);
      const data = saved.data;
      const status = $('#prep-saved');
      const button = t;
      button.disabled = true;
      if (status) { status.textContent = saved.cloud ? 'Brouillon enregistré dans ton compte · création du PDF…' : 'Brouillon enregistré sur cet appareil · création du PDF…'; status.classList.remove('is-saved'); }
      try {
        if (!window.PDFLib) await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';
          script.onload = resolve;
          script.onerror = () => reject(new Error('La bibliothèque PDF ne se charge pas.'));
          document.head.appendChild(script);
        });
        const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
        const templateResponse = await fetch(assetUrl('fiche-activite-dejj.pdf'));
        if (!templateResponse.ok) throw new Error('Le PDF vierge DEJJ est introuvable.');
        const pdf = await PDFDocument.load(new Uint8Array(await templateResponse.arrayBuffer()));
        const page = pdf.getPages()[0];
        if (!page) throw new Error('La fiche officielle ne contient aucune page.');
        const { width: pageWidth, height: pageHeight } = page.getSize();
        const font = await pdf.embedFont(StandardFonts.Helvetica);
        const fieldSizes = { title: 12, age: 12, duration: 12, objectives: 11.5, theme: 11.5, place: 11.5, materials: 11, steps: 11, roles: 11.5, safety: 11, assessment: 11 };
        const fieldLineLimits = { title: 1, age: 1, duration: 1, objectives: 4, theme: 4, place: 4, materials: 10, steps: 9, roles: 3, safety: 4, assessment: 4 };
        // Efface les lignes de guidage dans les seules zones de réponse du PDF officiel.
        // Les titres, pictogrammes, numéros et contours bleus restent visibles.
        const cleanZones = [
          [5.6, 18.8, 37.5, 0.8], [46.8, 18.8, 19.1, 0.8], [70.1, 18.8, 17.9, 0.8],
          [7.5, 47.7, 37.2, 20.3], [51.2, 47.7, 42.9, 20.3],
          [11.4, 73.8, 82.5, 3.5], [11.4, 83.6, 36.1, 6], [54.2, 83.6, 40.2, 6]
        ];
        for (const [left, top, width, height] of cleanZones) {
          page.drawRectangle({
            x: pageWidth * left / 100,
            y: pageHeight * (100 - top - height) / 100,
            width: pageWidth * width / 100,
            height: pageHeight * height / 100,
            color: rgb(1, 1, 1)
          });
        }
        let clippedFields = false;
        for (const [key, box] of Object.entries(ACTIVITY_SHEET_LAYOUT)) {
          const raw = String(data[key] || '').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...');
          const x = pageWidth * parseFloat(box.left) / 100;
          const top = pageHeight * parseFloat(box.top) / 100;
          const boxWidth = pageWidth * parseFloat(box.width) / 100;
          const maxHeight = pageHeight * parseFloat(box.height) / 100;
          const inset = 4;
          const maxWidth = Math.max(8, boxWidth - inset * 2);
          const fontSize = fieldSizes[key] || 8;
          const lineHeight = fontSize * 1.25;
          // Le PDF officiel contient déjà ses cadres bleus. Ne pas redessiner de boîtes
          // par-dessus : cela crée des rectangles décalés et masque les rubriques voisines.
          if (!raw.trim()) continue;
          const geometricLines = Math.max(1, Math.floor(maxHeight / lineHeight));
          const maxLines = Math.min(geometricLines, fieldLineLimits[key] || 1);
          const wrapped = [];
          for (const paragraph of raw.split(/\r?\n/)) {
            let line = '';
            for (const word of paragraph.split(/\s+/)) {
              const next = line ? line + ' ' + word : word;
              if (font.widthOfTextAtSize(next, fontSize) <= maxWidth) {
                line = next;
                continue;
              }
              if (line) { wrapped.push(line); line = ''; }
              // Coupe aussi les mots/chaînes sans espaces, sinon un texte collé
              // peut dépasser du cadre et empiéter sur la rubrique voisine.
              let chunk = '';
              for (const char of word) {
                const candidate = chunk + char;
                if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth || !chunk) chunk = candidate;
                else { wrapped.push(chunk); chunk = char; }
              }
              line = chunk;
            }
            if (line) wrapped.push(line);
          }
          if (wrapped.length > maxLines) clippedFields = true;
          wrapped.slice(0, maxLines).forEach((line, index) => {
            page.drawText(line, { x: x + inset, y: pageHeight - top - fontSize - index * lineHeight - inset, size: fontSize, font, color: rgb(0.06, 0.17, 0.35), maxWidth });
          });
        }
        const bytes = await pdf.save();
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const link = document.createElement('a');
        const slug = String(data.title || 'fiche-activite').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'fiche-activite';
        const objectUrl = URL.createObjectURL(blob);
        link.href = objectUrl;
        link.download = slug + '-dejj.pdf';
        link.hidden = true;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
        if (status) {
          status.textContent = clippedFields
            ? 'PDF téléchargé. Certaines rubriques dépassent les lignes imprimées : le brouillon complet reste enregistré sur cet appareil.'
            : (saved.cloud ? 'PDF rempli téléchargé · brouillon enregistré dans ton compte ✓' : 'PDF rempli téléchargé · brouillon conservé sur cet appareil ✓');
          status.classList.add('is-saved');
        }
        toast(clippedFields ? 'PDF téléchargé. Des textes dépassent les lignes prévues ; le brouillon complet est conservé.' : 'Le PDF rempli avec la fiche DEJJ a été téléchargé.');
      } catch (error) {
        if (status) { status.textContent = 'Brouillon enregistré ici, mais le PDF n’a pas pu être créé'; status.classList.remove('is-saved'); }
        toast(error?.message || 'Échec de la création du PDF. Réessaie avec une connexion internet.');
      } finally {
        button.disabled = false;
      }
      break;
    }
    case 'print-activity': {
      const form = $('#activity-prep-form');
      if (!form) break;
      let data = activityPrepValues(form);
      let chosen = null; try { chosen = JSON.parse(localStorage.getItem('dejj-selected-content') || 'null'); } catch {}
      if (chosen && confirm('Préremplir le titre, le thème et le niveau avec la page de contenu choisie ?')) {
        for (const [key,value] of Object.entries({title:chosen.title,theme:chosen.theme,age:chosen.level})) {
          const field = form.elements.namedItem(key); if (field) field.value = value || '';
        }
        data = activityPrepValues(form);
      }
      await saveActivityDraft(form);
      data = activityPrepValues(form);
      const safe = value => String(value || '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
      const content = Object.keys(ACTIVITY_SHEET_LAYOUT).map(key => {
        const p = ACTIVITY_SHEET_LAYOUT[key];
        const value = safe(data[key]).replace(/\r?\n/g, '<br>');
        return '<div class="sheet-field field-' + key + '" style="left:' + p.left + ';top:' + p.top + ';width:' + p.width + ';height:' + p.height + ';">' + value + '</div>';
      }).join('');
      document.querySelector('#dejj-print-styles')?.remove();
      document.querySelector('#dejj-activity-print')?.remove();
      const printStyles = document.createElement('style');
      printStyles.id = 'dejj-print-styles';
      printStyles.textContent = '@media print{@page{size:A4 portrait;margin:0}html,body{margin:0!important;width:210mm!important;height:297mm!important;background:#fff!important}body>*:not(#dejj-activity-print){display:none!important}#dejj-activity-print{display:block!important;position:fixed!important;inset:0!important;width:210mm!important;height:297mm!important;z-index:2147483647!important;background:#fff!important}.dejj-print-sheet{position:relative;width:210mm;height:297mm;overflow:hidden}.dejj-print-sheet img{position:absolute;inset:0;width:100%;height:100%;object-fit:fill}.dejj-print-sheet .sheet-field{position:absolute;overflow:hidden;overflow-wrap:anywhere;white-space:normal;color:#102b58;font:600 8pt/1.2 Arial,sans-serif;padding:0 .5mm}.dejj-print-sheet .field-title,.dejj-print-sheet .field-age,.dejj-print-sheet .field-duration{font-size:9pt;white-space:nowrap}.dejj-print-sheet .field-objectives,.dejj-print-sheet .field-theme,.dejj-print-sheet .field-place{font-weight:500;line-height:1.25}.dejj-print-sheet .field-materials{font-size:7.4pt;line-height:6.6mm}.dejj-print-sheet .field-steps{font-size:7.4pt;line-height:12.1mm}.dejj-print-sheet .field-roles{font-size:7.7pt;line-height:7.1mm}.dejj-print-sheet .field-safety,.dejj-print-sheet .field-assessment{font-size:7.2pt;line-height:7.1mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}';
      const printRoot = document.createElement('div');
      printRoot.id = 'dejj-activity-print';
      printRoot.style.display = 'none';
      printRoot.innerHTML = '<main class="dejj-print-sheet"><img src="' + esc(assetUrl('fiche-activite-dejj.jpg')) + '" alt="Modèle officiel de fiche d’activité DEJJ">' + content + '</main>';
      document.head.appendChild(printStyles);
      document.body.appendChild(printRoot);
      const image = printRoot.querySelector('img');
      const cleanup = () => { printRoot.remove(); printStyles.remove(); };
      window.addEventListener('afterprint', cleanup, { once: true });
      const startPrint = () => window.setTimeout(() => window.print(), 250);
      if (image.complete) startPrint(); else image.addEventListener('load', startPrint, { once: true });
      const saved = $('#prep-saved'); if (saved) { saved.textContent = 'Fiche enregistrée · ouverture de l’impression'; saved.classList.add('is-saved'); }
      break;
    }
    case 'clear-activity': {
      if (!confirm('Effacer toutes les informations de la fiche de préparation ?')) break;
      try { localStorage.removeItem('dejj-activity-prep'); } catch {}
      render();
      toast('Fiche effacée.');
      break;
    }
    case 'event': openModal({ type: 'event', id }); break;
    case 'card': openModal({ type: 'card', id }); break;
    case 'cardpreview': openModal({ type: 'card', id }); break;
    case 'close': closeModal(); break;
    case 'notifs': openModal({ type: 'notifs' }); break;
    case 'askperm': askPermission(); break;
    case 'rsvp': await setRsvp(id, t.dataset.ans); break;
    case 'rsvpview': if (!DEMO && canSeeRsvps()) await loadRsvpNames([id]); openModal({ type: 'event', id }); break;
    case 'toggle-pack-spin': {
      const pack = document.getElementById(t.dataset.pack || 'booster-preview');
      if (!pack) break;
      const paused = pack.dataset.spinPaused !== '1';
      pack.dataset.spinPaused = paused ? '1' : '0';
      t.setAttribute('aria-pressed', String(paused));
      t.textContent = paused ? 'Reprendre la rotation' : 'Pause rotation';
      break;
    }
    case 'openpack': openBooster(); break;
    case 'closestage': closeStage(); break;
    case 'albumfilter': S.album.filter = t.dataset.v; render(); break;
    case 'albumsort': S.album.sort = t.dataset.v; render(); break;
    case 'albumowned': S.album.owned = t.dataset.v; render(); break;
    case 'albumcat': S.album.cat = t.dataset.v; render(); break;
    case 'quizpick': {
      const quiz = S.quiz.length ? S.quiz : SEED_QUIZ; const i = Number(t.dataset.i);
      const cur = quiz[S.quizState.order[S.quizState.i]];
      S.quizState.picked = i; if (i === cur.answer) S.quizState.score++; render(); break;
    }
    case 'quiznext': {
      const quiz = S.quiz.length ? S.quiz : SEED_QUIZ;
      if (S.quizState.i + 1 >= quiz.length) S.quizState.done = true; else { S.quizState.i++; S.quizState.picked = null; } render(); break;
    }
    case 'quizreset': S.quizState = { i: 0, score: 0, picked: null, done: false, order: null }; render(); break;
    case 'del': S.del = t.dataset.v; localStorage.setItem('dejj-del', S.del); render(); break;
    case 'shabbat-reload': {
      const del = S.del; const box = $('#js-shabbat');
      if (box) box.innerHTML = '<p>Chargement…</p>';
      const d = await fetchShabbat(del, { force: true });
      const el = $('#js-shabbat'); if (el) el.innerHTML = shabbatBlock(d, { city: del });
      break;
    }
    case 'authmode': S.authMode = S.authMode === 'login' ? 'register' : 'login'; render(); break;
    case 'logout': if (auth) await signOut(auth); go('#/'); break;
    case 'delete-account': await deleteOwnAccount(); break;
    case 'resetpw': {
      const mail = $('#a-mail')?.value;
      if (!mail) return showAuthErr('Saisis ton e-mail puis clique sur « Mot de passe oublié ».');
      try { await sendPasswordResetEmail(auth, mail); toast('E-mail de réinitialisation envoyé.'); } catch (er) { showAuthErr(authMsg(er)); }
      break;
    }
    // Administration
    case 'admtab': {
      const next = t.dataset.v;
      const cfg = TABS[next];
      if (!cfg) return toast('Onglet administrateur inconnu.');
      if (!can(cfg.min)) return toast('Ton rôle ne permet pas d’accéder à cette rubrique.');
      S.adm = { ...S.adm, tab: next, docs: [], edit: null, q: '', loadedTab: null, loadingTab: null };
      render();
      await loadAdmin(next);
      break;
    }
    case 'cardadminfilter': S.adm.cardFilter = t.dataset.v || 'all'; render(); break;
    case 'admedit': S.adm.edit = { id, data: (S.adm.docs || []).find((d) => d.id === id) }; render(); window.scrollTo(0, 0); break;
    case 'admcancel': S.adm.edit = null; render(); break;
    case 'admdel': {
      if (!confirm('Supprimer définitivement cet élément ?')) break;
      if (DEMO) {
        const coll = TABS[S.adm.tab].coll;
        if (coll === 'users') delete D.users[id]; else if (D[coll]) delete D[coll][id];
        demoPersist(); startDemoData(); loadAdmin(); return toast('Supprimé (démo).');
      }
      try {
        await deleteDoc(doc(db, TABS[S.adm.tab].coll, id));
        if (TABS[S.adm.tab].coll === 'events') await deleteDoc(doc(db, 'events', id)).catch(() => {});
        toast('Supprimé.'); loadAdmin();
      } catch (er) { toast('Suppression impossible : ' + (er.code || er.message)); }
      break;
    }
    case 'setrole': {
      if (!isAdmin()) return toast('Seul un administrateur peut changer les rôles.');
      try { await updateDoc(doc(db, 'users', t.dataset.id), { role: t.value }); toast('Rôle modifié.'); loadAdmin(); }
      catch (er) { toast('Impossible : ' + (er.code || er.message)); }
      break;
    }
    case 'demoreset': demoReset(); break;
    case 'demosignin': demoSignIn(t.dataset.v); break;
    case 'csv': await exportCsv(id); break;
    case 'xls': await exportXls(id); break;
    case 'planprev': S.adm.planMonth = new Date(S.adm.planMonth.getFullYear(), S.adm.planMonth.getMonth() - 1, 1); render(); break;
    case 'plannext': S.adm.planMonth = new Date(S.adm.planMonth.getFullYear(), S.adm.planMonth.getMonth() + 1, 1); render(); break;
    case 'planpick': {
      const date = t.dataset.v;
      const cfg = TABS[S.adm.tab];
      const existing = (S.adm.docs || []).find((d) => d.id === date);
      S.adm.edit = existing ? { id: date, data: existing } : { id: null, data: { __planDate: date } };
      render();
      const el = $('#f-docid'); if (el && !existing) { el.value = date; }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      break;
    }
    case 'seedextra': {
      const coll = t.dataset.coll;
      if (coll === 'cards') break;
      const items = coll === 'words' ? SEED_WORDS : coll === 'anecdotes' ? SEED_ANECDOTES : SEED_QUIZ;
      if (!confirm('Importer le contenu de départ de cet onglet ? Les éléments ayant le même identifiant seront remplacés.')) break;
      try {
        const b = DEMO ? null : writeBatch(db);
        items.forEach((it, i) => {
          const id = coll === 'words' ? `2026-01-${pad((i % 28) + 1)}-${i}` : (it.id || `${coll}-${i + 1}`);
          const data = { ...it };
          if (DEMO) { D[coll] = D[coll] || {}; D[coll][id] = data; }
          else b.set(doc(db, coll, coll === 'words' ? doc(collection(db, coll)).id : id), data, { merge: true });
        });
        if (DEMO) { demoPersist(); startDemoData(); } else await b.commit();
        toast('Contenu de départ importé.');
        loadAdmin();
      } catch (er) { toast('Import impossible : ' + (er.code || er.message)); }
      break;
    }
    case 'seedcards': {
      if (!confirm('Importer le contenu de départ (cartes historiques La Saga, animateurs, exemples) ? Les cartes ayant le même identifiant seront remplacées.')) break;
      try {
        for (let i = 0; i < SEED_CARDS.length; i += 400) {
          const b = writeBatch(db);
          SEED_CARDS.slice(i, i + 400).forEach((c) => { const { id: cid, ...rest } = c; b.set(doc(db, 'cards', cid), rest, { merge: true }); });
          await b.commit();
        }
        toast('Contenu de départ importé.');
        loadAdmin();
      } catch (er) { toast('Import impossible : ' + (er.code || er.message)); }
      break;
    }
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (!$('#stage').hidden && !S.lock) closeStage(); closeModal(); }
});

// Recherche dans l'album / les listes admin sans re-render complet (on garde le curseur)
document.addEventListener('input', (e) => {
  if (e.target.id === 'album-q') {
    S.album.q = e.target.value;
    const v = e.target.value;
    render();
    const el = $('#album-q'); if (el) { el.focus(); el.setSelectionRange(v.length, v.length); }
  }
  if (e.target.id === 'adm-q') {
    S.adm.q = e.target.value;
    const v = e.target.value;
    render();
    const el = $('#adm-q'); if (el) { el.focus(); el.setSelectionRange(v.length, v.length); }
  }
});

// Changement de rôle : on écoute « change » sur les selects marqués
document.addEventListener('change', (e) => {
  const sel = e.target.closest('select[data-act="setrole"]');
  if (sel) {
    if (!isAdmin()) { toast('Seul un administrateur peut changer les rôles.'); return; }
    if (DEMO) { D.users[sel.dataset.id].role = sel.value; demoPersist(); startDemoData(); loadAdmin(); return toast('Rôle modifié (démo).'); }
    updateDoc(doc(db, 'users', sel.dataset.id), { role: sel.value })
      .then(() => { toast('Rôle modifié.'); loadAdmin(); })
      .catch((er) => toast('Impossible : ' + (er.code || er.message)));
  }
  const file = e.target.closest('input[type="file"][data-photo-input]');
  if (file && file.files?.[0]) uploadPhoto(file.files[0], file.dataset.photoInput);
  const zoom = e.target.closest('input[name="imageZoom"]');
  if (zoom) {
    const prev = $('.photo-prev');
    if (prev) prev.style.transform = `scale(${Number(zoom.value) || 1})`;
  }
});

function showAuthErr(m) { const el = $('#auth-err'); if (el) { el.textContent = m; el.hidden = false; } else toast(m); }
function authMsg(e) {
  const m = {
    'auth/invalid-credential': 'E-mail ou mot de passe incorrect.', 'auth/user-not-found': 'Aucun compte avec cet e-mail.',
    'auth/wrong-password': 'Mot de passe incorrect.', 'auth/email-already-in-use': 'Cet e-mail est déjà utilisé.',
    'auth/weak-password': 'Mot de passe trop court (6 caractères minimum).', 'auth/invalid-email': 'E-mail invalide.',
    'auth/too-many-requests': 'Trop d’essais, réessaie plus tard.', 'auth/network-request-failed': 'Problème de connexion.',
    'auth/unauthorized-domain': 'Domaine non autorisé : ajoute-le dans Firebase Authentication Paramètres Domaines autorisés (ederyevi-dot.github.io).'
  };
  return m[e.code] || ('Erreur : ' + (e.code || e.message));
}

document.addEventListener('submit', async (e) => {
  const f = e.target.closest('form[data-form]'); if (!f) return;
  e.preventDefault();
  const kind = f.dataset.form; const fd = new FormData(f);
  if (kind === 'bulkimport') {
    if (!isAdmin()) return toast('Import réservé à l’administrateur.');
    const file = fd.get('importFile');
    if (!file || !file.name) return toast('Choisis un fichier JSON.');
    try {
      const parsed = JSON.parse(await file.text());
      const allowed = ['cards', 'events', 'news', 'anecdotes', 'quiz', 'parashot'];
      const groups = Array.isArray(parsed) ? null : parsed;
      if (!groups || typeof groups !== 'object') return toast('Le fichier doit contenir un objet JSON organisé par rubrique.');
      const tasks = [];
      for (const coll of allowed) {
        const rows = groups[coll];
        if (rows === undefined) continue;
        if (!Array.isArray(rows)) throw new Error(`La rubrique ${coll} doit être une liste.`);
        rows.forEach((row) => {
          if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error(`Un élément de ${coll} n’est pas un objet valide.`);
          const item = { ...row };
          let id = String(item.id || '').trim();
          delete item.id;
          if (!id) id = coll === 'cards' ? slug(item.name || '') : coll === 'parashot' ? norm(item.name || '') : '';
          if (coll === 'cards' && !item.anecdote) throw new Error('Chaque carte doit contenir le champ anecdote.');
          if (coll === 'news') {
            const days = Number(item.durationDays || 7);
            if (!Number.isFinite(days) || days < 1 || days > 365) throw new Error('La durée des actualités doit être comprise entre 1 et 365 jours.');
            item.durationDays = days;
            item.expiresAt = new Date(Date.now() + days * 86400000);
            if (item.published === undefined) item.published = true;
            if (!item.createdAt) item.createdAt = DEMO ? new Date().toISOString() : serverTimestamp();
          }
          if (coll === 'events' && !item.title) throw new Error('Chaque événement doit avoir un titre.');
          if (!id) id = DEMO ? `import-${coll}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}` : doc(collection(db, coll)).id;
          tasks.push({ coll, id, item });
        });
      }
      if (!tasks.length) return toast('Aucun contenu reconnu. Vérifie les noms de rubriques du fichier.');
      if (DEMO) {
        tasks.forEach(({coll,id,item}) => { D[coll] = D[coll] || {}; D[coll][id] = { ...(D[coll][id] || {}), ...item }; });
        demoPersist(); startDemoData();
      } else {
        for (let i = 0; i < tasks.length; i += 400) {
          const batch = writeBatch(db);
          tasks.slice(i, i + 400).forEach(({coll,id,item}) => batch.set(doc(db, coll, id), item, { merge: true }));
          await batch.commit();
        }
      }
      toast(`${tasks.length} élément(s) importé(s).`);
      f.reset();
      await loadAdmin();
    } catch (err) {
      console.error(err);
      toast('Import impossible : ' + (err.message || err.code || 'fichier invalide'));
    }
    return;
  }
  if (kind === 'auth') {
    if (!CONFIGURED) return showAuthErr('Firebase n’est pas configuré.');
    const email = String(fd.get('email')).trim(), pw = String(fd.get('password'));
    try {
      if (S.authMode === 'register') {
        const firstName = String(fd.get('firstName')).trim();
        const lastName = String(fd.get('lastName')).trim();
        const age = Number(fd.get('age'));
        if (!Number.isInteger(age) || age < 15 || age > 120) return showAuthErr('L’inscription est réservée aux personnes âgées de 15 ans ou plus.');
        if (fd.get('legalConsent') !== 'on') return showAuthErr('Tu dois accepter les règles de confidentialité et les conditions d’utilisation.');
        const name = `${firstName} ${lastName}`;
        const delegation = String(fd.get('delegation'));
        const animatorSince = String(fd.get('animatorSince'));
        const trainingPlan = String(fd.get('trainingPlan'));
        S.pendingProfile = { name, firstName, lastName, age, delegation, animatorSince, trainingPlan };
        const cred = await createUserWithEmailAndPassword(auth, email, pw);
        await updateProfile(cred.user, { displayName: name }).catch(() => {});
        toast('Bienvenue au DEJJ ! Ton compte est créé (rôle membre).');
      } else await signInWithEmailAndPassword(auth, email, pw);
      go('#/');
    } catch (er) { showAuthErr(authMsg(er)); }
  } else if (kind === 'profile') {
    const data = {
      name: String(fd.get('name')).trim(), delegation: String(fd.get('delegation')),
      photoURL: String(fd.get('photoURL') || '').trim(),
      ...(f.elements.namedItem('notifyEvents') ? { notifyEvents: fd.get('notifyEvents') === 'on' } : {}),
      ...(f.elements.namedItem('notifyCards') ? { notifyCards: fd.get('notifyCards') === 'on' } : {}),
      ...(f.elements.namedItem('notifyContent') ? { notifyContent: fd.get('notifyContent') === 'on' } : {})
    };
    if (DEMO) {
      D.users[S.user.uid] = { ...D.users[S.user.uid], ...data };
      demoPersist(); startDemoData(); S.del = data.delegation; localStorage.setItem('dejj-del', data.delegation);
      return toast('Profil enregistré (démo).');
    }
    try {
      await updateDoc(doc(db, 'users', S.user.uid), data);
      S.del = data.delegation; localStorage.setItem('dejj-del', data.delegation);
      toast('Profil enregistré.'); refresh(true);
    } catch (er) { toast('Échec : ' + (er.code || er.message)); }
  } else if (kind === 'admin') {
    const cfg = TABS[S.adm.tab];
    if (!cfg || !can(cfg.min)) return toast(`Enregistrement refusé : rôle ${ROLES[myRole()]?.label || myRole()} ; requis : ${ROLES[cfg?.min]?.label || cfg?.min || 'inconnu'}.`);
    await saveAdmin(f);
  }
  else if (kind === 'booster') {
    if (!isAdmin()) return toast('Réservé à l’administrateur.');
    const perCard = {}, packOdds = {};
    Object.keys(RAR).forEach((k) => { perCard[k] = Number(fd.get(`perCard_${k}`) || 0); packOdds[k] = Number(fd.get(`packOdds_${k}`) || 0); });
    const data = {
      mode: String(fd.get('mode')), packSize: Number(fd.get('packSize') || 5), perCard, packOdds,
      minRareLast: fd.get('minRareLast') === 'on', allowDuplicates: fd.get('allowDuplicates') === 'on'
    };
    if (DEMO) { D.config.booster = { ...(D.config.booster || {}), ...data }; demoPersist(); startDemoData(); return toast('Probabilités enregistrées (démo).'); }
    try { await setDoc(doc(db, 'config', 'booster'), data, { merge: true }); S.cfgBooster = { ...boosterCfg(), ...data }; toast('Probabilités enregistrées.'); }
    catch (er) { toast('Échec : ' + (er.code || er.message)); }
  } else if (kind === 'chabbat') {
    if (!isAdmin()) return toast('Réservé à l’administrateur.');
    const cities = [];
    for (let i = 0; i < 6; i++) {
      const n = String(fd.get(`city_${i}`) || '').trim(); const g = String(fd.get(`geo_${i}`) || '').trim();
      if (n && g) cities.push({ name: n, geonameid: Number(g) });
    }
    const data = { cities: cities.length ? cities : Object.entries(DELS).map(([name, geonameid]) => ({ name, geonameid })), candleMinutes: Number(fd.get('candleMinutes') || 0), havdalah: fd.get('havdalah') === 'on' ? 'on' : 'off' };
    if (DEMO) { D.config.chabbat = data; demoPersist(); startDemoData(); return toast('Paramètres Chabbat enregistrés (démo).'); }
    try { await setDoc(doc(db, 'config', 'chabbat'), data, { merge: true }); S.cfgChabbat = data; toast('Paramètres Chabbat enregistrés.'); }
    catch (er) { toast('Échec : ' + (er.code || er.message)); }
  } else if (kind === 'appconfig') {
    if (!isAdmin()) return toast('Réservé à l’administrateur.');
    const data = { welcome: String(fd.get('welcome') || '').trim(), vapidKey: String(fd.get('vapidKey') || '').trim(), storageEnabled: fd.get('storageEnabled') === 'on' };
    if (DEMO) { D.config.app = data; demoPersist(); startDemoData(); return toast('Réglages enregistrés (démo).'); }
    try { await setDoc(doc(db, 'config', 'app'), data, { merge: true }); S.cfgApp = data; toast('Réglages enregistrés.'); }
    catch (er) { toast('Échec : ' + (er.code || er.message)); }
  }
});

/* ============================== Données en temps réel ============================== */
const unsubs = [];
function listen(name, coll, mapFn) {
  // Les règles Firestore conditionnent la lecture publique des événements à published=true.
  // Une requête collection() sans filtre est rejetée en bloc dès qu’un événement masqué existe.
  const source = coll === 'events'
    ? query(collection(db, coll), where('published', '==', true))
    : collection(db, coll);
  unsubs.push(onSnapshot(source, (snap) => {
    S[name] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (mapFn) mapFn();
    if (name === 'events') syncEventStats();
    refresh();
  }, (er) => {
    console.error('Firestore listener failed', { collection: coll, code: er.code, message: er.message });
    if (coll === 'events') {
      S.events = [];
      const banner = $('#cfg-banner');
      if (banner) {
        banner.hidden = false;
        banner.textContent = 'Événements indisponibles : ' + (er.code || er.message);
      }
      refresh(true);
    } else if (er.code === 'permission-denied' && !DEMO) {
      const b = $('#cfg-banner');
      if (b && b.hidden) {
        b.hidden = false;
        b.innerHTML = 'Bibliothèque non publiable en lecture (règles Firestore à publier). <a href="?demo=1">Essayer le mode démo</a>';
      }
    }
  }));}
function startPublic() {
  listen('events', 'events');
  listen('news', 'news', () => S.news.sort((a, b) => (toDate(b.createdAt) || 0) - (toDate(a.createdAt) || 0)));
  listen('cards', 'cards');
  listen('anecdotes', 'anecdotes', () => S.anecdotes.sort((a, b) => (toDate(b.createdAt) || 0) - (toDate(a.createdAt) || 0)));
  listen('quiz', 'quiz');
  listen('words', 'words');
  listen('dailies', 'daily');
  unsubs.push(onSnapshot(doc(db, 'config', 'booster'), (s) => { S.cfgBooster = s.exists() ? s.data() : null; refresh(); }, () => {}));
  unsubs.push(onSnapshot(doc(db, 'config', 'chabbat'), (s) => { S.cfgChabbat = s.exists() ? s.data() : null; refresh(); }, () => {}));
  unsubs.push(onSnapshot(doc(db, 'config', 'app'), (s) => { S.cfgApp = s.exists() ? s.data() : null; refresh(); }, () => {}));
}
async function loadDaily() {
  if (!db) return;
  const today = localDay();
  try {
    const [w, c] = await Promise.all([getDoc(doc(db, 'words', today)), getDoc(doc(db, 'daily', today))]);
    S.dayWord = w.exists() ? { id: w.id, ...w.data() } : null;
    const cardId = c.exists() ? c.data().cardId : null;
    S.dayCard = cardId ? cardById(cardId) : null;
    refresh();
  } catch (e) { console.warn('daily', e.code); }
}
let userUnsubs = [];
let eventStatsUnsubs = [];
function syncEventStats() {
  eventStatsUnsubs.forEach((u) => u());
  eventStatsUnsubs = [];
  if (!db || !S.user) return;
  S.events.forEach((ev) => {
    eventStatsUnsubs.push(onSnapshot(doc(db, 'events', ev.id, 'stats', 'public'), (snap) => {
      if (snap.exists()) S.rsvpCounts[ev.id] = snap.data();
      else delete S.rsvpCounts[ev.id];
      refresh();
    }, (er) => console.warn('event stats', ev.id, er.code)));
  });
}
function startUser(uid) {
  userUnsubs.forEach((u) => u()); userUnsubs = [];
  // Mes inscriptions : copie privée dans users/{uid}/rsvps (aucun index composite requis).
  userUnsubs.push(onSnapshot(collection(db, 'users', uid, 'rsvps'), (snap) => {
    S.myRsvps = snap.docs.map((d) => ({ _eventId: d.id, ...d.data() }));
    refresh(); fireBrowserNotifs();
  }, (er) => console.warn('my rsvps', er.code)));
  // Totaux par événement : uniquement des compteurs, aucune donnée personnelle.
  syncEventStats();
  userUnsubs.push(onSnapshot(collection(db, 'users', uid, 'collection'), (snap) => {
    S.collection = new Map(snap.docs.map((d) => [d.id, d.data()])); refresh();
  }, (er) => console.warn('collection', er.code)));
  userUnsubs.push(onSnapshot(doc(db, 'users', uid), (snap) => {
    if (snap.exists()) { S.profile = { id: uid, ...snap.data() }; if (!localStorage.getItem('dejj-del') && S.profile.delegation) S.del = S.profile.delegation; refresh(); }
  }));
  // Journal du booster du jour (empêche la double ouverture, même sur un autre appareil).
  const logId = `${uid}_${utcKey()}`;
  userUnsubs.push(onSnapshot(doc(db, 'boosters', logId), (snap) => { S.boosterLog = snap.exists() ? snap.data() : null; refresh(); }, () => {}));
  // Les noms des participants sont chargés à la demande, uniquement par les animateurs et au-dessus
  // (voir loadRsvpNames), pour ne jamais exposer les données personnelles aux autres membres.
}


async function deleteOwnAccount() {
  if (!S.user) return toast('Aucun compte connecté.');
  if (!confirm('Supprimer définitivement ton compte et tes données ? Cette action est irréversible.')) return;
  if (DEMO) {
    const uid = S.user.uid;
    delete D.users[uid]; delete D.collections[uid]; delete D.myRsvps[uid];
    Object.keys(D.boosters || {}).filter((k) => k.startsWith(uid + '_')).forEach((k) => delete D.boosters[k]);
    demoPersist(); S.user = null; startDemoData(); go('#/'); return toast('Compte supprimé.');
  }
  if (!db || !auth?.currentUser || !deleteUser) return toast('Suppression indisponible : reconnecte-toi puis réessaie.');
  const uid = S.user.uid;
  try {
    for (const sub of ['collection', 'rsvps', 'pushTokens', 'activitySheets']) {
      const snap = await getDocs(collection(db, 'users', uid, sub));
      await Promise.all(snap.docs.map((item) => deleteDoc(item.ref)));
    }
    const logs = await getDocs(query(collection(db, 'boosters'), where('uid', '==', uid)));
    await Promise.all(logs.docs.map((item) => deleteDoc(item.ref)));
    await deleteDoc(doc(db, 'users', uid));
    await deleteUser(auth.currentUser);
    toast('Compte supprimé.');
    go('#/');
  } catch (er) {
    console.error('delete-account', er);
    toast(er.code === 'auth/requires-recent-login' ? 'Reconnecte-toi avant de supprimer ton compte.' : 'Suppression impossible : ' + (er.message || er.code));
  }
}

async function ensureProfile(user) {
  if (!db) return;
  const ref = doc(db, 'users', user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) { S.profile = { id: user.uid, ...snap.data() }; return; }
  const p = S.pendingProfile || {};
  const profile = {
    name: p.name || user.displayName || (user.email || '').split('@')[0], email: user.email || '',
    firstName: p.firstName || '', lastName: p.lastName || '', age: Number(p.age || 0),
    delegation: p.delegation || S.del, role: 'member', photoURL: '',
    animatorSince: p.animatorSince || '', trainingPlan: p.trainingPlan || 'none',
    notifyEvents: true, notifyCards: true, notifyContent: true,
    createdAt: serverTimestamp(), lastBoosterDay: 0
  };
  await setDoc(ref, profile);
  S.profile = { id: user.uid, ...profile };
}

function startDemoUser() {
  if (!D) demoLoad();
  const uid = D.user || null;
  if (!uid || !D.users[uid]) { S.user = null; return; }
  S.user = { uid, email: D.users[uid].email };
  S.profile = { id: uid, ...D.users[uid] };
  S.collection = new Map(Object.entries(D.collections[uid] || {}));
  const mirror = D.myRsvps?.[uid] || Object.fromEntries(Object.entries(D.rsvps).map(([evId, m]) => [evId, m[uid]]).filter(([, v]) => v));
  S.myRsvps = Object.entries(mirror).map(([evId, v]) => ({ _eventId: evId, ...v }));
  const m = {};
  Object.entries(D.rsvpCounts).forEach(([ev, c]) => { m[ev] = c; });
  S.rsvpCounts = m;
  S.rsvpNames = {};
  Object.entries(D.names).forEach(([ev, names]) => { S.rsvpNames[ev] = new Map(Object.entries(names)); });
  const day = utcKey();
  S.boosterLog = D.boosters[`${uid}_${day}`] || null;
}
function startDemoData() {
  if (!D) demoLoad();
  S.cards = Object.values(D.cards || {});
  S.events = Object.entries(D.events || {}).map(([id, v]) => ({ id, ...v }));
  S.news = Object.entries(D.news || {}).map(([id, v]) => ({ id, ...v }));
  S.anecdotes = Object.entries(D.anecdotes || {}).map(([id, v]) => ({ id, ...v }));
  S.quiz = Object.entries(D.quiz || {}).map(([id, v]) => ({ id, ...v }));
  S.words = Object.entries(D.words || {}).map(([id, v]) => ({ id, ...v }));
  S.dailies = Object.entries(D.daily || {}).map(([id, v]) => ({ id, ...v }));
  S.cfgBooster = D.config.booster || null;
  S.cfgChabbat = D.config.chabbat || null;
  S.cfgApp = D.config.app || null;
  const today = localDay();
  S.dayWord = D.words[today] ? { id: today, ...D.words[today] } : null;
  S.dayCard = D.daily[today] ? cardById(D.daily[today].cardId) : null;
  startDemoUser();
  demoBeacon();
}

if (DEMO) {
  demoLoad(); startDemoData();
}
if (CONFIGURED && !DEMO) {
  startPublic(); loadDaily();
  onAuthStateChanged(auth, async (user) => {
    S.user = user;
    if (user) {
      try { await ensureProfile(user); } catch (e) { console.error(e); toast('Profil indisponible : vérifie les règles Firestore.'); }
      startUser(user.uid);
      if (!localStorage.getItem('dejj-seen-events')) localStorage.setItem('dejj-seen-events', String(Date.now()));
    } else {
      userUnsubs.forEach((u) => u()); userUnsubs = [];
      eventStatsUnsubs.forEach((u) => u()); eventStatsUnsubs = [];
      S.profile = null; S.rsvpNames = {}; S.myRsvps = []; S.rsvpCounts = {}; S.collection = new Map(); S.boosterLog = null;
    }
    if (route().startsWith('#/admin') && can('animateur')) loadAdmin(); else refresh(true);
  });
}


/* Installation PWA : Android/Chrome et navigateurs compatibles. */
let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  const banner = document.getElementById('install-banner');
  if (!banner) return;
  banner.hidden = false;
  banner.innerHTML = '<span>Installer DEJJ Community sur cet appareil</span><button type="button" id="install-dejj-btn">Installer</button>';
  document.getElementById('install-dejj-btn')?.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    banner.hidden = true;
  });
});
window.addEventListener('appinstalled', () => {
  const banner = document.getElementById('install-banner');
  if (banner) banner.hidden = true;
});

/* ============================== Démarrage ============================== */
if (!DEMO && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
if (DEMO || window.__dejjTest) window.DEJJ = { S, D: () => D, refresh, render, pageHome, openBooster, showStage, demoLoad, startDemoData, cardHTML, drawPack, openModal };
renderNav();
render();
// Intro de lancement : elle se joue une fois à chaque ouverture de l'application.
(() => {
  const intro = document.getElementById('dejj-intro');
  if (!intro) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    intro.remove();
    return;
  }
  window.setTimeout(() => {
    intro.classList.add('is-leaving');
    window.setTimeout(() => intro.remove(), 600);
  }, 1550);
})();
// Rafraîchissement automatique des contenus quotidiens (changement de jour, nouveaux horaires)
let __lastDay = localDay();
setInterval(() => {
  if (S.lock) return;
  if (localDay() !== __lastDay) {
    __lastDay = localDay();
    S.wordState = { guess: '', hint: false, revealed: false, result: '' };
    S.quizState = { i: 0, score: 0, picked: null, done: false, order: null };
    if (db) loadDaily();
    else if (DEMO) startDemoData();
    refresh(true);
    toast('Nouveaux contenus du jour disponibles.');
  }
  if (db) fetchShabbat(S.del);
}, 15 * 60 * 1000);

// Pré-chauffe des horaires de Chabbat (mise en cache 6 h)
if (CONFIGURED && db) fetchShabbat(S.del).then(() => { const el = $('#js-shabbat'); if (el) refresh(true); }).catch(() => {});
