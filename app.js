import {
  setStorageUser,
  saveOfflineTrack,
  getOfflineTrack,
  getAllOfflineTracks,
  deleteOfflineTrack,
} from './db.js?v=18';

const ICON_PLAY = `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg>`;
const ICON_PLAY_LG = `<svg viewBox="0 0 24 24" width="32" height="32" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg>`;
const ICON_PAUSE = `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`;
const ICON_PAUSE_LG = `<svg viewBox="0 0 24 24" width="32" height="32" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`;
const ICON_DL = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;
const ICON_CHECK = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;

const AUTH_CACHE_KEY = 'boda_auth_user_v1';
const IS_DESKTOP_PC = !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');

function loadCachedAuthUser() {
  try {
    const raw = JSON.parse(localStorage.getItem(AUTH_CACHE_KEY) || 'null');
    if (raw && typeof raw.email === 'string' && raw.email.includes('@')) {
      return raw;
    }
  } catch {}
  return null;
}

function saveCachedAuthUser(user) {
  try {
    if (!user) localStorage.removeItem(AUTH_CACHE_KEY);
    else localStorage.setItem(AUTH_CACHE_KEY, JSON.stringify(user));
  } catch {}
}

function getUserScopedKey(baseKey, user) {
  if (!user || user.isOwner) return baseKey;
  return `${baseKey}:${String(user.email || '').toLowerCase()}`;
}

function loadHiddenLibraryIds(user = null) {
  try {
    const key = getUserScopedKey('boda_hidden_tracks_v1', user);
    const raw = JSON.parse(localStorage.getItem(key) || '[]');
    return new Set(Array.isArray(raw) ? raw.map(String) : []);
  } catch {
    return new Set();
  }
}

function saveHiddenLibraryIds(set, user = null) {
  try {
    const key = getUserScopedKey('boda_hidden_tracks_v1', user);
    localStorage.setItem(key, JSON.stringify(Array.from(set)));
  } catch {}
}

const initialCachedUser = loadCachedAuthUser();

const state = {
  user: initialCachedUser,
  googleClientId: '',
  activeTab: 'foryou',
  dlSubtab: 'all',
  offlineMap: new Map(),
  downloading: new Map(),
  pcLibrary: [],
  pcLibraryById: new Map(),
  hiddenLibraryIds: loadHiddenLibraryIds(initialCachedUser),
  deleteMode: false,
  selectedForDelete: new Set(),
  visibleDownloadIds: [],
  feed: null,
  searchTracks: [],
  queue: [],
  queueIndex: -1,
  currentTrack: null,
  currentAudioUrl: null,
  currentCoverUrl: '/icons/logo.jpg?v=8',
  isPlaying: false,
  shouldBePlaying: false,
  isCurrentOffline: false,
  shuffle: false,
  repeat: 'off',
  lastDownloadedArtistKey: null,
};

const el = {
  greetingText: document.getElementById('greetingText'),
  netStatus: document.getElementById('netStatus'),
  appMoreWrap: document.getElementById('appMoreWrap'),
  appMoreBtn: document.getElementById('appMoreBtn'),
  appMoreMenu: document.getElementById('appMoreMenu'),
  menuAccountRow: document.getElementById('menuAccountRow'),
  menuAccountDivider: document.getElementById('menuAccountDivider'),
  menuUserAvatar: document.getElementById('menuUserAvatar'),
  menuUserName: document.getElementById('menuUserName'),
  menuUserEmail: document.getElementById('menuUserEmail'),
  menuSignOutBtn: document.getElementById('menuSignOutBtn'),
  toggleDeleteModeBtn: document.getElementById('toggleDeleteModeBtn'),
  authGate: document.getElementById('authGate'),
  googleSignInBtnWrap: document.getElementById('googleSignInBtnWrap'),
  authStatusText: document.getElementById('authStatusText'),
  deleteSelectionBar: document.getElementById('deleteSelectionBar'),
  selectAllDeleteBtn: document.getElementById('selectAllDeleteBtn'),
  deleteSelectedCount: document.getElementById('deleteSelectedCount'),
  cancelDeleteModeBtn: document.getElementById('cancelDeleteModeBtn'),
  confirmDeleteSelectedBtn: document.getElementById('confirmDeleteSelectedBtn'),
  syncBanner: document.getElementById('syncBanner'),
  syncBannerTitle: document.getElementById('syncBannerTitle'),
  syncBannerText: document.getElementById('syncBannerText'),
  syncAllBtn: document.getElementById('syncAllBtn'),
  quickGridSection: document.getElementById('quickGridSection'),
  quickGrid: document.getElementById('quickGrid'),
  batchProgressWrap: document.getElementById('batchProgressWrap'),
  batchProgressLabel: document.getElementById('batchProgressLabel'),
  batchProgressCount: document.getElementById('batchProgressCount'),
  batchProgressFill: document.getElementById('batchProgressFill'),
  stopBatchBtn: document.getElementById('stopBatchBtn'),
  personalSection: document.getElementById('personalSection'),
  personalList: document.getElementById('personalList'),
  trendingList: document.getElementById('trendingList'),
  latestList: document.getElementById('latestList'),
  topList: document.getElementById('topList'),
  refreshFeedBtn: document.getElementById('refreshFeedBtn'),
  forYouOfflineBox: document.getElementById('forYouOfflineBox'),
  goToDownloadsBtn: document.getElementById('goToDownloadsBtn'),
  searchInput: document.getElementById('searchInput'),
  clearSearchBtn: document.getElementById('clearSearchBtn'),
  searchGoBtn: document.getElementById('searchGoBtn'),
  quickChips: document.getElementById('quickChips'),
  searchStatus: document.getElementById('searchStatus'),
  searchResults: document.getElementById('searchResults'),
  playAllOfflineBtn: document.getElementById('playAllOfflineBtn'),
  shuffleOfflineBtn: document.getElementById('shuffleOfflineBtn'),
  dlSubtabs: document.getElementById('dlSubtabs'),
  downloadsToolbar: document.getElementById('downloadsToolbar'),
  offlineFilterWrap: document.getElementById('offlineFilterWrap'),
  offlineFilterInput: document.getElementById('offlineFilterInput'),
  downloadAllBtn: document.getElementById('downloadAllBtn'),
  downloadAllBtnText: document.getElementById('downloadAllBtnText'),
  downloadsList: document.getElementById('downloadsList'),
  downloadsEmpty: document.getElementById('downloadsEmpty'),
  miniPlayer: document.getElementById('miniPlayer'),
  miniProgressFill: document.getElementById('miniProgressFill'),
  openFullPlayerBtn: document.getElementById('openFullPlayerBtn'),
  miniCover: document.getElementById('miniCover'),
  miniTitle: document.getElementById('miniTitle'),
  miniArtist: document.getElementById('miniArtist'),
  miniDlBtn: document.getElementById('miniDlBtn'),
  miniPlayBtn: document.getElementById('miniPlayBtn'),
  deskShuffleBtn: document.getElementById('deskShuffleBtn'),
  deskPrevBtn: document.getElementById('deskPrevBtn'),
  deskPlayBtn: document.getElementById('deskPlayBtn'),
  deskNextBtn: document.getElementById('deskNextBtn'),
  deskRepeatBtn: document.getElementById('deskRepeatBtn'),
  deskRestartBtn: document.getElementById('deskRestartBtn'),
  deskCurrentTime: document.getElementById('deskCurrentTime'),
  deskSeekSlider: document.getElementById('deskSeekSlider'),
  deskDurationTime: document.getElementById('deskDurationTime'),
  deskVolumeSlider: document.getElementById('deskVolumeSlider'),
  deskPipBtn: document.getElementById('deskPipBtn'),
  deskExpandBtn: document.getElementById('deskExpandBtn'),
  fullPlayer: document.getElementById('fullPlayer'),
  fullBackdrop: document.getElementById('fullBackdrop'),
  closeFullPlayerBtn: document.getElementById('closeFullPlayerBtn'),
  fullModeBadge: document.getElementById('fullModeBadge'),
  fullDlBtn: document.getElementById('fullDlBtn'),
  restartTrackBtn: document.getElementById('restartTrackBtn'),
  fullCover: document.getElementById('fullCover'),
  fullTitle: document.getElementById('fullTitle'),
  fullArtist: document.getElementById('fullArtist'),
  seekSlider: document.getElementById('seekSlider'),
  currentTimeEl: document.getElementById('currentTimeEl'),
  durationTimeEl: document.getElementById('durationTimeEl'),
  shuffleBtn: document.getElementById('shuffleBtn'),
  prevBtn: document.getElementById('prevBtn'),
  fullPlayBtn: document.getElementById('fullPlayBtn'),
  nextBtn: document.getElementById('nextBtn'),
  repeatBtn: document.getElementById('repeatBtn'),
  toast: document.getElementById('toast'),
  mobileDataModal: document.getElementById('mobileDataModal'),
  mobileDataMsg: document.getElementById('mobileDataMsg'),
  mobileDataCancelBtn: document.getElementById('mobileDataCancelBtn'),
  mobileDataOkBtn: document.getElementById('mobileDataOkBtn'),
  audio: document.getElementById('audioEl'),
};

function recordArtistTaste(artistStr) {
  if (!artistStr) return;
  try {
    const key = getUserScopedKey('boda_taste_v1', state.user);
    const profile = JSON.parse(localStorage.getItem(key) || '{}');
    const primary = String(artistStr).split(/\s+و\s+|[,&،]/)[0].trim();
    if (!primary || primary === 'Unknown Artist') return;
    profile[primary] = (profile[primary] || 0) + 1;
    localStorage.setItem(key, JSON.stringify(profile));
  } catch {}
}

function getTopFavoriteArtists() {
  try {
    const key = getUserScopedKey('boda_taste_v1', state.user);
    const profile = JSON.parse(localStorage.getItem(key) || '{}');
    return Object.entries(profile).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name]) => name);
  } catch { return []; }
}

