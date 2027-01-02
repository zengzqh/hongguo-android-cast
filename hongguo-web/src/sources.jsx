import React, { useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { readStore, writeStore } from './storage.js';
import { CMS_PRESETS, TVBOX_PRESETS } from '../api/live-core.mjs';
import { StreamPlayer, streamHref } from './media.jsx';
import Icon from './icons.jsx';

const CUSTOM_KEY = 'cms-custom';
const TVBOX_KEY = 'tvbox-configs';
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const TABS = [['builtin', '应用内置源'], ['custom', '自定义接口'], ['tvbox', 'TVBox 配置']];

// Film sources: Apple CMS (maccms) JSON APIs, browsed through the server proxy.
export default function SourcesPage({ notify }) {
  const [tab, setTab] = useState('builtin');
  const [custom, setCustom] = useState(() => readStore(CUSTOM_KEY, []));
  const [source, setSource] = useState(null);
  const saveCustom = next => { setCustom(next); writeStore(CUSTOM_KEY, next); };
  const choose = row => { setSource(row); };
  // Bring the film browser into view after a source is picked (it sits below the tabs).
  useEffect(() => {
    if (source) document.querySelector('.cms-browser')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [source]);

  return <section className="browse-section sources-section" aria-label="影视源">
    <header className="section-heading">
      <div><div className="heading-kicker">FILM SOURCES</div><h2><Icon name="film" size={25} />影视源</h2><p>苹果 CMS 接口的影视源。仅支持 JSON 接口；内容与可用性取决于源站。</p></div>
    </header>
    <div className="filter-chips source-tabs" role="tablist">
      {TABS.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>)}
    </div>
    {tab === 'builtin' && <><p className="count-note">与应用「精选直连仓」相同的 {CMS_PRESETS.length} 个站点，无需添加。</p><ul className="source-list">{CMS_PRESETS.map(row => <li key={row.id}><button type="button" className={source?.api === row.api ? 'active' : ''} onClick={() => choose(row)}><strong>{row.name}</strong><small>应用内置 · 苹果 CMS</small></button></li>)}</ul></>}
    {tab === 'custom' && <CustomSources custom={custom} saveCustom={saveCustom} choose={choose} selected={source} />}
    {tab === 'tvbox' && <TvBoxConfigs choose={choose} saveCustom={saveCustom} custom={custom} notify={notify} />}
    {source && <CmsBrowser key={source.api} source={source} />}
    {!source && tab !== 'tvbox' && <p className="count-note">选择一个影视源开始浏览。</p>}
  </section>;
}

function CustomSources({ custom, saveCustom, choose, selected }) {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const add = event => {
    event.preventDefault();
    const api = address.trim();
    if (!api) return;
    const row = { id: newId(), name: name.trim() || api.replace(/^https?:\/\//, '').slice(0, 24), api };
    saveCustom([row, ...custom].slice(0, 40));
    setName(''); setAddress(''); choose(row);
  };
  return <>
    <form className="live-form source-form" onSubmit={add}>
      <label>名称<input value={name} onChange={event => setName(event.target.value)} maxLength={40} placeholder="例如：某某资源" /></label>
      <label>苹果 CMS 接口<input value={address} onChange={event => setAddress(event.target.value)} maxLength={2048} type="url" required placeholder="https://example.com/api.php/provide/vod/" /></label>
      <button type="submit" className="button primary small"><Icon name="plus" size={16} />添加</button>
    </form>
    {custom.length > 0 ? <ul className="source-list">{custom.map(row => <li key={row.id}>
      <button type="button" className={selected?.api === row.api ? 'active' : ''} onClick={() => choose(row)}><strong>{row.name}</strong><small>{row.api}</small></button>
      <button type="button" className="icon-button small" aria-label={`删除${row.name}`} onClick={() => saveCustom(custom.filter(item => item.id !== row.id))}><Icon name="trash" size={15} /></button>
    </li>)}</ul> : <p className="count-note">还没有自定义接口。</p>}
  </>;
}

function TvBoxConfigs({ choose, saveCustom, custom, notify }) {
  const [configs, setConfigs] = useState(() => readStore(TVBOX_KEY, []));
  const [address, setAddress] = useState('');
  const [active, setActive] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const saveConfigs = next => { setConfigs(next); writeStore(TVBOX_KEY, next); };
  const load = async (url, title) => {
    setLoading(true); setError(''); setActive(title); setData(null);
    try { setData(await api(`tvbox/config?url=${encodeURIComponent(url)}`)); }
    catch (failure) { setError(failure.message || '配置读取失败'); }
    finally { setLoading(false); }
  };
  const sitesOf = list => list.filter(site => site.supported).length;
  const addSite = site => {
    if (custom.some(row => row.api === site.api)) { notify?.('该站点已在自定义接口中'); return; }
    saveCustom([{ id: newId(), name: site.name, api: site.api }, ...custom].slice(0, 40));
    notify?.(`已添加 ${site.name}`);
  };
  const submit = event => {
    event.preventDefault();
    const url = address.trim();
    if (!url) return;
    saveConfigs([{ id: newId(), name: url.replace(/^https?:\/\//, '').slice(0, 24), url }, ...configs].slice(0, 20));
    setAddress('');
    load(url, url);
  };
  return <>
    <p className="count-note">应用内置的 TVBox 内容：</p>
    <ul className="source-list">
      <li><button type="button" className={active === 'builtin_maccms' ? 'active' : ''} onClick={() => setActive('builtin_maccms')}><strong>精选直连仓</strong><small>免 Jar · 20 站优选（与应用一致）</small></button></li>
    </ul>
    {active === 'builtin_maccms' && <ul className="source-list">{CMS_PRESETS.map(row => <li key={row.id}>
      <button type="button" onClick={() => choose(row)}><strong>{row.name}</strong><small>JSON 接口 · 点击浏览</small></button>
      <button type="button" className="button secondary small" onClick={() => addSite({ name: row.name, api: row.api })}>加入自定义</button>
    </li>)}</ul>}
    <ul className="source-list">{TVBOX_PRESETS.map(row => <li key={row.id}>
      <button type="button" className={active === row.url ? 'active' : ''} onClick={() => load(row.url, row.url)} disabled={loading}><strong>{row.name}</strong><small>{row.tag}{row.needsJar ? ' · 仅 JSON 站可用' : ''}</small></button>
    </li>)}</ul>
    <form className="live-form source-form" onSubmit={submit}>
      <label>TVBox 配置地址（JSON）<input value={address} onChange={event => setAddress(event.target.value)} maxLength={2048} type="url" required placeholder="https://example.com/config.json" /></label>
      <button type="submit" className="button primary small" disabled={loading}><Icon name="plus" size={16} />读取配置</button>
    </form>
    {configs.length > 0 && <ul className="source-list">{configs.map(row => <li key={row.id}>
      <button type="button" className={active === row.url ? 'active' : ''} onClick={() => load(row.url, row.url)} disabled={loading}><strong>{row.name}</strong><small>{row.url}</small></button>
      <button type="button" className="icon-button small" aria-label="删除配置" onClick={() => saveConfigs(configs.filter(item => item.id !== row.id))}><Icon name="trash" size={15} /></button>
    </li>)}</ul>}
    {loading && <p className="count-note" role="status">正在读取配置…</p>}
    {error && <div className="inline-error"><span>{error}</span></div>}
    {data && <>
      <p className="count-note">共 {data.total} 个站点，可直接使用 {sitesOf(data.sites)} 个{data.spiderCount ? `；${data.spiderCount} 个需要 JS/Jar 爬虫或 XML 接口，网页端暂不支持` : ''}。</p>
      <ul className="source-list">{data.sites.map(site => <li key={site.key}>
        {site.supported
          ? <><button type="button" onClick={() => choose({ id: site.key, name: site.name, api: site.api })}><strong>{site.name}</strong><small>JSON 接口 · 点击浏览</small></button>
            <button type="button" className="button secondary small" onClick={() => addSite(site)}>加入自定义</button></>
          : <div className="source-disabled"><strong>{site.name}</strong><small>{site.reason}</small></div>}
      </li>)}</ul>
    </>}
  </>;
}

// Browses one Apple CMS source: search or category listing, then episodes and playback.
function CmsBrowser({ source }) {
  const [keyword, setKeyword] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [list, setList] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [playing, setPlaying] = useState(null);
  const [playFailed, setPlayFailed] = useState('');
  const panelRef = useRef(null);
  const flat = detail?.sources?.flatMap(group => group.episodes.map(episode => ({ ...episode, from: group.name }))) || [];
  // The detail panel sits below the poster grid; bring it into view when a poster is opened.
  useEffect(() => {
    if (detail) panelRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [detail]);
  // A line that fails to play moves on to the next episode (at most three automatic switches per pick).
  const onPlayFailed = message => {
    const index = flat.findIndex(item => item.url === playing?.url);
    const next = flat[index + 1];
    if (next && (playing.tries || 0) < 3) { setPlayFailed(''); setPlaying({ ...next, tries: (playing.tries || 0) + 1 }); }
    else setPlayFailed(message);
  };
  const pick = (episode, from) => { setPlayFailed(''); setPlaying({ name: episode.name, url: episode.url, referer: episode.referer || '', from, tries: 0 }); };

  useEffect(() => {
    let alive = true;
    setLoading(true); setError('');
    const params = new URLSearchParams({ api: source.api, pg: String(page) });
    if (category) params.set('t', category);
    if (query) params.set('wd', query);
    api(`cms/list?${params}`).then(data => { if (alive) setList(data); })
      .catch(failure => { if (alive) { setList(null); setError(failure.message || '影视源暂时无法访问'); } })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [source.api, query, category, page]);

  const open = async row => {
    setDetailLoading(true); setPlaying(null); setDetail({ id: row.id, title: row.title, sources: [] });
    try {
      const data = await api(`cms/detail?${new URLSearchParams({ api: source.api, id: row.id })}`);
      setDetail(data);
      const first = data.sources?.[0]?.episodes?.[0];
      setPlayFailed('');
      if (first) setPlaying({ name: first.name, url: first.url, referer: first.referer || '', from: data.sources[0].name, tries: 0 });
    } catch (failure) { setDetail({ id: row.id, title: row.title, sources: [], error: failure.message }); }
    finally { setDetailLoading(false); }
  };

  return <div className="cms-browser">
    <form className="page-search" onSubmit={event => { event.preventDefault(); setPage(1); setQuery(keyword.trim()); }} role="search">
      <Icon name="search" size={21} />
      <input value={keyword} onChange={event => setKeyword(event.target.value)} placeholder={`在 ${source.name} 中搜索`} aria-label="搜索影视" maxLength={80} />
      <button type="submit" className="button primary small">搜索</button>
    </form>
    {list?.categories?.length > 0 && <div className="filter-chips">
      <button type="button" className={!category ? 'active' : ''} aria-pressed={!category} onClick={() => { setCategory(''); setPage(1); }}>全部</button>
      {list.categories.slice(0, 12).map(item => <button type="button" key={item.id} className={category === item.id ? 'active' : ''} aria-pressed={category === item.id} onClick={() => { setCategory(item.id); setPage(1); }}>{item.name}</button>)}
    </div>}
    {loading && <p className="count-note" role="status">正在读取 {source.name}…</p>}
    {error && <div className="inline-error"><span>{error}</span></div>}
    {list && !loading && !list.items.length && <p className="count-note">没有找到相关影片。</p>}
    {list?.items?.length > 0 && <div className="poster-grid">{list.items.map(row => <button type="button" key={row.id} className="poster" onClick={() => open(row)} aria-label={`打开${row.title}`}>
      <span className="poster-art">{row.cover ? <img src={streamHref(row.cover)} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none'; }} /> : <span className="poster-placeholder"><Icon name="film" size={32} /><span>暂无封面</span></span>}
        {row.remarks && <span className="poster-label">{row.remarks}</span>}</span>
      <strong title={row.title}>{row.title}</strong>
      <span className="poster-caption">{[row.category, row.year].filter(Boolean).join(' · ') || '影视'}</span>
    </button>)}</div>}
    {list && list.pageCount > 1 && <div className="pager">
      <button type="button" className="button secondary small" disabled={page <= 1} onClick={() => setPage(page - 1)}>上一页</button>
      <span>第 {page} 页 / 共 {list.pageCount} 页</span>
      <button type="button" className="button secondary small" disabled={page >= list.pageCount} onClick={() => setPage(page + 1)}>下一页</button>
    </div>}
    {detail && <div className="cms-detail" ref={panelRef}>
      <header><h3>{detail.title}</h3>{detail.remarks && <span>{detail.remarks}</span>}</header>
      {detailLoading && <p className="count-note" role="status">正在读取分集…</p>}
      {detail.error && <div className="inline-error"><span>{detail.error}</span></div>}
      {detail.description && <p className="cms-desc">{detail.description}</p>}
      {playing && <><StreamPlayer url={playing.url} referer={playing.referer} label="影片" onFatal={onPlayFailed} /><p className="count-note">{playing.from} · {playing.name}{playing.tries ? '（已自动切换到下一集）' : ''}</p></>}
      {playFailed && <div className="inline-error" role="alert"><span>{playFailed}</span></div>}
      {detail.sources?.map(group => <div className="cms-group" key={group.name}>
        <h4>{group.name}</h4>
        <div className="episode-grid">{group.episodes.map((episode, index) => <button type="button" key={`${episode.url}-${index}`} className={playing?.url === episode.url ? 'active' : ''} onClick={() => pick(episode, group.name)}>{episode.name}</button>)}</div>
      </div>)}
      {!detailLoading && !detail.error && !detail.sources?.length && <p className="count-note">该影片没有可播放的分集。</p>}
    </div>}
  </div>;
}
