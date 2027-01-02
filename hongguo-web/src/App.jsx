import React, { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './icons.jsx';
import { api, coverProxy, mediaError, mediaHref, seriesInput, shareLink } from './api.js';
import { compact, readPreferenceStore, readStore, saveFavorite, saveHistory, timeText, writeStore } from './storage.js';
import { DEFAULT_PREFERENCES, normalizePreferences } from './preferences.js';
import { AuthPanel, SettingsPanel } from './account.jsx';
import LivePage from './live.jsx';
import SourcesPage from './sources.jsx';
import PageScrollButtons from './pagescroll.jsx';
import { canDecodeHevc } from './media.jsx';

const CATEGORIES = [
  { id: 'real-drama', label: '真人剧', short: '真人', icon: 'film', description: '都市情感 · 甜宠逆袭', color: 'real' },
  { id: 'comic-drama', label: '漫剧', short: '漫剧', icon: 'sparkles', description: '国漫改编 · 热血奇幻', color: 'comic' },
  { id: 'ai-drama', label: 'AI 剧', short: 'AI', icon: 'tv', description: '想象力无限 · 新鲜开场', color: 'ai' },
];
const BOARDS = [
  { id: 'hot-drama', label: '综合热播' }, { id: 'hot-real-drama', label: '真人热播' },
  { id: 'hot-comic-drama', label: '漫剧热播' }, { id: 'hot-ai-drama', label: 'AI 剧热播' },
];
const NAV = [
  { id: 'discover', label: '发现短剧', short: '发现', icon: 'compass' },
  { id: 'rank', label: '热播榜', short: '热播', icon: 'flame' },
  { id: 'search', label: '搜索', short: '搜索', icon: 'search' },
  { id: 'library', label: '我的追剧', short: '追剧', icon: 'heart' },
  { id: 'history', label: '观看历史', short: '历史', icon: 'history' },
  { id: 'live', label: '直播', short: '直播', icon: 'tv' },
  { id: 'sources', label: '影视源', short: '影视', icon: 'film' },
];
const TITLES = { discover: '发现短剧', rank: '热播榜', search: '搜索短剧', library: '我的追剧', history: '观看历史', live: '直播', sources: '影视源', login: '访问登录', settings: '设置' };
const SUGGESTIONS = ['甜宠', '逆袭', '都市', '古装', '重生', '悬疑'];
const HERO = [
  { first: '好剧开场，', second: '一集入坑。', text: '甜宠、逆袭、悬疑……好故事不止一种。', sub: '打开红果，发现你的下一部心头好。' },
  { first: '故事很短，', second: '热爱很长。', text: '真人、漫剧、AI，好故事各有不同。', sub: '从一个新分类，开启下一段追剧。' },
  { first: '随时打开，', second: '继续心动。', text: '喜欢的剧，值得再看一遍。', sub: '收藏追剧，让好故事一直在。' },
];
const REPO = 'https://github.com/zengzqh/hongguo-android-cast';

// Element.scrollTo arrived in Chrome 61; older WebViews (Android 6) only get the scrollTop fallback.
function scrollToTop(element) {
  if (!element) return;
  if (typeof element.scrollTo === 'function') element.scrollTo({ top: 0, behavior: 'instant' });
  else element.scrollTop = 0;
}

function initialRoute() {
  const raw = window.location.hash.slice(1);
  const series = raw.match(/^series\/([1-9]\d{0,29})$/)?.[1] || new URLSearchParams(window.location.search).get('series');
  if (series && /^[1-9]\d{0,29}$/.test(series)) return { view: 'discover', series };
  const [view, query] = raw.split('?');
  if (view === 'register') return { view: 'login', query: '' };
  return { view: Object.prototype.hasOwnProperty.call(TITLES, view) ? view : 'discover', query: new URLSearchParams(query || '').get('q') || '' };
}

function useResource(key, loader, enabled = true) {
  const ref = useRef(loader);
  ref.current = loader;
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState({ loading: enabled, data: null, error: '', key: '' });
  useEffect(() => {
    if (!enabled || !key) { setState(value => ({ ...value, loading: false })); return undefined; }
    let alive = true;
    const controller = new AbortController();
    setState(value => ({ loading: true, data: value.key === key ? value.data : null, error: '', key }));
    Promise.resolve().then(() => ref.current(controller.signal)).then(data => {
      if (alive) setState({ loading: false, data, error: '', key });
    }).catch(error => {
      if (alive && error.name !== 'AbortError') setState(value => ({ loading: false, data: value.key === key ? value.data : null, error: error.message || '请求未完成，请稍后重试。', key }));
    });
    return () => { alive = false; controller.abort(); };
  }, [key, enabled, revision]);
  return { ...state, reload: () => setRevision(value => value + 1) };
}

function Brand({ compact = false }) {
  return <div className={`brand${compact ? ' compact' : ''}`}>
    <div className="brand-mark"><Icon name="play" size={25} /></div>
    <div className="brand-text"><strong>红果<span>短剧</span></strong><small>HONGGUO DRAMA</small></div>
  </div>;
}

function Poster({ item, onOpen, history = false }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [item.coverUrl]);
  const label = item.episodeLabel || (item.episodeCount ? `${item.episodeCount} 集` : '');
  return <button type="button" className="poster" onClick={() => onOpen(item)} aria-label={`打开${item.title}`}>
    <span className="poster-art">
      {item.coverUrl && !failed ? <img src={coverProxy(item.coverUrl)} alt="" loading="lazy" onError={() => setFailed(true)} /> : <span className="poster-placeholder"><Icon name="film" size={32} /><span>暂无封面</span></span>}
      {item.rank ? <span className={`poster-rank rank-${item.rank <= 3 ? item.rank : 'other'}`}>{item.rank}</span> : null}
      {label && <span className="poster-label">{label}</span>}
      <span className="poster-overlay"><span><Icon name="play" size={23} /></span></span>
    </span>
    <strong title={item.title}>{item.title}</strong>
    <span className="poster-caption">{history ? `看到第 ${item.episodeIndex || 1} 集${item.position ? ` · ${timeText(item.position)}` : ''}` : item.heat || (item.tags?.length ? item.tags.slice(0, 2).join(' / ') : '红果短剧')}</span>
  </button>;
}