let toastTimer = null;
function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2600);
}

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function escapeHtml(s = '') {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function cleanTrackTitle(title = '') {
  return String(title || '')
    .replace(/^\s*(?:أغنية|اغنية|أغنيه|اغنيه)\s+/u, '')
    .trim();
}

function normalizeArtistName(artist = '') {
  return String(artist || 'Unknown Artist')
    .replace(/حود[ةه]\s*بندق/g, 'Houda')
    .replace(/حود[ةه]/g, 'Houda')
    .replace(/\bHouda\s+Bondok\b/gi, 'Houda')
    .replace(/\bHoda\b/gi, 'Houda');
}

function canonicalArtistKey(name = '') {
  return String(name || '')
    .normalize('NFKD')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function cleanSingleArtistLabel(raw = '') {
  let s = normalizeArtistName(raw).trim();
  // Strip redundant English alias suffix after Arabic name (e.g. "عمرو دياب - Amr Diab" -> "عمرو دياب")
  const bilingual = s.match(/^([\u0600-\u06FF][^-\u2013|]+?)\s*[-–|]\s*[A-Za-z0-9\s.&']+$/u);
  if (bilingual) s = bilingual[1].trim();
  s = s.replace(/\s+/g, ' ').trim();
  if (!s || /^unknown artist$/i.test(s) || /^وي\s*[-–]\s*we$/i.test(s) || /^we$/i.test(s)) return '';
  if (/^houda$/i.test(s)) return 'Houda';
  return s;
}

function extractArtistsFromTrack(track) {
  const out = [];
  const seen = new Set();

  const pushName = (raw) => {
    const label = cleanSingleArtistLabel(raw);
    if (!label) return;
    const key = canonicalArtistKey(label);
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(label);
  };

  // 1. Prefer structured artists array from matb3aa.com or saved IndexedDB record
  if (Array.isArray(track?.artists) && track.artists.length > 0) {
    for (const item of track.artists) {
      const name = typeof item === 'string' ? item : item?.name || '';
      for (const piece of String(name).split(/\s+و\s+|\s*[,&،+/×]\s*|\s+(?:feat\.?|ft\.?|مع|x)\s+/iu)) {
        pushName(piece);
      }
    }
  }

  // 2. Also parse track.artist string (handles collabs & older saved records)
  if (out.length === 0 && track?.artist) {
    const normalized = normalizeArtistName(track.artist);
    for (const piece of normalized.split(/\s+و\s+|\s*[,&،+/×]\s*|\s+(?:feat\.?|ft\.?|مع|x)\s+/iu)) {
      pushName(piece);
    }
  }

  if (track?.isHouda && !seen.has('houda')) {
    out.unshift('Houda');
  }
  return out;
}

function trackMatchesArtistFilter(track, filterKey) {
  if (!filterKey || filterKey === 'all') return true;
  const target = canonicalArtistKey(filterKey);
  const artists = extractArtistsFromTrack(track);
  return artists.some((a) => canonicalArtistKey(a) === target);
}

function isOfficialCoverUrl(url = '') {
  return /mzstatic\.com|dzcdn\.net|scdn\.co/i.test(String(url || ''));
}

async function resolveOfficialArtworkIfNeeded(track, fallbackArt, signal = null) {
  if (isOfficialCoverUrl(fallbackArt)) return fallbackArt;
  if (!navigator.onLine) return fallbackArt;
  try {
    const qs = new URLSearchParams({
      id: String(track.id || ''),
      title: String(track.title || ''),
      artist: String(track.artist || ''),
    });
    const res = await fetch(`/api/resolve-cover?${qs.toString()}`, signal ? { signal } : undefined);
    if (res.ok) {
      const data = await res.json();
      if (data?.artwork && isOfficialCoverUrl(data.artwork)) {
        return data.artwork;
      }
    }
  } catch {}
  return fallbackArt;
}

const KNOWN_ARTWORK_UPGRADES = {
  '25627': 'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/c0/06/ed/c006edd0-cd32-6476-c5d1-de914a811bb7/dj.ksfyicmv.jpg/600x600bb.jpg',
};

function getPreferredRemoteArtwork(track) {
  const id = String(track.id);
  const live = state.pcLibraryById.get(id);
  if (live && live.artwork) return live.artwork;
  if (KNOWN_ARTWORK_UPGRADES[id]) return KNOWN_ARTWORK_UPGRADES[id];
  return track.artwork || track.thumbnail || '';
}

function getTrackArtworkSrc(track) {
  const id = String(track.id);
  const off = state.offlineMap.get(id);
  const preferredRemote = getPreferredRemoteArtwork(track);

  // If online and server has a newer official artwork than the cached offline blob, display the new cover immediately!
  if (navigator.onLine && preferredRemote && (!off || off.artwork !== preferredRemote)) {
    return `/api/artwork?url=${encodeURIComponent(preferredRemote)}`;
  }
  if (off && off.coverObjectUrl) return off.coverObjectUrl;
  if (track.localCover) return track.localCover;
  if (preferredRemote) return `/api/artwork?url=${encodeURIComponent(preferredRemote)}`;
  return '/icons/logo.jpg?v=8';
}

function getMediaSessionArtworkUrl(track) {
  const preferredRemote = getPreferredRemoteArtwork(track);
  if (navigator.onLine && preferredRemote) {
    return new URL(`/api/artwork?url=${encodeURIComponent(preferredRemote)}`, window.location.origin).href;
  }
  return new URL('/icons/icon-512.webp?v=8', window.location.origin).href;
}

function setGreeting() {
  const h = new Date().getHours();
  let prefix = 'Good Night';
  if (h >= 5 && h < 12) prefix = 'Good Morning';
  else if (h >= 12 && h < 18) prefix = 'Good Afternoon';
  else if (h >= 18 && h < 22) prefix = 'Good Evening';
  const displayName = state.user
    ? (state.user.isOwner ? 'Boda' : (state.user.givenName || state.user.name || ''))
    : 'Boda';
  el.greetingText.textContent = displayName ? `${prefix}, ${displayName}` : prefix;
}

function updateAccountMenuUI() {
  const u = state.user;
  const signedIn = Boolean(u && u.email);
  if (el.menuAccountRow) el.menuAccountRow.hidden = !signedIn;
  if (el.menuAccountDivider) el.menuAccountDivider.hidden = !signedIn;
  if (el.menuSignOutBtn) el.menuSignOutBtn.hidden = !signedIn;
  if (signedIn) {
    if (el.menuUserName) el.menuUserName.textContent = u.isOwner ? 'Boda' : (u.name || u.givenName || 'Account');
    if (el.menuUserEmail) el.menuUserEmail.textContent = u.email;
    if (el.menuUserAvatar) {
      el.menuUserAvatar.src = u.picture || '/icons/logo.jpg?v=8';
      el.menuUserAvatar.onerror = () => { el.menuUserAvatar.src = '/icons/logo.jpg?v=8'; };
    }
  }
}

function setAuthStatus(msg = '', isError = false) {
  if (!el.authStatusText) return;
  el.authStatusText.textContent = msg;
  el.authStatusText.classList.toggle('error', Boolean(isError));
}

function hideAuthGate() {
  if (!el.authGate) return;
  el.authGate.hidden = true;
  el.authGate.setAttribute('aria-hidden', 'true');
  setAuthStatus('');
}

let googleGsiInitialized = false;

async function waitForGoogleGsi(timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (window.google?.accounts?.id) return window.google.accounts.id;
    await new Promise((r) => setTimeout(r, 120));
  }
  return null;
}

async function handleGoogleCredential(response) {
  const credential = response?.credential;
  if (!credential) {
    setAuthStatus('Google sign-in was cancelled', true);
    return;
  }
  setAuthStatus('Signing you in...');
  try {
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential }),
    });
    const data = await res.json();
    if (!res.ok || !data?.ok || !data?.user) {
      throw new Error(data?.error || 'Could not verify Google account');
    }
    await applySignedInUser(data.user, { reloadFeed: true });
    hideAuthGate();
    showToast(`Signed in as ${data.user.isOwner ? 'Boda' : (data.user.givenName || data.user.email)} ✓`);
  } catch (err) {
    setAuthStatus(err?.message || 'Sign-in failed — please try again', true);
  }
}

async function renderGoogleSignInButton() {
  if (!el.googleSignInBtnWrap) return;
  if (!navigator.onLine) {
    el.googleSignInBtnWrap.innerHTML = '';
    setAuthStatus('Connect to the internet to sign in with Google', true);
    return;
  }
  setAuthStatus('Loading Google Sign-In...');
  if (!state.googleClientId) {
    try {
      const cfg = await fetch('/api/auth/config', { cache: 'no-store' }).then((r) => r.json());
      if (cfg?.clientId) state.googleClientId = cfg.clientId;
    } catch {}
  }
  if (!state.googleClientId) {
    setAuthStatus('Sign-in service unavailable — refresh to retry', true);
    return;
  }
  const gsi = await waitForGoogleGsi(8000);
  if (!gsi) {
    setAuthStatus('Could not load Google Sign-In — check connection', true);
    return;
  }
  if (!googleGsiInitialized) {
    gsi.initialize({
      client_id: state.googleClientId,
      callback: handleGoogleCredential,
      auto_select: false,
      cancel_on_tap_outside: true,
    });
    googleGsiInitialized = true;
  }
  el.googleSignInBtnWrap.innerHTML = '';
  gsi.renderButton(el.googleSignInBtnWrap, {
    theme: 'filled_black',
    size: 'large',
    shape: 'pill',
    text: 'continue_with',
    width: 280,
    logo_alignment: 'left',
  });
  setAuthStatus('');
}

async function showAuthGate() {
  if (!el.authGate) return;
  el.authGate.hidden = false;
  el.authGate.setAttribute('aria-hidden', 'false');
  await renderGoogleSignInButton();
}

async function applySignedInUser(user, { reloadFeed = false } = {}) {
  state.user = user;
  saveCachedAuthUser(user);
  setStorageUser(user);
  state.hiddenLibraryIds = loadHiddenLibraryIds(user);
  state.dlSubtab = 'all';
  state.deleteMode = false;
  state.selectedForDelete.clear();
  setGreeting();
  updateAccountMenuUI();
  await refreshOfflineCache({ forceReloadCovers: true });
  if (reloadFeed) {
    await loadForYouFeed();
  }
}

async function signOutUser() {
  closeMoreMenu();
  closeFloatingMiniPlayer();
  if (isBatchSyncing) stopBatchSync();
  state.deleteMode = false;
  state.selectedForDelete.clear();
  state.shouldBePlaying = false;
  el.audio.pause();
  el.audio.removeAttribute('src');
  el.audio.load();
  if (state.currentAudioUrl && state.currentAudioUrl.startsWith('blob:')) {
    URL.revokeObjectURL(state.currentAudioUrl);
    state.currentAudioUrl = null;
  }
  for (const oldRec of state.offlineMap.values()) {
    if (oldRec.coverObjectUrl && oldRec.coverObjectUrl.startsWith('blob:')) {
      URL.revokeObjectURL(oldRec.coverObjectUrl);
    }
  }
  state.currentTrack = null;
  state.queue = [];
  state.queueIndex = -1;
  state.isPlaying = false;
  state.isCurrentOffline = false;
  state.offlineMap = new Map();
  state.pcLibrary = [];
  state.pcLibraryById = new Map();
  state.user = null;
  el.miniPlayer.hidden = true;
  el.fullPlayer.classList.remove('open');
  el.fullPlayer.setAttribute('aria-hidden', 'true');
  saveCachedAuthUser(null);
  setStorageUser(null);
  updateAccountMenuUI();
  renderDownloadsTab();
  renderQuickGrid();
  try { window.google?.accounts?.id?.disableAutoSelect?.(); } catch {}
  try { await fetch('/api/auth/logout', { method: 'POST' }); } catch {}
  await showAuthGate();
}

function isOnMobileData() {
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!conn) return false;
  return conn.type === 'cellular';
}

function canDownloadNow() {
  return navigator.onLine;
}

let pendingMobileDataResolve = null;

function closeMobileDataModal(confirmed = false) {
  if (el.mobileDataModal) {
    el.mobileDataModal.hidden = true;
    el.mobileDataModal.setAttribute('aria-hidden', 'true');
  }
  const resolver = pendingMobileDataResolve;
  pendingMobileDataResolve = null;
  if (resolver) resolver(Boolean(confirmed));
}

function confirmMobileDataDownload(message) {
  if (!isOnMobileData()) return Promise.resolve(true);
  if (!el.mobileDataModal || !el.mobileDataOkBtn) {
    return Promise.resolve(window.confirm(message));
  }
  if (pendingMobileDataResolve) closeMobileDataModal(false);
  if (el.mobileDataMsg) el.mobileDataMsg.textContent = message;
  el.mobileDataModal.hidden = false;
  el.mobileDataModal.setAttribute('aria-hidden', 'false');
  setTimeout(() => { try { el.mobileDataOkBtn.focus(); } catch {} }, 40);
  return new Promise((resolve) => {
    pendingMobileDataResolve = resolve;
  });
}

if (el.mobileDataCancelBtn) {
  el.mobileDataCancelBtn.addEventListener('click', () => closeMobileDataModal(false));
}
if (el.mobileDataOkBtn) {
  el.mobileDataOkBtn.addEventListener('click', () => closeMobileDataModal(true));
}
if (el.mobileDataModal) {
  el.mobileDataModal.addEventListener('click', (e) => {
    if (e.target === el.mobileDataModal) closeMobileDataModal(false);
  });
}

function updateNetworkStatus() {
  const online = navigator.onLine;
  el.netStatus.textContent = online ? 'Online' : 'Offline';
  el.netStatus.classList.toggle('offline', !online);
}

async function refreshOfflineCache({ forceReloadCovers = false } = {}) {
  const records = await getAllOfflineTracks();
  const nextIds = new Set(records.map((r) => String(r.id)));
  for (const [id, oldRec] of state.offlineMap.entries()) {
    if ((!nextIds.has(id) || forceReloadCovers) && oldRec.coverObjectUrl && oldRec.coverObjectUrl.startsWith('blob:')) {
      URL.revokeObjectURL(oldRec.coverObjectUrl);
    }
  }
  const nextMap = new Map();
  for (const rec of records) {
    const id = String(rec.id);
    const prev = state.offlineMap.get(id);
    const artworkChanged = prev && prev.artwork !== rec.artwork;
    if (artworkChanged && prev.coverObjectUrl && prev.coverObjectUrl.startsWith('blob:')) {
      URL.revokeObjectURL(prev.coverObjectUrl);
    }
    const shouldReuse = !forceReloadCovers && !artworkChanged && prev?.coverObjectUrl;
    const coverObjectUrl = shouldReuse
      ? prev.coverObjectUrl
      : rec.coverBlob
        ? URL.createObjectURL(rec.coverBlob)
        : '/icons/logo.jpg';
    // Keep RAM ultra-low: never retain coverBlob in memory; on Desktop PC also load audioBlob on-demand from IndexedDB.
    const { coverBlob: _dropCover, audioBlob, ...metaOnly } = rec;
    nextMap.set(id, {
      ...metaOnly,
      hasAudio: Boolean(audioBlob),
      ...(IS_DESKTOP_PC ? {} : { audioBlob }),
      coverObjectUrl,
    });
  }
  state.offlineMap = nextMap;
  renderDownloadsTab();
  updateSyncBanner();
  refreshDownloadButtonsEverywhere();
}

