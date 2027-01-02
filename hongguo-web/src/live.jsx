import React, { useMemo, useState } from 'react';
import { api } from './api.js';
import { readStore, writeStore } from './storage.js';
import { parseM3u } from '../api/live-core.mjs';
import { StreamPlayer } from './media.jsx';
import Icon from './icons.jsx';

const SOURCES_KEY = 'live-sources';
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

// Live TV: M3U playlists loaded through the server proxy, or pasted directly.
export default function LivePage({ notify }) {
  const [sources, setSources] = useState(() => readStore(SOURCES_KEY, []));
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [paste, setPaste] = useState('');
  const [channels, setChannels] = useState([]);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [group, setGroup] = useState('');
  const [keyword, setKeyword] = useState('');
  const [current, setCurrent] = useState(null);
  const [activeName, setActiveName] = useState('');

  const save = next => { setSources(next); writeStore(SOURCES_KEY, next); };
  const load = async (url, title) => {
    setLoading(true); setError(''); setCurrent(null); setGroup(''); setActiveName(title);
    try {
      const data = await api(`live/m3u?url=${encodeURIComponent(url)}`);
      setChannels(data.channels || []); setTruncated(Boolean(data.truncated));
    } catch (failure) {
      setChannels([]); setError(failure.message || '播放列表读取失败');
    } finally { setLoading(false); }
  };
  const addSource = event => {
    event.preventDefault();
    const url = address.trim();
    if (!url) return;
    const title = name.trim() || url.replace(/^https?:\/\//, '').slice(0, 24);
    save([{ id: newId(), name: title, url }, ...sources].slice(0, 30));
    setName(''); setAddress('');
    load(url, title);
  };
  const usePaste = () => {
    const parsed = parseM3u(paste);
    setCurrent(null); setGroup(''); setError(''); setActiveName('粘贴的播放列表');
    setChannels(parsed.channels); setTruncated(parsed.truncated);
    if (!parsed.channels.length) setError('没有识别到可播放的频道，请确认内容是 M3U 播放列表，且地址为公网 http(s)。');
  };

  const groups = useMemo(() => [...new Set(channels.map(row => row.group))], [channels]);
  const visible = useMemo(() => channels.filter(row =>
    (!group || row.group === group) && (!keyword || row.name.toLowerCase().includes(keyword.trim().toLowerCase()))).slice(0, 400), [channels, group, keyword]);

  return <section className="browse-section live-section" aria-label="直播">
    <header className="section-heading">
      <div><div className="heading-kicker">LIVE TV</div><h2><Icon name="tv" size={25} />直播</h2><p>导入 M3U 播放列表，或直接粘贴。地址需为公网 http(s)，视频经本站代理播放。</p></div>
    </header>
    <div className="live-grid">
      <div className="live-panel">
        <form className="live-form" onSubmit={addSource}>
          <label>名称<input value={name} onChange={event => setName(event.target.value)} maxLength={40} placeholder="例如：我的直播源" /></label>
          <label>M3U 地址<input value={address} onChange={event => setAddress(event.target.value)} maxLength={2048} placeholder="https://example.com/live.m3u" type="url" required /></label>
          <button type="submit" className="button primary small" disabled={loading}><Icon name="plus" size={16} />保存并加载</button>
        </form>
        <details className="live-paste">
          <summary>粘贴 M3U 内容</summary>
          <textarea value={paste} onChange={event => setPaste(event.target.value)} rows={6} maxLength={400000} placeholder="#EXTM3U&#10;#EXTINF:-1 group-title=&quot;央视&quot;,CCTV-1&#10;https://…/cctv1.m3u8" />
          <button type="button" className="button secondary small" onClick={usePaste} disabled={!paste.trim()}>解析粘贴内容</button>
        </details>
        {sources.length > 0 && <ul className="live-sources" aria-label="已保存的直播源">
          {sources.map(row => <li key={row.id}>
            <button type="button" className={activeName === row.name ? 'active' : ''} onClick={() => load(row.url, row.name)} disabled={loading}>{row.name}</button>
            <button type="button" className="icon-button small" aria-label={`删除${row.name}`} onClick={() => save(sources.filter(item => item.id !== row.id))}><Icon name="trash" size={15} /></button>
          </li>)}
        </ul>}
      </div>
      <div className="live-main">
        {current && <div className="live-now"><StreamPlayer url={current.url} label="直播" /><p><Icon name="tv" size={16} />{current.name}<span>{current.group}</span></p></div>}
        {error && <div className="inline-error"><span>{error}</span></div>}
        {loading && <p className="count-note" role="status">正在读取播放列表…</p>}
        {!loading && channels.length > 0 && <>
          <div className="live-tools">
            <div className="filter-chips">
              <button type="button" className={!group ? 'active' : ''} aria-pressed={!group} onClick={() => setGroup('')}>全部（{channels.length}）</button>
              {groups.slice(0, 20).map(item => <button type="button" key={item} className={group === item ? 'active' : ''} aria-pressed={group === item} onClick={() => setGroup(item)}>{item}</button>)}
            </div>
            <input className="live-search" value={keyword} onChange={event => setKeyword(event.target.value)} placeholder="搜索频道" aria-label="搜索频道" />
          </div>
          {truncated && <p className="count-note">播放列表较长，仅显示前 {channels.length} 个频道。</p>}
          <ul className="channel-list">
            {visible.map((row, index) => <li key={`${row.url}-${index}`}>
              <button type="button" className={current?.url === row.url ? 'active' : ''} onClick={() => setCurrent(row)}>
                {row.logo ? <img src={row.logo} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="channel-logo"><Icon name="tv" size={18} /></span>}
                <span><strong>{row.name}</strong><small>{row.group}</small></span>
              </button>
            </li>)}
          </ul>
        </>}
        {!loading && !channels.length && !error && <div className="empty empty-compact"><div className="empty-icon"><Icon name="tv" size={26} /></div><div><h3>还没有直播频道</h3><p>在左侧添加 M3U 地址，或粘贴播放列表内容。</p></div></div>}
      </div>
    </div>
  </section>;
}