function Skeleton() {
  return <div className="poster-grid skeleton-grid" aria-label="正在加载" role="status">{Array.from({ length: 6 }, (_, i) => <div className="skeleton" key={i}><div /><span /><span /></div>)}</div>;
}

function Empty({ icon = 'film', title, text, action, onAction, external = false, compact = false }) {
  return <div className={`empty${compact ? ' empty-compact' : ''}`} role={icon === 'cloud' ? 'alert' : undefined}>
    <div className="empty-icon"><Icon name={icon} size={29} /></div>
    <div><h3>{title}</h3><p>{text}</p></div>
    {(action || external) && <div className="empty-actions">{action && <button type="button" className="button secondary small" onClick={onAction}><Icon name="refresh" size={16} />{action}</button>}
      {external && <a className="text-link" href="https://hongguoduanju.com/" target="_blank" rel="noreferrer">打开红果官网 <Icon name="external" size={15} /></a>}</div>}
  </div>;
}

function Pager({ data, page, setPage, label = '页', allowBack = false }) {
  if (!data || (data.totalPages || 0) <= 1 && !data.hasMore && (page <= 1 || !allowBack)) return null;
  const canNext = data.hasMore || data.totalPages > page;
  return <div className="pager"><button type="button" className="button secondary small" disabled={page <= 1} onClick={() => setPage(page - 1)}><Icon name="chevron" className="rotate" size={17} />上一页</button><span>第 {page} {label}{data.totalPages ? ` / 共 ${data.totalPages} ${label}` : ''}</span><button type="button" className="button secondary small" disabled={!canNext} onClick={() => setPage(page + 1)}>下一页<Icon name="chevron" size={17} /></button></div>;
}

function Modal({ children, close, label, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    const focus = () => ref.current?.querySelector('button, a, input, select, video, [tabindex="0"]')?.focus();
    focus();
    const onKey = event => {
      if (event.key === 'Escape') { event.preventDefault(); close(); }
      if (event.key === 'Tab' && ref.current) {
        const nodes = [...ref.current.querySelectorAll('button:not([disabled]), a[href], input, select, video[controls], [tabindex="0"]')].filter(node => node.offsetParent !== null);
        if (!nodes.length) return;
        if (event.shiftKey && document.activeElement === nodes[0]) { event.preventDefault(); nodes.at(-1).focus(); }
        else if (!event.shiftKey && document.activeElement === nodes.at(-1)) { event.preventDefault(); nodes[0].focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = oldOverflow; if (previous?.isConnected) previous.focus(); };
  }, [close]);
  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) close(); }}><div ref={ref} className={`modal ${className}`} role="dialog" aria-modal="true" aria-label={label}>{children}</div></div>;
}