async function downloadTrackOffline(track, { silent = false, signal = null, skipDataConfirm = false } = {}) {
  const id = String(track.id);
  if (state.offlineMap.has(id)) {
    if (!silent) showToast('Already saved in Downloads ✓');
    return true;
  }
  if (state.downloading.has(id)) return false;
  if (!navigator.onLine) {
    if (!silent) showToast('Connect to the internet to download');
    return false;
  }
  if (!silent && !skipDataConfirm && isOnMobileData()) {
    const cleanTitle = cleanTrackTitle(track.title);
    const ok = await confirmMobileDataDownload(
      `You're on mobile data. Download "${cleanTitle}" using mobile data?`
    );
    if (!ok) return false;
  }

  state.downloading.set(id, '0%');
  refreshDownloadButtonsEverywhere();

  try {
    const audioRes = await fetch(`/api/stream/${encodeURIComponent(id)}`, signal ? { signal } : undefined);
    if (!audioRes.ok) throw new Error('Failed to download audio');
    const total = Number(audioRes.headers.get('content-length') || 0);
    let audioBlob;
    if (audioRes.body && total > 0) {
      const reader = audioRes.body.getReader();
      const chunks = [];
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.length;
        state.downloading.set(id, `${Math.min(99, Math.round((received / total) * 100))}%`);
        refreshDownloadButtonsEverywhere();
      }
      audioBlob = new Blob(chunks, { type: 'audio/mpeg' });
    } else {
      audioBlob = await audioRes.blob();
    }

    const baseArt = getPreferredRemoteArtwork(track);
    const preferredArt = await resolveOfficialArtworkIfNeeded(track, baseArt, signal);
    let coverBlob = null;
    const artFetchUrl = track.localCover
      ? track.localCover
      : preferredArt
        ? `/api/artwork?url=${encodeURIComponent(preferredArt)}`
        : null;

    if (artFetchUrl) {
      try {
        const artRes = await fetch(artFetchUrl, signal ? { signal } : undefined);
        if (artRes.ok) coverBlob = await artRes.blob();
      } catch {}
    }

    const extractedArtists = extractArtistsFromTrack(track);
    const primaryArtist = extractedArtists[0] || '';

    await saveOfflineTrack({
      id,
      title: track.title,
      artist: normalizeArtistName(track.artist),
      artists: extractedArtists,
      artwork: preferredArt || '',
      trackUrl: track.trackUrl || '',
      isHouda: extractedArtists.some((a) => canonicalArtistKey(a) === 'houda'),
      audioBlob,
      coverBlob,
      sizeBytes: audioBlob.size + (coverBlob ? coverBlob.size : 0),
      downloadedAt: Date.now(),
    });

    if (state.hiddenLibraryIds.has(id)) {
      state.hiddenLibraryIds.delete(id);
      saveHiddenLibraryIds(state.hiddenLibraryIds, state.user);
    }
    if (primaryArtist) {
      state.lastDownloadedArtistKey = canonicalArtistKey(primaryArtist);
    }
    recordArtistTaste(track.artist);
    state.downloading.delete(id);
    await refreshOfflineCache();
    if (!silent) {
      showToast(
        primaryArtist
          ? `Saved in Downloads → ${primaryArtist} ✓`
          : `Saved "${cleanTrackTitle(track.title)}" ✓`
      );
    }
    return true;
  } catch (err) {
    state.downloading.delete(id);
    refreshDownloadButtonsEverywhere();
    if (err?.name === 'AbortError') return false;
    if (!silent) showToast(err.message || 'Download failed');
    return false;
  }
}

function updateSyncBanner() {
  if (!el.syncBanner) return;
  el.syncBanner.hidden = true;
}

let isBatchSyncing = false;
let abortBatchSync = false;
let batchAbortController = null;

function stopBatchSync() {
  if (!isBatchSyncing) return;
  abortBatchSync = true;
  if (batchAbortController) {
    try { batchAbortController.abort(); } catch {}
  }
  showToast('Downloads stopped');
}

function updateDownloadAllButton(activePool = null) {
  const pool = activePool || getDownloadsPool().filter((t) => trackMatchesArtistFilter(t, state.dlSubtab));
  const unsyncedCount = pool.filter((t) => !state.offlineMap.has(String(t.id))).length;
  const showBtn = isBatchSyncing || unsyncedCount > 0;
  const showDeleteBtn = pool.length > 0;
  if (el.downloadAllBtn) {
    el.downloadAllBtn.hidden = !showBtn;
    el.downloadAllBtn.classList.toggle('stopping', isBatchSyncing);
    if (el.downloadAllBtnText) {
      el.downloadAllBtnText.textContent = isBatchSyncing ? 'Stop' : 'Download All';
    }
  }
  if (el.toggleDeleteModeBtn) {
    el.toggleDeleteModeBtn.hidden = !showDeleteBtn;
    el.toggleDeleteModeBtn.classList.toggle('active', state.deleteMode);
  }
  if (el.downloadsToolbar) {
    const showFilter = el.offlineFilterWrap && !el.offlineFilterWrap.hidden;
    el.downloadsToolbar.hidden = !showFilter && !showBtn && !showDeleteBtn;
  }
}

async function syncAllFromPc() {
  if (isBatchSyncing) {
    stopBatchSync();
    return;
  }
  if (!navigator.onLine) {
    showToast('Connect to the internet to download');
    return;
  }
  const activePool = getDownloadsPool().filter((t) => trackMatchesArtistFilter(t, state.dlSubtab));
  const unsynced = activePool.filter((t) => !state.offlineMap.has(String(t.id)));
  if (!unsynced.length) {
    updateDownloadAllButton(activePool);
    return;
  }

  if (isOnMobileData()) {
    const ok = await confirmMobileDataDownload(
      unsynced.length === 1
        ? `You're on mobile data. Download 1 song using mobile data?`
        : `You're on mobile data. Download ${unsynced.length} songs using mobile data?`
    );
    if (!ok) return;
  }

  isBatchSyncing = true;
  abortBatchSync = false;
  if (el.syncAllBtn) {
    el.syncAllBtn.textContent = 'Stop';
    el.syncAllBtn.classList.add('stopping');
  }
  updateDownloadAllButton(activePool);
  el.batchProgressWrap.hidden = false;
  let done = 0;
  const total = unsynced.length;

  for (const track of unsynced) {
    if (abortBatchSync || !canDownloadNow()) break;
    batchAbortController = new AbortController();
    el.batchProgressLabel.textContent = `Downloading: ${cleanTrackTitle(track.title)}`;
    el.batchProgressCount.textContent = `${done}/${total}`;
    el.batchProgressFill.style.width = `${Math.round((done / total) * 100)}%`;
    const ok = await downloadTrackOffline(track, { silent: true, skipDataConfirm: true, signal: batchAbortController.signal });
    if (ok) done++;
    el.batchProgressCount.textContent = `${done}/${total}`;
    el.batchProgressFill.style.width = `${Math.round((done / total) * 100)}%`;
  }

  batchAbortController = null;
  const wasStopped = abortBatchSync;
  isBatchSyncing = false;
  abortBatchSync = false;
  if (el.syncAllBtn) {
    el.syncAllBtn.textContent = 'Download All';
    el.syncAllBtn.classList.remove('stopping');
  }
  el.batchProgressWrap.hidden = true;
  updateSyncBanner();
  updateDownloadAllButton();
  if (!wasStopped && done > 0) {
    showToast(`Saved ${done} tracks in Downloads ✓`);
  }
}

function renderQuickGrid() {
  const pool = [];
  const seen = new Set();
  for (const t of [...Array.from(state.offlineMap.values()), ...(state.pcLibrary || []), ...(state.feed?.trending || [])]) {
    const id = String(t.id);
    if (!state.offlineMap.has(id) && state.hiddenLibraryIds.has(id)) continue;
    if (!seen.has(id)) { seen.add(id); pool.push(t); }
    if (pool.length >= 6) break;
  }
  if (pool.length === 0) { el.quickGridSection.hidden = true; return; }
  el.quickGridSection.hidden = false;
  el.quickGrid.innerHTML = '';
  pool.forEach((track) => {
    const tile = document.createElement('div');
    tile.className = 'quick-tile';
    const title = cleanTrackTitle(track.title);
    tile.innerHTML = `<img src="${escapeHtml(getTrackArtworkSrc(track))}" alt="${escapeHtml(title)}" loading="lazy" decoding="async" onerror="this.src='/icons/logo.jpg'" /><div class="quick-tile-title" dir="auto">${escapeHtml(title)}</div>`;
    tile.addEventListener('click', () => playTrack(track, pool, { openSheet: true }));
    el.quickGrid.appendChild(tile);
  });
}

function openFullPlayer() {
  el.fullPlayer.classList.add('open');
  el.fullPlayer.setAttribute('aria-hidden', 'false');
}

let playRequestSeq = 0;

// Synchronous offline lookup on mobile so Android Chrome NEVER drops background audio;
// On Desktop PC, loads only the single active song's audioBlob on-demand to keep RAM minimal!
function startAudioElement(audioSrc, coverSrc, openSheet) {
  state.currentCoverUrl = coverSrc;
  el.audio.src = audioSrc;
  el.audio.load();
  updatePlayerUI();
  updateMediaSession();
  highlightPlayingRows();
  if (openSheet && window.innerWidth < 900) openFullPlayer();

  const playPromise = el.audio.play();
  if (playPromise && typeof playPromise.catch === 'function') {
    playPromise.catch((err) => console.warn('Playback start issue:', err));
  }
}

function playTrack(track, queueList = null, { openSheet = false } = {}) {
  if (!track) return;
  const reqId = ++playRequestSeq;
  const id = String(track.id);
  if (Array.isArray(queueList) && queueList.length > 0) {
    state.queue = queueList;
    state.queueIndex = queueList.findIndex((t) => String(t.id) === id);
  } else if (state.queue.length === 0) {
    state.queue = [track];
    state.queueIndex = 0;
  }

  state.currentTrack = track;
  state.shouldBePlaying = true;
  recordArtistTaste(track.artist);

  if (state.currentAudioUrl && state.currentAudioUrl.startsWith('blob:')) {
    URL.revokeObjectURL(state.currentAudioUrl);
    state.currentAudioUrl = null;
  }

  const cached = state.offlineMap.get(id);
  const coverSrc = getTrackArtworkSrc(track);

  if (cached && cached.audioBlob) {
    state.currentAudioUrl = URL.createObjectURL(cached.audioBlob);
    state.isCurrentOffline = true;
    startAudioElement(state.currentAudioUrl, coverSrc, openSheet);
    return;
  }

  if (cached && cached.hasAudio) {
    state.isCurrentOffline = true;
    getOfflineTrack(id).then((fullRec) => {
      if (reqId !== playRequestSeq) return;
      if (fullRec && fullRec.audioBlob) {
        state.currentAudioUrl = URL.createObjectURL(fullRec.audioBlob);
        startAudioElement(state.currentAudioUrl, coverSrc, openSheet);
      } else if (navigator.onLine) {
        state.isCurrentOffline = false;
        startAudioElement(`/api/stream/${encodeURIComponent(id)}`, coverSrc, openSheet);
      } else {
        state.shouldBePlaying = false;
        showToast('Track not downloaded yet — connect to internet first');
      }
    }).catch(() => {});
    return;
  }

  if (!navigator.onLine) {
    state.shouldBePlaying = false;
    showToast('Track not downloaded yet — connect to internet first');
    return;
  }
  state.isCurrentOffline = false;
  startAudioElement(`/api/stream/${encodeURIComponent(id)}`, coverSrc, openSheet);
}