function Detail({ selected, close, favorites, toggleFavorite, history, recordHistory, notify, preferences }) {
  const [active, setActive] = useState(null);
  const [play, setPlay] = useState({ status: 'idle', data: null, error: '' });
  const [episodePage, setEpisodePage] = useState(0);
  const video = useRef(null);
  const request = useRef(null);
  const diagnostic = useRef(null);
  const playGeneration = useRef(0);
  const lastSave = useRef(0);
  const resource = useResource(`detail:${selected.seriesId}`, signal => api(`detail/${selected.seriesId}`, { signal }));
  const item = resource.data ? { ...selected, ...resource.data } : selected;
  const episodes = item.episodes || [];
  const favorite = favorites.some(row => row.seriesId === item.seriesId);
  const prior = preferences.resume ? history.find(row => row.seriesId === item.seriesId) : null;
  useEffect(() => {
    if (!episodes.length) return;
    const initial = episodes.find(row => row.vid === prior?.episodeId) || episodes[0];
    setActive(initial);
    setEpisodePage(Math.floor(Math.max(0, episodes.indexOf(initial)) / 30));
  }, [resource.data?.seriesId]);
  useEffect(() => () => { request.current?.abort(); diagnostic.current?.abort(); playGeneration.current++; }, []);
  useEffect(() => {
    if (play.status === 'ready' && video.current) {
      video.current.playbackRate = preferences.speed;
      if (prior?.episodeId === active?.vid && prior.position && video.current.currentTime < 1) video.current.currentTime = prior.position;
      video.current.play().catch(() => {});
    }
  }, [play.status, play.data?.proxyUrl]);
  useEffect(() => { if (video.current) video.current.playbackRate = preferences.speed; }, [preferences.speed]);
  const playEpisode = async episode => {
    if (!episode) return;
    request.current?.abort(); diagnostic.current?.abort(); playGeneration.current++;
    const controller = new AbortController(); request.current = controller;
    setActive(episode); setPlay({ status: 'loading', data: null, error: '' }); lastSave.current = 0;
    try {
      const data = await api(`playback/${item.seriesId}/${episode.vid}`, { signal: controller.signal });
      if (controller.signal.aborted) return;
      if (data.codec === 'hevc' && !canDecodeHevc()) {
        setPlay({ status: 'error', data: null, error: '这个片源是 H.265（HEVC）编码，当前浏览器无法解码，会出现有声没画面。可以换一集试试，或前往官网观看。' });
        return;
      }
      setPlay({ status: 'ready', data, error: '' });
    } catch (error) {
      if (error.name !== 'AbortError') setPlay({ status: 'error', data: null, error: error.message || '播放暂不可用。' });
    }
  };
  const onVideoError = event => {
    const element = event.currentTarget, plan = play.data, code = element.error?.code, generation = playGeneration.current;
    if (!plan || !element.error) return;
    diagnostic.current?.abort();
    const controller = new AbortController(); diagnostic.current = controller;
    const fallback = code === 3 ? '视频解码失败，当前浏览器可能不支持该片源编码。可重试或前往官网。' : code === 2 ? '视频连接中断，请检查网络后重试。' : '视频暂时无法播放。可重试或前往官网。';
    setPlay(value => ({ ...value, status: 'error', error: fallback }));
    const timer = setTimeout(() => controller.abort(), 5000);
    mediaError(plan, code, controller.signal).then(error => { if (generation === playGeneration.current) setPlay(value => value.status === 'error' ? { ...value, error } : value); }).finally(() => clearTimeout(timer));
  };
  const onTime = () => {
    if (!preferences.resume || !video.current || !active || !Number.isFinite(video.current.currentTime)) return;
    if (Date.now() - lastSave.current < 5000) return;
    lastSave.current = Date.now();
    recordHistory(item, active, video.current.currentTime);
  };
  const next = () => { if (!preferences.autoplay) return; const index = episodes.findIndex(row => row.vid === active?.vid); if (index >= 0 && episodes[index + 1]) playEpisode(episodes[index + 1]); };
  const groups = Math.ceil(episodes.length / 30);
  const playable = typeof play.data?.proxyUrl === 'string' && /^\/api\/media\/[1-9]\d{0,29}\/(?:[1-9]\d{0,29}|v\d+_[A-Za-z0-9_-]{8,128})$/.test(play.data.proxyUrl);
  return <Modal close={close} label={item.title || '剧集详情'} className="detail-modal">
    <button type="button" className="icon-button modal-close" onClick={close} aria-label="关闭详情"><Icon name="close" size={23} /></button>
    <div className="detail-scroll">
      <div className="detail-intro">
        <div className="detail-cover">{item.coverUrl ? <img src={coverProxy(item.coverUrl)} alt="" onError={event => { event.currentTarget.style.display = 'none'; }} /> : <Icon name="film" size={42} />}</div>
        <div className="detail-copy"><div className="eyebrow"><span />红果短剧 · 剧集详情</div><h2>{item.title}</h2>
          <div className="detail-meta">{item.tags?.map(tag => <span key={tag}>{tag}</span>)}{item.episodeCount ? <span>{item.episodeCount} 集</span> : null}{item.episodeLabel && <span>{item.episodeLabel}</span>}</div>
          <p>{item.description || '暂无简介。可前往红果官网查看剧集的更多信息。'}</p>
          <div className="detail-actions"><button type="button" className="button primary" disabled={!episodes.length} onClick={() => playEpisode(active || episodes[0])}><Icon name="play" size={19} />{prior ? '继续观看' : '立即播放'}</button><button type="button" className={`button secondary${favorite ? ' favorited' : ''}`} aria-pressed={favorite} onClick={() => { toggleFavorite(item); notify(favorite ? '已取消追剧' : '已加入我的追剧'); }}><Icon name="heart" size={19} />{favorite ? '已追剧' : '加入追剧'}</button><a href={item.sourceUrl || `https://hongguoduanju.com/detail?series_id=${item.seriesId}`} target="_blank" rel="noreferrer" className="button secondary icon-only" aria-label="在红果官网打开"><Icon name="external" size={19} /></a></div>
        </div>
      </div>
      {play.status !== 'idle' && <div className="player-shell"><div className="player-stage">
        {play.status === 'loading' && <div className="player-message"><span className="spinner" /><p>正在获取可播放片源…</p></div>}
        {play.status === 'error' && <div className="player-message"><Icon name="cloud" size={36} /><h3>暂时无法播放</h3><p>{play.error}</p><button type="button" className="button secondary small" onClick={() => playEpisode(active)}><Icon name="refresh" size={16} />重试</button></div>}
        {play.status === 'ready' && playable && <video ref={video} key={play.data.proxyUrl} src={mediaHref(play.data)} controls playsInline preload="metadata" referrerPolicy="no-referrer" onTimeUpdate={onTime} onPlay={() => recordHistory(item, active, video.current?.currentTime || 0)} onLoadedMetadata={() => { if (video.current) video.current.playbackRate = preferences.speed; if (prior?.episodeId === active?.vid && prior.position && video.current) video.current.currentTime = prior.position; }} onEnded={next} onError={onVideoError} />}
      </div><div className="player-caption"><span><Icon name="play" size={16} />{active ? `第 ${active.index} 集` : '播放'}</span>{play.data?.proxyUrl && <a href={mediaHref(play.data, true)} className="text-link"><Icon name="download" size={17} />下载本集</a>}<a href={item.sourceUrl || `https://hongguoduanju.com/detail?series_id=${item.seriesId}`} target="_blank" rel="noreferrer" className="text-link">在官网查看 <Icon name="external" size={15} /></a></div></div>}
      <section className="episode-section"><header><div><h3>选集 <span>EPISODES</span></h3><p>{resource.loading ? '正在读取分集…' : episodes.length ? `${episodes.length} 集已展示${item.previewOnly ? ' · 官网仅展示部分分集' : ''}` : '暂无可展示的分集'}</p></div>{groups > 1 && <div className="episode-pages">{Array.from({ length: groups }, (_, index) => <button type="button" key={index} aria-pressed={episodePage === index} onClick={() => setEpisodePage(index)}>{index * 30 + 1}–{Math.min((index + 1) * 30, episodes.length)}</button>)}</div>}</header>
        {resource.error && <div className="detail-error"><p>{resource.error}</p><button type="button" className="text-link" onClick={resource.reload}>重试 <Icon name="refresh" size={15} /></button></div>}
        {resource.loading && !episodes.length ? <div className="episode-skeleton"><span /><span /><span /><span /></div> : episodes.length ? <div className="episode-grid">{episodes.slice(episodePage * 30, episodePage * 30 + 30).map(episode => <button type="button" key={episode.vid} className={active?.vid === episode.vid ? 'active' : ''} aria-pressed={active?.vid === episode.vid} onClick={() => playEpisode(episode)}><span>{String(episode.index).padStart(2, '0')}</span>{active?.vid === episode.vid && <Icon name="play" size={13} />}</button>)}</div> : null}
        {item.previewOnly && <p className="episode-note"><Icon name="info" size={16} />{item.appError ? `App 完整分集暂不可用：${item.appError}。` : ''}官网仅公开部分分集；其余分集可重试或前往红果官方应用查看，网页不提供付费解锁。</p>}
      </section>
    </div>
  </Modal>;
}