function updatePlayerUI() {
  const t = state.currentTrack;
  if (!t) return;
  const cleanTitle = cleanTrackTitle(t.title);
  el.miniPlayer.hidden = false;
  el.miniCover.src = state.currentCoverUrl;
  el.miniTitle.textContent = cleanTitle;
  el.miniArtist.textContent = normalizeArtistName(t.artist);
  el.fullCover.src = state.currentCoverUrl;
  el.fullBackdrop.style.backgroundImage = `url("${state.currentCoverUrl}")`;
  el.fullTitle.textContent = cleanTitle;
  el.fullArtist.textContent = normalizeArtistName(t.artist);
  el.fullModeBadge.textContent = state.isCurrentOffline ? 'Downloaded' : 'Streaming';
  el.miniPlayBtn.innerHTML = state.isPlaying ? ICON_PAUSE : ICON_PLAY;
  if (el.deskPlayBtn) el.deskPlayBtn.innerHTML = state.isPlaying ? ICON_PAUSE : ICON_PLAY;
  el.fullPlayBtn.innerHTML = state.isPlaying ? ICON_PAUSE_LG : ICON_PLAY_LG;
  renderSingleDlButton(el.miniDlBtn, t.id);
  renderSingleDlButton(el.fullDlBtn, t.id);
  syncFloatingPlayerUI();
}

/* =========================================================
   DESKTOP FLOATING MINI-PLAYER
   Uses Native Windows Square Widget inside BODA MUSIC PC App,
   with safe Document PiP fallback in regular Chrome/Edge.
   ========================================================= */
let pipWindow = null;
let pipEls = null;
let nativePipOpen = false;
let lastNativeArtUrl = '';
let cachedNativeArtData = '';
let lastPipProgressAt = 0;

function isNativeDesktop() {
  return Boolean(window.__BODA_DESKTOP_NATIVE__ && window.chrome?.webview?.postMessage);
}

function sendNativeMessage(msg) {
  if (!isNativeDesktop()) return;
  try { window.chrome.webview.postMessage(msg); } catch {}
}

async function resolveArtworkForNative(src) {
  if (!src) return '';
  if (!src.startsWith('blob:')) {
    try { return new URL(src, window.location.origin).href; } catch { return src; }
  }
  if (src === lastNativeArtUrl && cachedNativeArtData) return cachedNativeArtData;
  try {
    const blob = await fetch(src).then((r) => r.blob());
    const dataUrl = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });
    if (dataUrl) {
      lastNativeArtUrl = src;
      cachedNativeArtData = dataUrl;
      return dataUrl;
    }
  } catch {}
  return '';
}

function postNativeState() {
  if (!isNativeDesktop()) return;
  const t = state.currentTrack;
  const title = t ? cleanTrackTitle(t.title) : 'BODA MUSIC';
  const artist = t ? normalizeArtistName(t.artist) : 'Select a song';
  const vol = Math.round(el.audio.volume * 100);
  const muted = Boolean(el.audio.muted);
  const rawArt = state.currentCoverUrl || '/icons/logo.jpg?v=8';

  const sendWithArt = (artworkUrl) => {
    sendNativeMessage({
      type: 'state',
      title,
      artist,
      artworkUrl,
      isPlaying: Boolean(state.isPlaying),
      volume: vol,
      muted,
    });
  };

  if (rawArt.startsWith('blob:')) {
    if (rawArt === lastNativeArtUrl && cachedNativeArtData) {
      sendWithArt(cachedNativeArtData);
    } else {
      resolveArtworkForNative(rawArt).then((dataUrl) => sendWithArt(dataUrl));
    }
  } else {
    let abs = rawArt;
    try { abs = new URL(rawArt, window.location.origin).href; } catch {}
    sendWithArt(abs);
  }
}

window.__bodaNativeCmd = (payload) => {
  const cmd = payload?.cmd;
  const val = payload?.value;
  if (cmd === 'togglePlay') {
    togglePlay();
  } else if (cmd === 'next') {
    playNext();
  } else if (cmd === 'prev') {
    playPrev();
  } else if (cmd === 'toggleMute') {
    el.audio.muted = !el.audio.muted;
    if (!el.audio.muted && el.audio.volume === 0) el.audio.volume = 0.7;
    const pct = Math.round((el.audio.muted ? 0 : el.audio.volume) * 100);
    if (el.deskVolumeSlider) el.deskVolumeSlider.value = String(pct);
    postNativeState();
  } else if (cmd === 'setVolume') {
    const pct = Math.max(0, Math.min(100, Number(val)));
    el.audio.volume = pct / 100;
    el.audio.muted = pct === 0;
    if (el.deskVolumeSlider) el.deskVolumeSlider.value = String(pct);
  } else if (cmd === 'seekRatio') {
    if (Number.isFinite(el.audio.duration) && el.audio.duration > 0) {
      const ratio = Math.max(0, Math.min(1, Number(val)));
      el.audio.currentTime = ratio * el.audio.duration;
      syncMediaSessionPosition(true);
    }
  } else if (cmd === 'pipState') {
    nativePipOpen = Boolean(val);
    if (el.deskPipBtn) el.deskPipBtn.classList.toggle('active', nativePipOpen);
    if (nativePipOpen) {
      postNativeState();
      if (Number.isFinite(el.audio.duration) && el.audio.duration > 0) {
        syncFloatingProgress(el.audio.currentTime / el.audio.duration, true);
      }
    }
  }
};

const PIP_ICON_VOL_ON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>';
const PIP_ICON_VOL_OFF = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/></svg>';

function buildPipMarkup() {
  return `
    <div class="pip-shell">
      <img class="pip-art" id="pipArt" src="/icons/logo.jpg?v=8" alt="" title="Back to BODA MUSIC" />
      <div class="pip-scrim"></div>
      <div class="pip-overlay">
        <div class="pip-meta" id="pipFocusArea" title="Back to BODA MUSIC">
          <div class="pip-title" id="pipTitle" dir="auto">BODA MUSIC</div>
          <div class="pip-artist" id="pipArtist" dir="auto">Select a song</div>
        </div>
        <div class="pip-controls">
          <button type="button" class="pip-btn" id="pipPrev" title="Previous" aria-label="Previous">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/></svg>
          </button>
          <button type="button" class="pip-btn pip-play" id="pipPlay" title="Play/Pause" aria-label="Play/Pause">
            ${ICON_PLAY}
          </button>
          <button type="button" class="pip-btn" id="pipNext" title="Next" aria-label="Next">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/></svg>
          </button>
        </div>
        <div class="pip-vol-row">
          <button type="button" class="pip-vol-btn" id="pipMuteBtn" title="Mute/Unmute" aria-label="Mute/Unmute">
            ${PIP_ICON_VOL_ON}
          </button>
          <input type="range" id="pipVol" class="pip-vol-slider" min="0" max="100" value="100" aria-label="Volume" />
        </div>
      </div>
      <div class="pip-progress" id="pipProgress" title="Seek">
        <div class="pip-progress-fill" id="pipProgressFill"></div>
      </div>
    </div>
  `;
}

const PIP_STYLES = `
  * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; }
  html, body {
    width: 100%; height: 100%; overflow: hidden;
    background: #000000; color: #FFFFFF;
    font-family: 'Plus Jakarta Sans', 'Cairo', 'Segoe UI', system-ui, sans-serif;
  }
  .pip-shell {
    position: relative; width: 100%; height: 100%;
    background: #000000; overflow: hidden;
  }
  .pip-art {
    position: absolute; inset: 0;
    width: 100%; height: 100%;
    object-fit: cover; display: block;
    background: #111111; cursor: pointer;
  }
  .pip-scrim {
    position: absolute; inset: 0; pointer-events: none;
    background: linear-gradient(to top, rgba(0, 0, 0, 0.96) 0%, rgba(0, 0, 0, 0.84) 46%, rgba(0, 0, 0, 0.18) 100%);
  }
  .pip-overlay {
    position: absolute; left: 0; right: 0; bottom: 0;
    padding: 10px 12px 12px;
    display: flex; flex-direction: column; gap: 7px;
  }
  .pip-meta {
    min-width: 0; cursor: pointer; text-align: center;
    display: flex; flex-direction: column; gap: 1px;
  }
  .pip-title {
    font-size: 13.5px; font-weight: 800; color: #FFFFFF;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    text-shadow: 0 1px 4px rgba(0, 0, 0, 0.9);
  }
  .pip-artist {
    font-size: 11.5px; font-weight: 600; color: #B3B3B3;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.9);
  }
  .pip-controls {
    display: flex; align-items: center; justify-content: center; gap: 10px;
  }
  .pip-btn {
    width: 34px; height: 34px; border-radius: 50%; border: none;
    background: rgba(255, 255, 255, 0.08); color: #F2F2F2;
    display: inline-flex; align-items: center; justify-content: center;
    cursor: pointer; transition: background 0.12s, color 0.12s, transform 0.1s;
  }
  .pip-btn:hover { background: rgba(255, 255, 255, 0.18); color: #FFFFFF; }
  .pip-btn:active { transform: scale(0.92); }
  .pip-play {
    width: 38px; height: 38px;
    background: #1DB954; color: #000000;
  }
  .pip-play:hover { background: #1ED760; color: #000000; }
  .pip-vol-row {
    display: flex; align-items: center; gap: 6px; padding: 0 6px;
  }
  .pip-vol-btn {
    width: 24px; height: 24px; border-radius: 50%; border: none;
    background: transparent; color: #D4D4D4;
    display: inline-flex; align-items: center; justify-content: center;
    cursor: pointer; flex-shrink: 0;
  }
  .pip-vol-btn:hover { color: #FFFFFF; background: rgba(255, 255, 255, 0.1); }
  .pip-vol-slider {
    flex: 1; height: 4px; cursor: pointer;
    accent-color: #1DB954; min-width: 0;
  }
  .pip-progress {
    position: absolute; left: 0; right: 0; bottom: 0;
    height: 4px; background: rgba(255, 255, 255, 0.18);
    cursor: pointer;
  }
  .pip-progress-fill {
    height: 100%; width: 0%; background: #1ED760; pointer-events: none;
  }
`;

function syncFloatingVolumeUI() {
  if (isNativeDesktop()) {
    postNativeState();
    return;
  }
  if (!pipWindow || pipWindow.closed || !pipEls) return;
  const volPct = Math.round((el.audio.muted ? 0 : el.audio.volume) * 100);
  if (pipEls.volSlider) pipEls.volSlider.value = String(volPct);
  if (pipEls.muteBtn) pipEls.muteBtn.innerHTML = volPct === 0 ? PIP_ICON_VOL_OFF : PIP_ICON_VOL_ON;
}

function syncFloatingPlayerUI() {
  if (isNativeDesktop()) {
    postNativeState();
    return;
  }
  if (!pipWindow || pipWindow.closed || !pipEls) return;
  const t = state.currentTrack;
  if (t) {
    pipEls.art.src = state.currentCoverUrl || '/icons/logo.jpg?v=8';
    pipEls.title.textContent = cleanTrackTitle(t.title);
    pipEls.artist.textContent = normalizeArtistName(t.artist);
    pipWindow.document.title = `${cleanTrackTitle(t.title)} — BODA MUSIC`;
  }
  pipEls.playBtn.innerHTML = state.isPlaying ? ICON_PAUSE : ICON_PLAY;
  syncFloatingVolumeUI();
}

function syncFloatingProgress(ratio, force = false) {
  const now = Date.now();
  if (!force && now - lastPipProgressAt < 380) return;
  lastPipProgressAt = now;
  const clamped = Math.max(0, Math.min(1, ratio));
  if (isNativeDesktop()) {
    if (nativePipOpen) sendNativeMessage({ type: 'progress', ratio: clamped });
    return;
  }
  if (!pipWindow || pipWindow.closed || !pipEls?.progressFill) return;
  pipEls.progressFill.style.width = `${(clamped * 100).toFixed(2)}%`;
}