function About({ close }) {
  return <Modal close={close} label="关于红果短剧网页端" className="about-modal"><button type="button" className="icon-button modal-close" onClick={close} aria-label="关闭关于"><Icon name="close" size={23} /></button><Brand /><h2>好剧，随时开场。</h2><p>这是红果短剧的第三方网页客户端，不是红果官方产品，也未获官方背书。内容与可播放范围以红果上游返回为准，不提供付费分集解锁。</p><p>追剧、观看历史、搜索历史与播放偏好只保存在当前浏览器，不会上传；清理浏览器数据后会丢失。访问密码独立于红果官方账号。网页不接入 IPTV、TVBox 或其他影视来源。</p><div className="about-links"><a className="button primary" href="https://hongguoduanju.com/" target="_blank" rel="noreferrer">前往红果官网 <Icon name="external" size={17} /></a><a className="button secondary" href={REPO} target="_blank" rel="noreferrer"><Icon name="github" size={19} />查看项目</a></div></Modal>;
}

export default function App() {
  const initial = useRef(initialRoute()).current;
  const [view, setView] = useState(initial.view);
  const [query, setQuery] = useState(initial.query || '');
  const [input, setInput] = useState(initial.query || '');
  const [selected, setSelected] = useState(initial.series ? { seriesId: initial.series, title: '剧集详情' } : null);
  const [category, setCategory] = useState('real-drama');
  const [genre, setGenre] = useState('');
  const [sort, setSort] = useState('default');
  const [board, setBoard] = useState('hot-drama');
  const [page, setPage] = useState(1);
  const [rankPage, setRankPage] = useState(1);
  const [searchPage, setSearchPage] = useState(1);
  const [favorites, setFavorites] = useState(() => readStore('favorites'));
  const [history, setHistory] = useState(() => readStore('history'));
  const [searchHistory, setSearchHistory] = useState(() => readStore('search'));
  const [about, setAbout] = useState(false);
  const [sessionInfo, setSessionInfo] = useState({ configured: null, user: null, serviceError: '' });
  const [sessionReady, setSessionReady] = useState(false);
  const [sessionRevision, setSessionRevision] = useState(0);
  const sessionEpoch = useRef(0);
  const [preferences, setPreferences] = useState(() => normalizePreferences(readPreferenceStore(DEFAULT_PREFERENCES)));
  const [heroSlide, setHeroSlide] = useState(0);
  const [toast, setToast] = useState('');
  const searchRef = useRef(null);
  const contentRef = useRef(null);
  const searchCursors = useRef({ keyword: '', pages: {} });
  const catalog = useResource(`catalog:${category}:${genre}:${page}`, signal => api(`catalog?${new URLSearchParams({ category, page, ...(genre ? { genre } : {}) })}`, { signal }), Boolean(sessionInfo.user) && view === 'discover');
  const ranking = useResource(`rank:${view === 'rank' ? board : 'hot-drama'}:${view === 'rank' ? rankPage : 1}`, signal => api(`catalog?${new URLSearchParams({ category: view === 'rank' ? board : 'hot-drama', page: view === 'rank' ? rankPage : 1 })}`, { signal }), Boolean(sessionInfo.user) && (view === 'rank' || view === 'discover'));
  const search = useResource(query ? `search:${query}:${searchPage}` : '', async signal => {
    if (searchCursors.current.keyword !== query) searchCursors.current = { keyword: query, pages: {} };
    const cursor = searchPage > 1 ? searchCursors.current.pages[searchPage - 1] : '';
    const data = await api(`search?${new URLSearchParams({ q: query, page: searchPage, ...(cursor ? { cursor } : {}) })}`, { signal });
    if (searchCursors.current.keyword === query && data?.cursor) searchCursors.current.pages[searchPage] = data.cursor;
    return data;
  }, Boolean(sessionInfo.user) && view === 'search' && Boolean(query));
  const notify = useCallback(message => setToast(message), []);
  const applyUser = useCallback(user => {
    sessionEpoch.current++;
    setSessionInfo(value => ({ ...value, user, configured: true, serviceError: '' }));
  }, []);
  useEffect(() => {
    let live = true, ready = false; const controller = new AbortController(), epoch = sessionEpoch.current; setSessionReady(false);
    const read = path => api(path, { signal: controller.signal, cache: 'no-store' }).then(value => { if (value?.configured !== true) throw new Error(value?.error || '访问服务暂时不可用，请稍后重试。'); return value; });
    const accept = value => {
      if (!live || epoch !== sessionEpoch.current) return; ready = true;
      setSessionInfo(previous => ({ ...previous, ...value, user: value.user === undefined ? previous.user : value.user, serviceError: '' }));
      setSessionReady(true);
    };
    const requests = [read('auth/status').then(accept), read('auth/session').then(accept)];
    Promise.allSettled(requests).then(results => {
      if (!live || ready || epoch !== sessionEpoch.current) return;
      const error = results[0].status === 'rejected' ? results[0].reason : results[1].status === 'rejected' ? results[1].reason : null;
      setSessionInfo(value => ({ ...value, configured: false, serviceError: error?.message || '访问服务暂时不可用，请稍后重试。' })); setSessionReady(true);
    });
    const unauthorized = () => { if (live) { sessionEpoch.current++; setSessionInfo(value => ({ ...value, user: null })); } };
    window.addEventListener('hongguo:unauthorized', unauthorized);
    return () => { live = false; controller.abort(); window.removeEventListener('hongguo:unauthorized', unauthorized); };
  }, [sessionRevision]);
  useEffect(() => { if (!toast) return undefined; const timer = setTimeout(() => setToast(''), 2700); return () => clearTimeout(timer); }, [toast]);
  useEffect(() => { if (!writeStore('favorites', favorites)) notify('浏览器未允许保存，追剧仅在当前会话有效。'); }, [favorites]);
  useEffect(() => { writeStore('history', history); }, [history]);
  useEffect(() => { writeStore('search', searchHistory); }, [searchHistory]);
  useEffect(() => { writeStore('preferences', preferences); }, [preferences]);
  useEffect(() => {
    const keyboard = event => {
      if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName) && !selected && !about) { event.preventDefault(); searchRef.current?.focus(); }
    };
    const route = () => { const next = initialRoute(); setView(next.view); setQuery(next.query || ''); setInput(next.query || ''); setSelected(next.series ? { seriesId: next.series, title: '剧集详情' } : null); };
    window.addEventListener('keydown', keyboard); window.addEventListener('popstate', route); window.addEventListener('hashchange', route);
    return () => { window.removeEventListener('keydown', keyboard); window.removeEventListener('popstate', route); window.removeEventListener('hashchange', route); };
  }, [selected, about]);
  const navigate = id => {
    if (id === 'register') id = 'login';
    setView(id); setSelected(null);
    window.history.pushState(null, '', `${window.location.pathname}#${id}`);
    scrollToTop(contentRef.current);
  };
  useEffect(() => {
    if (sessionInfo.user && view === 'login') navigate('discover');
  }, [sessionInfo.user?.id, view]);
  const authenticated = user => {
    applyUser(user);
    if (selected) return;
    if (view === 'login') navigate('discover');
  };
  const open = item => {
    if (!item?.seriesId || !sessionInfo.user) return;
    setSelected(item);
    window.history.pushState(null, '', `${window.location.pathname}#series/${item.seriesId}`);
  };
  const close = useCallback(() => { setSelected(null); window.history.pushState(null, '', `${window.location.pathname}#${view}${view === 'search' && query ? `?q=${encodeURIComponent(query)}` : ''}`); }, [view, query]);
  const closeAbout = useCallback(() => setAbout(false), []);
  const clearData = key => { if (key === 'history') setHistory([]); if (key === 'favorites') setFavorites([]); if (key === 'search') setSearchHistory([]); };
  const logout = async () => {
    try { await api('auth/logout', { method: 'POST' }); sessionEpoch.current++; searchCursors.current = { keyword: '', pages: {} }; setSearchPage(1); setSessionInfo(value => ({ ...value, user: null })); navigate('login'); notify('已退出登录。'); }
    catch (error) { notify(error.message || '暂时无法退出，请重试。'); }
  };
  const toggleFavorite = item => { const clean = compact(item); if (clean) setFavorites(value => saveFavorite(value, clean)); };
  const recordHistory = (item, episode, position) => setHistory(value => saveHistory(value, item, episode, preferences.resume ? position : 0));
  const submit = async value => {
    if (!sessionInfo.user) { navigate('login'); return; }
    const text = String(value || '').trim();
    if (!text) { navigate('search'); searchRef.current?.focus(); return; }
    setInput(text);
    const id = seriesInput(text);
    if (id) { open({ seriesId: id, title: '剧集详情' }); return; }
    const link = shareLink(text);
    if (link) {
      try { const result = await api(`resolve?${new URLSearchParams({ url: link })}`); if (result.seriesId) { open({ seriesId: result.seriesId, title: '剧集详情' }); return; } }
      catch (error) { notify(error.message || '无法识别该分享链接。'); return; }
    }
    if (text.length > 100) { notify('搜索词不能超过 100 字。'); return; }
    if (searchCursors.current.keyword !== text) searchCursors.current = { keyword: text, pages: {} };
    setQuery(text); setSearchPage(1); setView('search'); setSelected(null);
    window.history.pushState(null, '', `${window.location.pathname}#search?q=${encodeURIComponent(text)}`);
    if (preferences.rememberSearch) setSearchHistory(value => [text, ...value.filter(row => row !== text)].slice(0, 12));
    scrollToTop(contentRef.current);
  };
  const changeCategory = id => { setCategory(id); setGenre(''); setPage(1); setSort('default'); };
  const explore = () => { if (view !== 'discover') navigate('discover'); setTimeout(() => document.getElementById('browse')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); };
  const sorted = data => {
    const items = data?.items || [];
    if (sort === 'default') return items;
    return [...items].sort((a, b) => sort === 'episodes' ? (b.episodeCount || 0) - (a.episodeCount || 0) : (a.episodeCount || 0) - (b.episodeCount || 0));
  };
  const categoryLabel = CATEGORIES.find(item => item.id === category)?.label || '真人剧';
  const activeResource = view === 'rank' ? ranking : view === 'search' ? search : catalog;
  const pageItems = view === 'rank' ? ranking.data?.items || [] : view === 'search' ? search.data?.items || [] : sorted(catalog.data);
  const sectionTitle = view === 'rank' ? '实时热播榜' : view === 'search' ? query ? `“${query}”的搜索结果` : '搜你想看的好剧' : '为你推荐';
  const gated = !sessionInfo.user;
  const displayedView = gated ? 'login' : view;
  return <div className={`app-shell${gated ? ' auth-gated' : ''}`}>
    {!gated && <aside className="sidebar"><button type="button" className="brand-button" onClick={() => navigate('discover')} aria-label="红果短剧首页"><Brand /></button><div className="sidebar-separator" />
      <div className="nav-caption">探索好剧</div><nav aria-label="主导航">{NAV.map(item => <button type="button" key={item.id} className={`nav-item${view === item.id ? ' active' : ''}`} onClick={() => navigate(item.id)} aria-label={item.label} aria-current={view === item.id ? 'page' : undefined}><Icon name={item.icon} size={21} /><span>{item.label}</span>{item.id === 'library' && favorites.length ? <small>{favorites.length}</small> : null}</button>)}</nav>
      <div className="sidebar-bottom"><div className="sidebar-promo"><div className="sidebar-promo-icon"><Icon name="sparkles" size={19} /></div><div><strong>好剧，随时开场。</strong><span>不用安装，打开就看。</span></div></div><button type="button" className={`nav-item about-link${view === 'settings' ? ' active' : ''}`} onClick={() => navigate('settings')} aria-label="设置" aria-current={view === 'settings' ? 'page' : undefined}><Icon name="settings" size={20} /><span>设置</span></button><button type="button" className="nav-item about-link" onClick={() => setAbout(true)}><Icon name="info" size={20} /><span>关于网页端</span><Icon name="external" size={15} /></button><div className="sidebar-footer"><span>红果短剧 · 网页版</span><span>v1.0</span></div></div>
    </aside>}
    <div className="workspace"><header className="topbar"><div className="top-title">{gated ? <div className="login-brand"><Brand /></div> : <button type="button" className="mobile-brand" onClick={() => navigate('discover')} aria-label="红果短剧首页"><Brand compact /></button>}<span className="desktop-title">{TITLES[displayedView]}</span><span className="web-badge"><i />网页版</span></div>{!gated && <><form className="global-search" onSubmit={event => { event.preventDefault(); submit(input); }} role="search"><Icon name="search" size={20} /><input ref={searchRef} type="search" value={input} onChange={event => setInput(event.target.value)} placeholder="搜索短剧 / 粘贴红果链接" aria-label="搜索短剧或粘贴红果链接" maxLength={4096} /><kbd>/</kbd>{input && <button type="button" aria-label="清空搜索" onClick={() => { setInput(''); searchRef.current?.focus(); }}><Icon name="close" size={17} /></button>}</form><button type="button" className="icon-button top-about" onClick={() => setAbout(true)} aria-label="关于网页端"><Icon name="info" size={22} /></button><button type="button" className="icon-button logout-button" onClick={logout} aria-label="退出登录" title="退出登录"><Icon name="logout" size={20} /></button></>}</header>
      <main ref={contentRef} className="main-content" id="main-content">
        {(gated || view === 'login') && <AuthPanel key={displayedView} sessionInfo={{ ...sessionInfo, checking: !sessionReady }} onAuthenticated={authenticated} notify={notify} retrySession={() => setSessionRevision(value => value + 1)} />}
        {!gated && view === 'settings' && <SettingsPanel preferences={preferences} onPreferences={setPreferences} navigate={navigate} notify={notify} clearData={clearData} counts={{ history: history.length, favorites: favorites.length, search: searchHistory.length }} onAbout={() => setAbout(true)} />}
        {!gated && view === 'live' && <LivePage notify={notify} />}
        {!gated && view === 'sources' && <SourcesPage notify={notify} />}
        {!gated && view === 'discover' && <>
          <section className="hero" aria-label="红果短剧网页版"><img src="./hero.jpg" alt="" fetchPriority="high" /><div className="hero-shade" /><div className="hero-content"><div className="hero-kicker"><span><i /></span>红果短剧 <b>·</b> 网页版</div><h1>{HERO[heroSlide].first}<br /><em>{HERO[heroSlide].second}</em></h1><p>{HERO[heroSlide].text}<br className="hero-break" />{HERO[heroSlide].sub}</p><div className="hero-actions"><button type="button" className="button primary" onClick={explore}><Icon name="play" size={21} />开始探索</button><button type="button" className="button hero-secondary" onClick={() => navigate('rank')}><Icon name="flame" size={21} />查看热播榜</button></div><div className="hero-foot"><span><i />无需安装</span><b /> <span>随时继续观看</span></div></div><div className="hero-index"><span>{String(heroSlide + 1).padStart(2, '0')}</span><i /><button type="button" aria-label="下一条推荐语" onClick={() => setHeroSlide(value => (value + 1) % HERO.length)}>03</button></div><div className="hero-caption"><span>SHORT DRAMA</span><span>好故事，正在发生。</span></div></section>
          <div className="category-strip" aria-label="短剧类型">{CATEGORIES.map(item => <button type="button" key={item.id} className={`category-card ${item.color}${category === item.id ? ' selected' : ''}`} aria-pressed={category === item.id} onClick={() => changeCategory(item.id)}><span className="category-icon"><Icon name={item.icon} size={23} /></span><span><strong>{item.label}</strong><small>{item.description}</small></span><Icon name="chevron" size={19} /></button>)}</div>
        </>}
        {!gated && ['discover', 'rank', 'search'].includes(view) && <section className="browse-section" id="browse"><header className="section-heading"><div><div className="heading-kicker">{view === 'rank' ? 'TRENDING NOW' : view === 'search' ? 'FIND YOUR DRAMA' : 'FIND YOUR NEXT FAVORITE'}</div><h2>{view === 'rank' && <Icon name="flame" size={25} />}{sectionTitle}{view === 'discover' && <span className="heading-dot" />}</h2><p>{view === 'rank' ? '看看大家正在追什么，发现下一部好剧。' : view === 'search' ? '按剧名搜索，也可以直接粘贴红果分享链接或剧集 ID。' : '精选短剧，随时开启一段新故事。'}</p></div><div className="section-actions">{view === 'discover' && <><label className="sort-label"><Icon name="list" size={17} /><select aria-label="排序方式" value={sort} onChange={event => setSort(event.target.value)}><option value="default">默认排序</option><option value="episodes">集数从多到少</option><option value="episodes-asc">集数从少到多</option></select><Icon name="down" size={15} /></label><button type="button" className="icon-button refresh" aria-label="刷新推荐" onClick={catalog.reload}><Icon name="refresh" size={20} /></button></>}{view === 'rank' && <button type="button" className="icon-button refresh" aria-label="刷新榜单" onClick={ranking.reload}><Icon name="refresh" size={20} /></button>}</div></header>
          {view === 'discover' && <div className="filter-row"><div className="filter-chips"><button type="button" className={!genre ? 'active' : ''} aria-pressed={!genre} onClick={() => { setGenre(''); setPage(1); }}>全部题材</button>{(catalog.data?.genres || []).slice(0, 8).map(item => <button type="button" key={item.slug} className={genre === item.slug ? 'active' : ''} aria-pressed={genre === item.slug} onClick={() => { setGenre(item.slug); setPage(1); }}>{item.label}</button>)}{!catalog.data?.genres?.length && <span className="filter-note"><span />{categoryLabel} · 来自红果官网</span>}</div><span className="count-note">{catalog.data?.total ? `${catalog.data.total} 部短剧` : '官网实时内容'}</span></div>}
          {view === 'rank' && <div className="filter-row"><div className="filter-chips board-chips">{BOARDS.map(item => <button type="button" key={item.id} className={board === item.id ? 'active' : ''} aria-pressed={board === item.id} onClick={() => { setBoard(item.id); setRankPage(1); }}>{item.label}</button>)}</div><span className="count-note">按官网榜单排序</span></div>}
          {view === 'search' && <><form className="page-search" onSubmit={event => { event.preventDefault(); submit(input); }} role="search"><Icon name="search" size={23} /><input value={input} onChange={event => setInput(event.target.value)} placeholder="输入剧名、分享链接或剧集 ID" aria-label="输入剧名、分享链接或剧集 ID" maxLength={4096} /><button type="submit" className="button primary">搜索 <Icon name="arrow" size={19} /></button></form><div className="search-suggestions"><span>试试搜索</span>{SUGGESTIONS.map(word => <button type="button" key={word} onClick={() => submit(word)}>{word}</button>)}</div>{searchHistory.length > 0 && <div className="search-history"><span><Icon name="history" size={16} />最近搜索</span>{searchHistory.slice(0, 6).map(word => <button type="button" key={word} onClick={() => submit(word)}>{word}</button>)}<button type="button" className="clear-search" aria-label="清空搜索历史" onClick={() => setSearchHistory([])}><Icon name="trash" size={15} /></button></div>}</>}
          {activeResource.loading && !pageItems.length ? <Skeleton /> : activeResource.error && !pageItems.length ? <Empty icon="cloud" title={view === 'search' ? '暂时无法搜索红果官网' : '暂时连接不上红果官网'} text={activeResource.error || '当前网络或官网暂不可用。可以稍后重试，也可以直接前往红果官网。'} action="重新加载" onAction={activeResource.reload} external /> : !pageItems.length ? (view === 'search' && !query ? <Empty icon="search" title="下一部好剧，从搜索开始" text="输入剧名、红果分享链接或数字剧集 ID，也可以点击上方的热门搜索词。" /> : <Empty icon="search" title={view === 'search' ? '没有找到相关短剧' : '这里暂时没有短剧'} text={view === 'search' ? '换个关键词试试，或前往红果官网搜索。' : '可以切换其他分类，或稍后再试。'} action={view === 'search' ? undefined : '重新加载'} onAction={activeResource.reload} external={view === 'search'} />) : <><div className="poster-grid">{pageItems.map(item => <Poster key={item.seriesId} item={item} onOpen={open} />)}</div><Pager data={activeResource.data} page={view === 'rank' ? rankPage : view === 'search' ? searchPage : page} setPage={view === 'rank' ? setRankPage : view === 'search' ? setSearchPage : setPage} allowBack={view === 'search'} /></>}
          {view === 'search' && !pageItems.length && search.data && searchPage > 1 && <Pager data={search.data} page={searchPage} setPage={setSearchPage} allowBack />}
          {activeResource.error && pageItems.length > 0 && <div className="inline-error"><span>{activeResource.error}，仍显示上次内容。</span><button type="button" className="text-link" onClick={activeResource.reload}>重试 <Icon name="refresh" size={15} /></button></div>}
        </section>}
        {!gated && view === 'discover' && ranking.data?.items?.length > 0 && <section className="browse-section ranking-preview"><header className="section-heading"><div><div className="heading-kicker">TRENDING NOW</div><h2><Icon name="flame" size={25} />正在热播<span className="heading-dot" /></h2><p>大家正在追，热度不止。</p></div><button type="button" className="text-link" onClick={() => navigate('rank')}>查看完整榜单 <Icon name="arrow" size={18} /></button></header><div className="poster-grid">{ranking.data.items.slice(0, 6).map(item => <Poster key={item.seriesId} item={item} onOpen={open} />)}</div></section>}
        {!gated && ['library', 'history'].includes(view) && <section className="browse-section personal-section"><header className="section-heading"><div><div className="heading-kicker">{view === 'library' ? 'YOUR COLLECTION' : 'PICK UP WHERE YOU LEFT OFF'}</div><h2><Icon name={view === 'library' ? 'heart' : 'history'} size={25} />{TITLES[view]}<span className="heading-dot" /></h2><p>{view === 'library' ? '喜欢的剧，收藏在这里。仅保存在当前浏览器。' : '继续上次的故事。观看进度仅保存在当前浏览器。'}</p></div>{view === 'history' && history.length > 0 && <button type="button" className="button secondary small" onClick={() => { if (window.confirm('确定清空当前浏览器的观看历史吗？')) { setHistory([]); notify('观看历史已清空'); } }}><Icon name="trash" size={17} />清空历史</button>}</header>{(view === 'library' ? favorites : history).length ? <div className="poster-grid">{(view === 'library' ? favorites : history).map(item => <Poster key={item.seriesId} item={item} onOpen={open} history={view === 'history'} />)}</div> : <Empty icon={view === 'library' ? 'heart' : 'history'} title={view === 'library' ? '还没有追剧' : '还没有观看记录'} text={view === 'library' ? '在剧集详情里点击「加入追剧」，就能在这里找到它。' : '播放一部短剧后，观看进度会自动保存在当前浏览器。'} action="去发现短剧" onAction={() => navigate('discover')} />}</section>}
        {!gated && <footer className="main-footer"><span>红果短剧 <b>·</b> 好故事，随时开场。</span><div><button type="button" onClick={() => setAbout(true)}>关于网页端</button><a href="https://hongguoduanju.com/" target="_blank" rel="noreferrer">红果官网 <Icon name="external" size={13} /></a></div></footer>}
      </main>
      {!gated && (view === 'sources' || view === 'live') && <PageScrollButtons targetRef={contentRef} />}
    </div>
    {!gated && <nav className="mobile-nav" aria-label="移动导航">{NAV.map(item => <button type="button" key={item.id} className={view === item.id ? 'active' : ''} onClick={() => navigate(item.id)} aria-label={item.label} aria-current={view === item.id ? 'page' : undefined}><Icon name={item.icon} size={22} /><span>{item.short}</span></button>)}<button type="button" className={view === 'settings' ? 'active' : ''} onClick={() => navigate('settings')} aria-label="设置" aria-current={view === 'settings' ? 'page' : undefined}><Icon name="settings" size={22} /><span>设置</span></button></nav>}
    {!gated && selected && <Detail key={selected.seriesId} selected={selected} close={close} favorites={favorites} toggleFavorite={toggleFavorite} history={history} recordHistory={recordHistory} notify={notify} preferences={preferences} />}
    {about && <About close={closeAbout} />}
    {toast && <div className="toast" role="status"><Icon name="check" size={19} />{toast}</div>}
  </div>;
}