function closeFloatingMiniPlayer() {
  if (isNativeDesktop()) {
    nativePipOpen = false;
    sendNativeMessage({ type: 'closePip' });
    if (el.deskPipBtn) el.deskPipBtn.classList.remove('active');
    return;
  }
  if (pipWindow && !pipWindow.closed) {
    try { pipWindow.close(); } catch {}
  }
  pipWindow = null;
  pipEls = null;
  if (el.deskPipBtn) el.deskPipBtn.classList.remove('active');
}

async function toggleFloatingMiniPlayer() {
  if (isNativeDesktop()) {
    if (!state.currentTrack) {
      showToast('Play a song first');
      return;
    }
    postNativeState();
    sendNativeMessage({ type: 'togglePip' });
    return;
  }
  if (pipWindow && !pipWindow.closed) {
    closeFloatingMiniPlayer();
    return;
  }
  if (!state.currentTrack) {
    showToast('Play a song first');
    return;
  }
  if (!('documentPictureInPicture' in window)) {
    showToast('Floating window requires BODA MUSIC PC App or Chrome/Edge');
    return;
  }
  try {
    const win = await window.documentPictureInPicture.requestWindow({
      width: 260,
      height: 260,
      preferInitialWindowPlacement: true,
      disallowReturnToOpener: false,
    });
    pipWindow = win;
    win.document.title = 'BODA MUSIC';
    const style = win.document.createElement('style');
    style.textContent = PIP_STYLES;
    win.document.head.appendChild(style);
    win.document.body.innerHTML = buildPipMarkup();

    pipEls = {
      art: win.document.getElementById('pipArt'),
      title: win.document.getElementById('pipTitle'),
      artist: win.document.getElementById('pipArtist'),
      focusArea: win.document.getElementById('pipFocusArea'),
      prevBtn: win.document.getElementById('pipPrev'),
      playBtn: win.document.getElementById('pipPlay'),
      nextBtn: win.document.getElementById('pipNext'),
      muteBtn: win.document.getElementById('pipMuteBtn'),
      volSlider: win.document.getElementById('pipVol'),
      progress: win.document.getElementById('pipProgress'),
      progressFill: win.document.getElementById('pipProgressFill'),
    };

    pipEls.art.onerror = () => { pipEls.art.src = '/icons/logo.jpg?v=8'; };
    pipEls.prevBtn.addEventListener('click', () => playPrev());
    pipEls.playBtn.addEventListener('click', () => togglePlay());
    pipEls.nextBtn.addEventListener('click', () => playNext());
    pipEls.volSlider.addEventListener('input', () => {
      const pct = Math.max(0, Math.min(100, Number(pipEls.volSlider.value)));
      const vol = pct / 100;
      el.audio.volume = vol;
      el.audio.muted = vol === 0;
      if (el.deskVolumeSlider) el.deskVolumeSlider.value = String(pct);
      if (pipEls.muteBtn) pipEls.muteBtn.innerHTML = vol === 0 ? PIP_ICON_VOL_OFF : PIP_ICON_VOL_ON;
    });
    pipEls.muteBtn.addEventListener('click', () => {
      el.audio.muted = !el.audio.muted;
      if (!el.audio.muted && el.audio.volume === 0) el.audio.volume = 0.7;
      const pct = Math.round((el.audio.muted ? 0 : el.audio.volume) * 100);
      if (el.deskVolumeSlider) el.deskVolumeSlider.value = String(pct);
      syncFloatingVolumeUI();
    });
    pipEls.progress.addEventListener('click', (e) => {
      if (!Number.isFinite(el.audio.duration) || el.audio.duration <= 0) return;
      const rect = pipEls.progress.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      el.audio.currentTime = ratio * el.audio.duration;
      syncFloatingProgress(ratio, true);
      syncMediaSessionPosition(true);
    });
    const focusMain = () => { try { window.focus(); } catch {} };
    pipEls.art.addEventListener('click', focusMain);
    pipEls.focusArea.addEventListener('click', focusMain);

    win.addEventListener('keydown', (e) => {
      if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
      else if (e.code === 'ArrowRight') playNext();
      else if (e.code === 'ArrowLeft') playPrev();
    });

    win.addEventListener('pagehide', () => {
      pipWindow = null;
      pipEls = null;
      if (el.deskPipBtn) el.deskPipBtn.classList.remove('active');
    });

    if (el.deskPipBtn) el.deskPipBtn.classList.add('active');
    syncFloatingPlayerUI();
    if (Number.isFinite(el.audio.duration) && el.audio.duration > 0) {
      syncFloatingProgress(el.audio.currentTime / el.audio.duration, true);
    }
  } catch (err) {
    console.warn('Floating mini player error:', err);
    showToast('Could not open floating window');
  }
}

let lastPosSync = 0;
function syncMediaSessionPosition(force = false) {
  if (!('mediaSession' in navigator) || typeof navigator.mediaSession.setPositionState !== 'function') return;
  const now = Date.now();
  if (!force && now - lastPosSync < 4000) return;
  const duration = el.audio.duration;
  const position = el.audio.currentTime;
  if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(position)) return;
  lastPosSync = now;
  try {
    navigator.mediaSession.setPositionState({
      duration,
      playbackRate: el.audio.playbackRate || 1,
      position: Math.min(position, duration),
    });
  } catch {}
}

function updateMediaSession() {
  if (!('mediaSession' in navigator) || !state.currentTrack) return;
  const t = state.currentTrack;
  const artHref = getMediaSessionArtworkUrl(t);
  const iconHref = new URL('/icons/icon-512.webp?v=8', window.location.origin).href;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: cleanTrackTitle(t.title),
      artist: normalizeArtistName(t.artist),
      album: 'BODA MUSIC',
      artwork: [
        { src: artHref, sizes: '512x512', type: 'image/jpeg' },
        { src: iconHref, sizes: '512x512', type: 'image/webp' },
      ],
    });
    navigator.mediaSession.playbackState = el.audio.paused ? 'paused' : 'playing';
    navigator.mediaSession.setActionHandler('play', () => {
      state.shouldBePlaying = true;
      el.audio.play();
    });
    navigator.mediaSession.setActionHandler('pause', () => {
      state.shouldBePlaying = false;
      el.audio.pause();
    });
    navigator.mediaSession.setActionHandler('stop', () => {
      state.shouldBePlaying = false;
      el.audio.pause();
      el.audio.currentTime = 0;
    });
    navigator.mediaSession.setActionHandler('previoustrack', playPrev);
    navigator.mediaSession.setActionHandler('nexttrack', playNext);
    navigator.mediaSession.setActionHandler('seekbackward', (d) => {
      el.audio.currentTime = Math.max(0, el.audio.currentTime - (d?.seekOffset || 10));
      syncMediaSessionPosition(true);
    });
    navigator.mediaSession.setActionHandler('seekforward', (d) => {
      if (Number.isFinite(el.audio.duration)) {
        el.audio.currentTime = Math.min(el.audio.duration, el.audio.currentTime + (d?.seekOffset || 10));
        syncMediaSessionPosition(true);
      }
    });
    navigator.mediaSession.setActionHandler('seekto', (d) => {
      if (d?.seekTime != null && Number.isFinite(el.audio.duration)) {
        el.audio.currentTime = d.seekTime;
        syncMediaSessionPosition(true);
      }
    });
  } catch {}
}

function playNext() {
  if (!state.queue.length) return;
  if (state.shuffle && state.queue.length > 1) {
    let nextIdx = state.queueIndex;
    while (nextIdx === state.queueIndex) nextIdx = Math.floor(Math.random() * state.queue.length);
    state.queueIndex = nextIdx;
    playTrack(state.queue[nextIdx], state.queue);
    return;
  }
  const nextIdx = state.queueIndex + 1;
  if (nextIdx < state.queue.length) {
    state.queueIndex = nextIdx;
    playTrack(state.queue[nextIdx], state.queue);
  } else if (state.repeat === 'all') {
    state.queueIndex = 0;
    playTrack(state.queue[0], state.queue);
  } else {
    state.shouldBePlaying = false;
  }
}

function playPrev() {
  if (!state.queue.length) return;
  if (el.audio.currentTime > 3) { el.audio.currentTime = 0; syncMediaSessionPosition(true); return; }
  const prevIdx = state.queueIndex - 1;
  if (prevIdx >= 0) {
    state.queueIndex = prevIdx;
    playTrack(state.queue[prevIdx], state.queue);
  } else if (state.repeat === 'all') {
    state.queueIndex = state.queue.length - 1;
    playTrack(state.queue[state.queueIndex], state.queue);
  }
}

function renderSingleDlButton(btn, trackId) {
  if (!btn) return;
  const id = String(trackId);
  const progress = state.downloading.get(id);
  const isDone = state.offlineMap.has(id);
  btn.classList.remove('downloaded', 'downloading');
  if (progress) { btn.classList.add('downloading'); btn.innerHTML = `<span>${progress}</span>`; }
  else if (isDone) { btn.classList.add('downloaded'); btn.innerHTML = ICON_CHECK; }
  else { btn.innerHTML = ICON_DL; }
}

function refreshDownloadButtonsEverywhere() {
  document.querySelectorAll('[data-dl-id]').forEach((btn) => renderSingleDlButton(btn, btn.dataset.dlId));
  if (state.currentTrack) {
    renderSingleDlButton(el.miniDlBtn, state.currentTrack.id);
    renderSingleDlButton(el.fullDlBtn, state.currentTrack.id);
  }
}

function highlightPlayingRows() {
  const curId = state.currentTrack ? String(state.currentTrack.id) : null;
  document.querySelectorAll('.track-row').forEach((row) => row.classList.toggle('playing', row.dataset.trackId === curId));
}

function renderCards(container, tracks) {
  container.innerHTML = '';
  tracks.forEach((track) => {
    const card = document.createElement('div');
    card.className = 'song-card';
    const title = cleanTrackTitle(track.title);
    card.innerHTML = `
      <div class="song-card-art-wrap">
        <img class="song-card-art" src="${escapeHtml(getTrackArtworkSrc(track))}" alt="${escapeHtml(title)}" loading="lazy" decoding="async" onerror="this.src='/icons/logo.jpg'" />
        <button class="card-dl-fab" data-dl-id="${escapeHtml(track.id)}" title="Download"></button>
      </div>
      <div class="song-card-title" dir="auto">${escapeHtml(title)}</div>
      <div class="song-card-artist" dir="auto">${escapeHtml(normalizeArtistName(track.artist))}</div>
    `;
    const dlBtn = card.querySelector('.card-dl-fab');
    renderSingleDlButton(dlBtn, track.id);
    dlBtn.addEventListener('click', (e) => { e.stopPropagation(); downloadTrackOffline(track); });
    card.addEventListener('click', () => playTrack(track, tracks, { openSheet: true }));
    container.appendChild(card);
  });
}

function renderTrackList(container, tracks, { offlineMode = false, selectable = false } = {}) {
  container.innerHTML = '';
  const curId = state.currentTrack ? String(state.currentTrack.id) : null;
  tracks.forEach((track) => {
    const id = String(track.id);
    const isOff = state.offlineMap.has(id);
    const isSelected = selectable && state.selectedForDelete.has(id);
    const title = cleanTrackTitle(track.title);
    const row = document.createElement('div');
    row.className = `track-row${curId === id ? ' playing' : ''}${selectable ? ' selectable' : ''}${isSelected ? ' selected' : ''}`;
    row.dataset.trackId = id;
    row.innerHTML = `
      ${
        selectable
          ? `<span class="select-check" aria-hidden="true"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span>`
          : ''
      }
      <div class="track-thumb-wrap">
        <img class="track-thumb" src="${escapeHtml(getTrackArtworkSrc(track))}" alt="${escapeHtml(title)}" loading="lazy" decoding="async" onerror="this.src='/icons/logo.jpg'" />
        <div class="eq-overlay"><span class="eq-bar"></span><span class="eq-bar"></span><span class="eq-bar"></span></div>
      </div>
      <div class="track-meta">
        <div class="track-title" dir="auto">${escapeHtml(title)}</div>
        <div class="track-sub">
          <span dir="auto">${escapeHtml(normalizeArtistName(track.artist))}</span>
        </div>
      </div>
      ${
        selectable || (offlineMode && isOff)
          ? ''
          : `<div class="track-actions"><button class="dl-btn" data-dl-id="${escapeHtml(id)}" title="Download"></button></div>`
      }
    `;
    const dlBtn = row.querySelector('.dl-btn');
    if (dlBtn) {
      renderSingleDlButton(dlBtn, id);
      dlBtn.addEventListener('click', (e) => { e.stopPropagation(); downloadTrackOffline(track); });
    }
    row.addEventListener('click', () => {
      if (selectable) {
        if (state.selectedForDelete.has(id)) {
          state.selectedForDelete.delete(id);
          row.classList.remove('selected');
        } else {
          state.selectedForDelete.add(id);
          row.classList.add('selected');
        }
        updateDeleteSelectionBar();
        return;
      }
      playTrack(track, tracks, { openSheet: true });
    });
    container.appendChild(row);
  });
}

function getDownloadsPool() {
  const merged = new Map();
  for (const t of state.offlineMap.values()) {
    const id = String(t.id);
    const live = state.pcLibraryById.get(id);
    const bestArt = isOfficialCoverUrl(live?.artwork)
      ? live.artwork
      : isOfficialCoverUrl(t.artwork)
        ? t.artwork
        : live?.artwork || t.artwork;
    merged.set(id, {
      ...t,
      artwork: bestArt,
      artist: normalizeArtistName(live?.artist || t.artist),
      artists: Array.isArray(t.artists) && t.artists.length ? t.artists : live?.artists,
      _savedOffline: true,
      _downloadedAt: t.downloadedAt || 0,
    });
  }
  for (const t of state.pcLibrary || []) {
    const id = String(t.id);
    if (state.hiddenLibraryIds.has(id)) continue;
    if (!merged.has(id)) {
      merged.set(id, {
        ...t,
        artist: normalizeArtistName(t.artist),
        _savedOffline: false,
        _downloadedAt: 0,
      });
    }
  }
  return Array.from(merged.values()).sort((a, b) => {
    if (a._savedOffline !== b._savedOffline) return a._savedOffline ? -1 : 1;
    if (b._downloadedAt !== a._downloadedAt) return b._downloadedAt - a._downloadedAt;
    return 0;
  });
}

function buildArtistTabsList(pool) {
  const groups = new Map();
  for (const track of pool) {
    for (const artist of extractArtistsFromTrack(track)) {
      const key = canonicalArtistKey(artist);
      if (!key) continue;
      const prev = groups.get(key);
      const savedInc = track._savedOffline ? 1 : 0;
      const dlAt = track._downloadedAt || 0;
      if (prev) {
        prev.count += 1;
        prev.savedCount += savedInc;
        if (dlAt > prev.latestDownloadedAt) prev.latestDownloadedAt = dlAt;
        // Prefer Houda or spellings with hamza/teh marbuta for nicer Arabic display
        if (key === 'houda') prev.label = 'Houda';
        else if (/[أإآة]/.test(artist) && !/[أإآة]/.test(prev.label)) prev.label = artist;
      } else {
        groups.set(key, {
          key,
          label: key === 'houda' ? 'Houda' : artist,
          count: 1,
          savedCount: savedInc,
          latestDownloadedAt: dlAt,
        });
      }
    }
  }

  const artists = Array.from(groups.values()).sort((a, b) => {
    if (a.key === 'houda') return -1;
    if (b.key === 'houda') return 1;
    // Newly / offline-downloaded artists automatically surface right after Houda
    if (a.savedCount > 0 && b.savedCount === 0) return -1;
    if (b.savedCount > 0 && a.savedCount === 0) return 1;
    if (a.savedCount > 0 && b.savedCount > 0 && b.latestDownloadedAt !== a.latestDownloadedAt) {
      return b.latestDownloadedAt - a.latestDownloadedAt;
    }
    if (b.count !== a.count) return b.count - a.count;
    return a.label.localeCompare(b.label, 'ar');
  });

  return [{ key: 'all', label: 'All Songs', count: pool.length }, ...artists];
}

function renderDownloadsTab() {
  const pool = getDownloadsPool();
  const tabs = buildArtistTabsList(pool);

  if (!tabs.some((t) => t.key === state.dlSubtab)) {
    state.dlSubtab = 'all';
  }

  el.dlSubtabs.innerHTML = '';
  tabs.forEach((tab) => {
    const btn = document.createElement('button');
    const isRecent = state.lastDownloadedArtistKey && tab.key === state.lastDownloadedArtistKey;
    btn.className = `dl-subtab${tab.key === state.dlSubtab ? ' active' : ''}${isRecent ? ' recently-added' : ''}`;
    btn.dataset.dlFilter = tab.key;
    btn.innerHTML = `<span dir="auto">${escapeHtml(tab.label)}</span><span class="subtab-count">${tab.count}</span>`;
    btn.addEventListener('click', () => {
      state.dlSubtab = tab.key;
      if (isRecent) state.lastDownloadedArtistKey = null;
      renderDownloadsTab();
    });
    el.dlSubtabs.appendChild(btn);
  });

  const activePool = pool.filter((t) => trackMatchesArtistFilter(t, state.dlSubtab));
  const filter = (el.offlineFilterInput.value || '').trim();
  const filtered = filter ? fuzzyFilterTracks(activePool, filter) : activePool;

  if (pool.length > 0) {
    el.downloadsEmpty.hidden = filtered.length > 0;
    el.offlineFilterWrap.hidden = activePool.length < 4;
  } else {
    el.downloadsEmpty.hidden = false;
    el.offlineFilterWrap.hidden = true;
  }
  state.visibleDownloadIds = filtered.map((t) => String(t.id));
  if (pool.length === 0 && state.deleteMode) {
    state.deleteMode = false;
    state.selectedForDelete.clear();
  }
  updateDeleteSelectionBar();
  updateDownloadAllButton(activePool);
  renderTrackList(el.downloadsList, filtered, { offlineMode: true, selectable: state.deleteMode });
}

function closeMoreMenu() {
  if (!el.appMoreMenu || !el.appMoreBtn) return;
  el.appMoreMenu.hidden = true;
  el.appMoreBtn.setAttribute('aria-expanded', 'false');
}

function updateDeleteSelectionBar() {
  if (el.toggleDeleteModeBtn) {
    el.toggleDeleteModeBtn.classList.toggle('active', state.deleteMode);
    el.toggleDeleteModeBtn.setAttribute('aria-pressed', String(state.deleteMode));
    if (!state.deleteMode) el.toggleDeleteModeBtn.blur();
  }
  if (!el.deleteSelectionBar) return;
  el.deleteSelectionBar.hidden = !state.deleteMode;
  if (!state.deleteMode) return;
  const count = state.selectedForDelete.size;
  if (el.deleteSelectedCount) {
    el.deleteSelectedCount.textContent = `${count} selected`;
  }
  if (el.confirmDeleteSelectedBtn) {
    el.confirmDeleteSelectedBtn.disabled = count === 0;
    el.confirmDeleteSelectedBtn.textContent = count > 0 ? `Delete (${count})` : 'Delete';
  }
  if (el.selectAllDeleteBtn) {
    const visible = state.visibleDownloadIds || [];
    const allSelected = visible.length > 0 && visible.every((id) => state.selectedForDelete.has(id));
    el.selectAllDeleteBtn.textContent = allSelected ? 'Unselect All' : 'Select All';
  }
}

function enterDeleteMode() {
  closeMoreMenu();
  if (state.activeTab !== 'downloads') {
    switchTab('downloads');
  }
  const pool = getDownloadsPool();
  if (!pool.length) {
    showToast('No songs to delete');
    return;
  }
  state.deleteMode = true;
  state.selectedForDelete.clear();
  renderDownloadsTab();
}

function exitDeleteMode() {
  if (!state.deleteMode) return;
  state.deleteMode = false;
  state.selectedForDelete.clear();
  renderDownloadsTab();
}

async function deleteSelectedSongs() {
  const ids = Array.from(state.selectedForDelete);
  if (!ids.length) return;
  if (el.confirmDeleteSelectedBtn) el.confirmDeleteSelectedBtn.disabled = true;

  let hiddenChanged = false;
  for (const id of ids) {
    if (state.offlineMap.has(id)) {
      try { await deleteOfflineTrack(id); } catch {}
    }
    if (state.pcLibraryById.has(id)) {
      state.hiddenLibraryIds.add(id);
      hiddenChanged = true;
    }
  }
  if (hiddenChanged) saveHiddenLibraryIds(state.hiddenLibraryIds, state.user);

  if (state.currentTrack && ids.includes(String(state.currentTrack.id))) {
    state.shouldBePlaying = false;
    el.audio.pause();
    state.isCurrentOffline = false;
  }

  state.deleteMode = false;
  state.selectedForDelete.clear();
  await refreshOfflineCache();
  renderQuickGrid();
  showToast(ids.length === 1 ? 'Deleted 1 song ✓' : `Deleted ${ids.length} songs ✓`);
}

async function loadForYouFeed() {
  if (!navigator.onLine) { el.forYouOfflineBox.hidden = false; return; }
  el.forYouOfflineBox.hidden = true;
  el.refreshFeedBtn.classList.add('spinning');
  try {
    const favArtists = getTopFavoriteArtists();
    const qs = favArtists.length ? `?artists=${encodeURIComponent(favArtists.join(','))}` : '';
    const res = await fetch(`/api/for-you${qs}`);
    if (!res.ok) throw new Error('Could not load feed');
    const data = await res.json();
    state.feed = data;
    state.pcLibrary = data.library || [];
    state.pcLibraryById = new Map(state.pcLibrary.map((t) => [String(t.id), t]));
    if (data.forYou && data.forYou.length > 0) {
      el.personalSection.hidden = false;
      renderCards(el.personalList, data.forYou);
    } else {
      el.personalSection.hidden = true;
    }
    renderCards(el.trendingList, data.trending || []);
    renderTrackList(el.latestList, (data.latest || []).slice(0, 15));
    renderTrackList(el.topList, (data.topDownloads || []).slice(0, 15));
    renderDownloadsTab();
    renderQuickGrid();
    updateSyncBanner();

    // Refresh upgraded artwork in IndexedDB if any saved track has a newer cover URL (only on Wi-Fi)
    if (canDownloadNow() && !isOnMobileData()) refreshUpgradedArtwork(state.pcLibrary);
  } catch (err) {
    console.warn('Feed error:', err);
    if (!navigator.onLine) el.forYouOfflineBox.hidden = false;
    else showToast('Could not refresh feed — your downloads still work');
  } finally {
    el.refreshFeedBtn.classList.remove('spinning');
  }
}

const FRONTEND_STOP_WORDS = new Set([
  'اغنيه', 'اغنية', 'مهرجان', 'انا', 'انت', 'انتي', 'في', 'من', 'علي', 'على', 'الي', 'عن', 'مع', 'يا', 'ده', 'دي', 'اللي', 'و',
]);

function normalizeFuzzyText(s = '') {
  return String(s || '')
    .normalize('NFKD')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/(.)\1{2,}/gu, '$1$1')
    .replace(/\b(?:houda|hoda)\b/gi, 'حوده')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function frontendEditDist(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  if (Math.abs(m - n) > 2) return 3;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

function scoreLocalTrackMatch(rawQuery, track) {
  const qNorm = normalizeFuzzyText(rawQuery);
  if (!qNorm) return 0;
  const titleNorm = normalizeFuzzyText(cleanTrackTitle(track.title || ''));
  const artistNorm = normalizeFuzzyText(track.artist || '');
  const fullNorm = `${titleNorm} ${artistNorm}`.trim();

  if (titleNorm === qNorm) return 180;
  if (titleNorm.includes(qNorm)) return 130;
  if (fullNorm.includes(qNorm)) return 105;

  const qAll = qNorm.split(' ').filter(Boolean);
  const qSig = qAll.filter((w) => w.length >= 2 && !FRONTEND_STOP_WORDS.has(w));
  const useTokens = qSig.length ? qSig : qAll;
  const targetTokens = fullNorm.split(' ').filter(Boolean);

  let matched = 0;
  for (const qt of useTokens) {
    let best = 0;
    for (const tt of targetTokens) {
      if (tt === qt) { best = 1; break; }
      if (tt.includes(qt) || (qt.length >= 4 && qt.includes(tt))) {
        best = Math.max(best, 0.85);
      } else if (qt.length >= 3 && tt.length >= 3) {
        const d = frontendEditDist(qt, tt);
        const maxD = qt.length >= 6 ? 2 : 1;
        if (d <= maxD) best = Math.max(best, 1 - d / Math.max(qt.length, tt.length));
      }
    }
    if (best >= 0.55) matched += best;
  }
  const tokenRatio = useTokens.length ? matched / useTokens.length : 0;
  if (tokenRatio >= 0.5) return 45 + tokenRatio * 60;
  return 0;
}

function fuzzyFilterTracks(tracks, query) {
  const q = String(query || '').trim();
  if (!q) return tracks;
  return tracks
    .map((t) => ({ t, s: scoreLocalTrackMatch(q, t) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.t);
}

let searchAbortCtrl = null;
let searchDebounceTimer = null;
let searchReqSeq = 0;

async function runSearch(query, { fromTyping = false } = {}) {
  const q = String(query || '').trim();
  clearTimeout(searchDebounceTimer);
  if (!q) {
    if (searchAbortCtrl) { try { searchAbortCtrl.abort(); } catch {} searchAbortCtrl = null; }
    el.searchStatus.textContent = '';
    el.searchResults.innerHTML = '';
    return;
  }

  const localPool = getDownloadsPool();
  const localMatches = fuzzyFilterTracks(localPool, q);

  if (!navigator.onLine) {
    el.searchStatus.textContent = localMatches.length
      ? `Offline results: ${localMatches.length} track(s)`
      : 'No offline matches — connect to search online';
    renderTrackList(el.searchResults, localMatches, { offlineMode: true });
    return;
  }

  if (searchAbortCtrl) {
    try { searchAbortCtrl.abort(); } catch {}
  }
  const ctrl = new AbortController();
  searchAbortCtrl = ctrl;
  const reqId = ++searchReqSeq;

  if (localMatches.length > 0 && fromTyping) {
    el.searchStatus.textContent = 'Searching more songs...';
    renderTrackList(el.searchResults, localMatches);
  } else {
    el.searchStatus.textContent = 'Searching...';
  }

  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
    if (reqId !== searchReqSeq) return;
    if (!res.ok) throw new Error('Search error');
    const data = await res.json();
    if (reqId !== searchReqSeq) return;

    const remoteTracks = data.tracks || [];
    const seen = new Set(remoteTracks.map((t) => String(t.id)));
    const merged = [...remoteTracks];
    for (const lm of localMatches) {
      if (!seen.has(String(lm.id))) {
        seen.add(String(lm.id));
        merged.push(lm);
      }
    }

    state.searchTracks = merged;
    if (state.searchTracks.length === 0) {
      el.searchStatus.textContent = 'No results found — try a closer phrase or artist name';
      el.searchResults.innerHTML = '';
    } else {
      el.searchStatus.textContent = `Found ${state.searchTracks.length} track(s)`;
      renderTrackList(el.searchResults, state.searchTracks);
    }
  } catch (err) {
    if (err?.name === 'AbortError' || reqId !== searchReqSeq) return;
    if (localMatches.length > 0) {
      el.searchStatus.textContent = `Offline results: ${localMatches.length} track(s)`;
      renderTrackList(el.searchResults, localMatches, { offlineMode: true });
    } else {
      el.searchStatus.textContent = 'Search failed — check your connection';
    }
  }
}

function switchTab(target) {
  if (target !== 'downloads' && state.deleteMode) {
    exitDeleteMode();
  }
  state.activeTab = target;
  document.querySelectorAll('.tab-view').forEach((v) => v.classList.toggle('active', v.dataset.tab === target));
  document.querySelectorAll('.nav-item').forEach((btn) => btn.classList.toggle('active', btn.dataset.target === target));
  document.getElementById('mainContent').scrollTop = 0;
  if (target === 'search') setTimeout(() => el.searchInput.focus(), 100);
}

document.querySelectorAll('.nav-item').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.target)));
el.goToDownloadsBtn.addEventListener('click', () => switchTab('downloads'));
el.refreshFeedBtn.addEventListener('click', loadForYouFeed);
if (el.appMoreBtn && el.appMoreMenu) {
  el.appMoreBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = el.appMoreMenu.hidden;
    el.appMoreMenu.hidden = !open;
    el.appMoreBtn.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', (e) => {
    if (!el.appMoreMenu.hidden && el.appMoreWrap && !el.appMoreWrap.contains(e.target)) {
      closeMoreMenu();
    }
  });
}
if (el.toggleDeleteModeBtn) {
  el.toggleDeleteModeBtn.addEventListener('click', () => {
    if (state.deleteMode) {
      exitDeleteMode();
      el.toggleDeleteModeBtn.blur();
    } else {
      enterDeleteMode();
    }
  });
}
if (el.menuSignOutBtn) {
  el.menuSignOutBtn.addEventListener('click', () => signOutUser());
}
if (el.cancelDeleteModeBtn) {
  el.cancelDeleteModeBtn.addEventListener('click', () => exitDeleteMode());
}
if (el.selectAllDeleteBtn) {
  el.selectAllDeleteBtn.addEventListener('click', () => {
    const visible = state.visibleDownloadIds || [];
    const allSelected = visible.length > 0 && visible.every((id) => state.selectedForDelete.has(id));
    if (allSelected) {
      visible.forEach((id) => state.selectedForDelete.delete(id));
    } else {
      visible.forEach((id) => state.selectedForDelete.add(id));
    }
    el.downloadsList.querySelectorAll('.track-row.selectable').forEach((row) => {
      row.classList.toggle('selected', state.selectedForDelete.has(row.dataset.trackId));
    });
    updateDeleteSelectionBar();
  });
}
if (el.confirmDeleteSelectedBtn) {
  el.confirmDeleteSelectedBtn.addEventListener('click', () => deleteSelectedSongs());
}
if (el.syncAllBtn) el.syncAllBtn.addEventListener('click', () => syncAllFromPc());
if (el.downloadAllBtn) el.downloadAllBtn.addEventListener('click', () => syncAllFromPc());
if (el.stopBatchBtn) el.stopBatchBtn.addEventListener('click', stopBatchSync);
if (el.dlSubtabs) {
  el.dlSubtabs.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.dlSubtabs.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  }, { passive: false });
}
el.searchInput.addEventListener('input', () => {
  const val = el.searchInput.value;
  el.clearSearchBtn.hidden = !val;
  clearTimeout(searchDebounceTimer);
  const trimmed = val.trim();
  if (!trimmed) {
    runSearch('');
    return;
  }
  if (!navigator.onLine) {
    runSearch(trimmed, { fromTyping: true });
    return;
  }
  if (trimmed.length >= 2) {
    const localPreview = fuzzyFilterTracks(getDownloadsPool(), trimmed);
    if (localPreview.length > 0) {
      el.searchStatus.textContent = 'Searching...';
      renderTrackList(el.searchResults, localPreview);
    }
    searchDebounceTimer = setTimeout(() => {
      runSearch(trimmed, { fromTyping: true });
    }, 420);
  }
});
el.clearSearchBtn.addEventListener('click', () => {
  clearTimeout(searchDebounceTimer);
  if (searchAbortCtrl) { try { searchAbortCtrl.abort(); } catch {} searchAbortCtrl = null; }
  el.searchInput.value = '';
  el.clearSearchBtn.hidden = true;
  el.searchStatus.textContent = '';
  el.searchResults.innerHTML = '';
  el.searchInput.focus();
});
el.searchGoBtn.addEventListener('click', () => runSearch(el.searchInput.value));
el.searchInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') runSearch(el.searchInput.value); });
el.quickChips.querySelectorAll('.chip').forEach((chip) => chip.addEventListener('click', () => { el.searchInput.value = chip.dataset.q; el.clearSearchBtn.hidden = false; runSearch(chip.dataset.q); }));

el.offlineFilterInput.addEventListener('input', renderDownloadsTab);
el.playAllOfflineBtn.addEventListener('click', () => {
  const pool = getDownloadsPool();
  const active = pool.filter((t) => trackMatchesArtistFilter(t, state.dlSubtab));
  if (!active.length) return showToast('No tracks yet');
  state.shuffle = false;
  el.shuffleBtn.classList.remove('active');
  playTrack(active[0], active, { openSheet: true });
});
el.shuffleOfflineBtn.addEventListener('click', () => {
  const pool = getDownloadsPool();
  const active = pool.filter((t) => trackMatchesArtistFilter(t, state.dlSubtab));
  if (!active.length) return showToast('No tracks yet');
  state.shuffle = true;
  el.shuffleBtn.classList.add('active');
  playTrack(active[Math.floor(Math.random() * active.length)], active, { openSheet: true });
});

function togglePlay() {
  if (!state.currentTrack) return;
  if (el.audio.paused) {
    state.shouldBePlaying = true;
    el.audio.play();
  } else {
    state.shouldBePlaying = false;
    el.audio.pause();
  }
}
el.miniPlayBtn.addEventListener('click', (e) => { e.stopPropagation(); togglePlay(); });
el.fullPlayBtn.addEventListener('click', togglePlay);
el.prevBtn.addEventListener('click', playPrev);
el.nextBtn.addEventListener('click', playNext);
el.miniDlBtn.addEventListener('click', (e) => { e.stopPropagation(); if (state.currentTrack) downloadTrackOffline(state.currentTrack); });
el.fullDlBtn.addEventListener('click', () => { if (state.currentTrack) downloadTrackOffline(state.currentTrack); });
function restartCurrentTrack() {
  if (!state.currentTrack) return;
  state.shouldBePlaying = true;
  el.audio.currentTime = 0;
  el.audio.play();
  syncMediaSessionPosition(true);
  showToast('Restarted song');
}
function toggleShuffleMode() {
  state.shuffle = !state.shuffle;
  el.shuffleBtn.classList.toggle('active', state.shuffle);
  if (el.deskShuffleBtn) el.deskShuffleBtn.classList.toggle('active', state.shuffle);
  showToast(state.shuffle ? 'Shuffle On' : 'Shuffle Off');
}
function cycleRepeatMode() {
  const order = ['off', 'all', 'one'];
  state.repeat = order[(order.indexOf(state.repeat) + 1) % order.length];
  el.repeatBtn.classList.toggle('active', state.repeat !== 'off');
  el.repeatBtn.classList.toggle('repeat-one', state.repeat === 'one');
  if (el.deskRepeatBtn) {
    el.deskRepeatBtn.classList.toggle('active', state.repeat !== 'off');
    el.deskRepeatBtn.classList.toggle('repeat-one', state.repeat === 'one');
  }
  showToast({ off: 'Repeat Off', all: 'Repeat All', one: 'Repeat One' }[state.repeat]);
}
el.restartTrackBtn.addEventListener('click', restartCurrentTrack);
el.openFullPlayerBtn.addEventListener('click', () => { el.fullPlayer.classList.add('open'); el.fullPlayer.setAttribute('aria-hidden', 'false'); });
el.closeFullPlayerBtn.addEventListener('click', () => { el.fullPlayer.classList.remove('open'); el.fullPlayer.setAttribute('aria-hidden', 'true'); });
el.shuffleBtn.addEventListener('click', toggleShuffleMode);
el.repeatBtn.addEventListener('click', cycleRepeatMode);

if (el.deskPlayBtn) el.deskPlayBtn.addEventListener('click', togglePlay);
if (el.deskPrevBtn) el.deskPrevBtn.addEventListener('click', playPrev);
if (el.deskNextBtn) el.deskNextBtn.addEventListener('click', playNext);
if (el.deskShuffleBtn) el.deskShuffleBtn.addEventListener('click', toggleShuffleMode);
if (el.deskRepeatBtn) el.deskRepeatBtn.addEventListener('click', cycleRepeatMode);
if (el.deskRestartBtn) el.deskRestartBtn.addEventListener('click', restartCurrentTrack);
if (el.deskPipBtn) el.deskPipBtn.addEventListener('click', toggleFloatingMiniPlayer);
if (el.deskExpandBtn) el.deskExpandBtn.addEventListener('click', openFullPlayer);
if (el.deskVolumeSlider) {
  el.deskVolumeSlider.addEventListener('input', () => {
    const vol = Math.max(0, Math.min(1, Number(el.deskVolumeSlider.value) / 100));
    el.audio.volume = vol;
    el.audio.muted = vol === 0;
    syncFloatingVolumeUI();
  });
}

let isSeeking = false;
el.seekSlider.addEventListener('input', () => {
  isSeeking = true;
  if (Number.isFinite(el.audio.duration)) el.currentTimeEl.textContent = formatTime((el.seekSlider.value / 1000) * el.audio.duration);
});
el.seekSlider.addEventListener('change', () => {
  if (Number.isFinite(el.audio.duration)) {
    el.audio.currentTime = (el.seekSlider.value / 1000) * el.audio.duration;
    syncMediaSessionPosition(true);
  }
  isSeeking = false;
});
if (el.deskSeekSlider) {
  el.deskSeekSlider.addEventListener('input', () => {
    isSeeking = true;
    if (Number.isFinite(el.audio.duration) && el.deskCurrentTime) {
      el.deskCurrentTime.textContent = formatTime((el.deskSeekSlider.value / 1000) * el.audio.duration);
    }
  });
  el.deskSeekSlider.addEventListener('change', () => {
    if (Number.isFinite(el.audio.duration)) {
      el.audio.currentTime = (el.deskSeekSlider.value / 1000) * el.audio.duration;
      syncMediaSessionPosition(true);
    }
    isSeeking = false;
  });
}

// Desktop keyboard shortcuts (Space = Play/Pause, Arrows = Seek/Next/Prev, Esc = Close Player)
document.addEventListener('keydown', (e) => {
  const tag = (e.target?.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;
  if (e.code === 'Space' && state.currentTrack) {
    e.preventDefault();
    togglePlay();
  } else if (e.code === 'KeyP' && state.currentTrack && window.innerWidth >= 900) {
    e.preventDefault();
    toggleFloatingMiniPlayer();
  } else if (e.code === 'Escape' && el.appMoreMenu && !el.appMoreMenu.hidden) {
    closeMoreMenu();
  } else if (e.code === 'Escape' && state.deleteMode) {
    exitDeleteMode();
  } else if (e.code === 'Escape' && el.mobileDataModal && !el.mobileDataModal.hidden) {
    closeMobileDataModal(false);
  } else if (e.code === 'Escape' && el.fullPlayer.classList.contains('open')) {
    el.fullPlayer.classList.remove('open');
    el.fullPlayer.setAttribute('aria-hidden', 'true');
  } else if (e.code === 'ArrowRight' && state.currentTrack) {
    if (e.ctrlKey) playNext();
    else if (Number.isFinite(el.audio.duration)) {
      el.audio.currentTime = Math.min(el.audio.duration, el.audio.currentTime + 5);
    }
  } else if (e.code === 'ArrowLeft' && state.currentTrack) {
    if (e.ctrlKey) playPrev();
    else el.audio.currentTime = Math.max(0, el.audio.currentTime - 5);
  }
});

el.audio.addEventListener('play', () => {
  state.isPlaying = true;
  document.body.classList.add('is-playing');
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
  updatePlayerUI();
  syncMediaSessionPosition(true);
});
el.audio.addEventListener('playing', () => {
  state.isPlaying = true;
  document.body.classList.add('is-playing');
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
  syncMediaSessionPosition(true);
});
el.audio.addEventListener('pause', () => {
  state.isPlaying = false;
  document.body.classList.remove('is-playing');
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
  updatePlayerUI();
  syncMediaSessionPosition(true);
});
el.audio.addEventListener('loadedmetadata', () => {
  if (Number.isFinite(el.audio.duration)) {
    const durStr = formatTime(el.audio.duration);
    el.durationTimeEl.textContent = durStr;
    if (el.deskDurationTime) el.deskDurationTime.textContent = durStr;
    syncMediaSessionPosition(true);
  }
});
el.audio.addEventListener('seeked', () => syncMediaSessionPosition(true));

let lastRenderedSec = -1;
let lastRenderedDurSec = -1;
let lastRenderedSlider = '';

function syncProgressUI(force = false) {
  const { currentTime, duration } = el.audio;
  if (!Number.isFinite(duration) || duration <= 0) return;
  const ratio = currentTime / duration;
  const pipOpen = nativePipOpen || Boolean(pipWindow && !pipWindow.closed);
  if (pipOpen) syncFloatingProgress(ratio, force);
  if (!force && document.hidden) return;
  const sliderVal = String(Math.round(ratio * 1000));
  const curSec = Math.floor(currentTime);
  const durSec = Math.floor(duration);

  if (force || sliderVal !== lastRenderedSlider) {
    lastRenderedSlider = sliderVal;
    if (window.innerWidth < 900) {
      el.miniProgressFill.style.width = `${(ratio * 100).toFixed(2)}%`;
    }
    if (!isSeeking) {
      if (el.fullPlayer.classList.contains('open')) el.seekSlider.value = sliderVal;
      if (el.deskSeekSlider && window.innerWidth >= 900) el.deskSeekSlider.value = sliderVal;
    }
  }
  if (!isSeeking && (force || curSec !== lastRenderedSec)) {
    lastRenderedSec = curSec;
    const curStr = formatTime(currentTime);
    el.currentTimeEl.textContent = curStr;
    if (el.deskCurrentTime) el.deskCurrentTime.textContent = curStr;
  }
  if (force || durSec !== lastRenderedDurSec) {
    lastRenderedDurSec = durSec;
    const durStr = formatTime(duration);
    el.durationTimeEl.textContent = durStr;
    if (el.deskDurationTime) el.deskDurationTime.textContent = durStr;
  }
  syncMediaSessionPosition(false);
}

el.audio.addEventListener('timeupdate', () => syncProgressUI(false));

document.addEventListener('visibilitychange', () => {
  document.body.classList.toggle('app-hidden', document.hidden);
  if (!document.hidden && state.currentTrack) {
    syncProgressUI(true);
  }
});
el.audio.addEventListener('ended', () => {
  if (state.repeat === 'one') {
    el.audio.currentTime = 0;
    el.audio.play();
  } else {
    playNext();
  }
});
el.audio.addEventListener('stalled', () => {
  if (state.shouldBePlaying && !el.audio.paused) {
    setTimeout(() => {
      if (state.shouldBePlaying && el.audio.readyState < 3) {
        el.audio.play().catch(() => {});
      }
    }, 1500);
  }
});

window.addEventListener('online', () => {
  updateNetworkStatus();
  updateSyncBanner();
  showToast('Back online');
  if (!state.user) renderGoogleSignInButton();
  else loadForYouFeed();
});
window.addEventListener('offline', () => { updateNetworkStatus(); updateSyncBanner(); showToast('Offline mode — Downloads ready'); });
const netConn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
if (netConn && typeof netConn.addEventListener === 'function') {
  netConn.addEventListener('change', () => {
    updateSyncBanner();
  });
}

async function refreshUpgradedArtwork(libraryList = []) {
  if (!navigator.onLine) return;
  const candidates = new Map();
  for (const item of libraryList) {
    if (item?.id && item?.artwork) candidates.set(String(item.id), item);
  }
  for (const [id, artwork] of Object.entries(KNOWN_ARTWORK_UPGRADES)) {
    if (!candidates.has(id)) candidates.set(id, { id, artwork });
  }

  let updatedAny = false;
  let resolvedCount = 0;

  for (const [id, saved] of state.offlineMap.entries()) {
    const libItem = candidates.get(id);
    let targetArtwork = libItem?.artwork || saved.artwork || '';

    // For user-downloaded tracks not yet using an official Apple/Deezer cover, try resolving once per session
    if (!isOfficialCoverUrl(targetArtwork) && resolvedCount < 6) {
      resolvedCount++;
      const resolved = await resolveOfficialArtworkIfNeeded(saved, targetArtwork);
      if (resolved && isOfficialCoverUrl(resolved)) {
        targetArtwork = resolved;
      }
    }

    if (!targetArtwork) continue;
    const needsCover = saved.artwork !== targetArtwork || !saved.coverObjectUrl || saved.coverObjectUrl === '/icons/logo.jpg';
    if (!needsCover) continue;

    try {
      const artRes = await fetch(`/api/artwork?url=${encodeURIComponent(targetArtwork)}`);
      if (!artRes.ok) continue;
      const newCoverBlob = await artRes.blob();
      if (!newCoverBlob || newCoverBlob.size < 1000) continue;
      const rawRec = await getOfflineTrack(id);
      if (!rawRec) continue;
      await saveOfflineTrack({
        ...rawRec,
        artwork: targetArtwork,
        artist: normalizeArtistName(libItem?.artist || rawRec.artist),
        artists: Array.isArray(rawRec.artists) && rawRec.artists.length ? rawRec.artists : extractArtistsFromTrack(rawRec),
        coverBlob: newCoverBlob,
      });
      updatedAny = true;
    } catch {}
  }

  if (updatedAny) {
    await refreshOfflineCache({ forceReloadCovers: true });
    renderQuickGrid();
  }
}

if ('serviceWorker' in navigator) {
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });
  navigator.serviceWorker.register('/sw.js').then((reg) => reg.update()).catch(() => {});
}

let backGuardArmed = false;
function armBackGuard() {
  try {
    if (!backGuardArmed) {
      history.replaceState({ bodaRoot: true }, '', window.location.href);
      history.pushState({ bodaGuard: true }, '', window.location.href);
      backGuardArmed = true;
    } else if (!history.state || !history.state.bodaGuard) {
      history.pushState({ bodaGuard: true }, '', window.location.href);
    }
  } catch {}
}

window.addEventListener('popstate', () => {
  // 0. Close open dropdown / modal / selection mode cleanly
  if (el.appMoreMenu && !el.appMoreMenu.hidden) {
    closeMoreMenu();
  } else if (el.mobileDataModal && !el.mobileDataModal.hidden) {
    closeMobileDataModal(false);
  } else if (state.deleteMode) {
    exitDeleteMode();
  } else if (el.fullPlayer.classList.contains('open')) {
    // 1. If full-screen player is open, close it cleanly instead of exiting
    el.fullPlayer.classList.remove('open');
    el.fullPlayer.setAttribute('aria-hidden', 'true');
  } else if (state.activeTab !== 'foryou') {
    // 2. If on Search or Downloads, go back to For You tab
    switchTab('foryou');
  }
  // 3. Always re-push guard state so Back NEVER exits the app or stops audio
  try {
    history.pushState({ bodaGuard: true }, '', window.location.href);
  } catch {}
});

// Ensure Chrome counts user activation for back-button interception
document.addEventListener('pointerdown', () => {
  if (!history.state || !history.state.bodaGuard) {
    try { history.pushState({ bodaGuard: true }, '', window.location.href); } catch {}
  }
}, { passive: true });

window.addEventListener('beforeunload', (e) => {
  if (state.isPlaying) {
    e.preventDefault();
    e.returnValue = '';
  }
});

function runLaunchSplash() {
  const splash = document.getElementById('launchSplash');
  if (!splash) return;
  let dismissed = false;
  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    splash.classList.add('splash-hide');
    setTimeout(() => {
      splash.classList.add('splash-gone');
      splash.remove();
    }, 440);
  };
  splash.addEventListener('click', dismiss, { once: true });
  setTimeout(dismiss, 1480);
}

(async function init() {
  runLaunchSplash();
  armBackGuard();
  updateNetworkStatus();

  if (state.user) {
    setStorageUser(state.user);
    setGreeting();
    updateAccountMenuUI();
    await refreshOfflineCache();
  } else {
    setStorageUser(null);
    setGreeting();
    updateAccountMenuUI();
  }

  // Sync verified session state with server when online (never blocks offline access!)
  if (navigator.onLine) {
    try {
      const cfg = await fetch('/api/auth/config', { cache: 'no-store' }).then((r) => r.json());
      if (cfg?.clientId) state.googleClientId = cfg.clientId;
      if (cfg?.user?.email) {
        const changed = !state.user || state.user.email !== cfg.user.email || state.user.isOwner !== cfg.user.isOwner;
        if (changed) {
          await applySignedInUser(cfg.user, { reloadFeed: false });
        } else {
          state.user = cfg.user;
          saveCachedAuthUser(cfg.user);
          updateAccountMenuUI();
        }
        hideAuthGate();
      } else if (!state.user) {
        await showAuthGate();
        return;
      }
    } catch {
      if (!state.user) {
        await showAuthGate();
        return;
      }
    }
  } else if (!state.user) {
    await showAuthGate();
    return;
  }

  await loadForYouFeed();
})();
