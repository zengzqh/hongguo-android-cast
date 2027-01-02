import React, { useEffect, useMemo, useState } from 'react';
import { api } from './api.js';
import { LIVE_PUBLIC, LIVE_PROVINCES } from '../api/live-core.mjs';
import { StreamPlayer } from './media.jsx';
import Icon from './icons.jsx';

const ISP_LABEL = { telecom: '电信', unicom: '联通', mobile: '移动', broadcast: '广电' };
const PROVINCES = [...new Set(LIVE_PROVINCES.map(row => row.province))];

// Live TV: only the built-in sources of the app (public playlists and province/ISP playlists).
// Playlists load through the server proxy; streams play through /api/live/stream.
export default function LivePage({ notify }) {
  const [picked, setPicked] = useState({ id: LIVE_PUBLIC[0].id, name: LIVE_PUBLIC[0].name, url: LIVE_PUBLIC[0].url });
  const [province, setProvince] = useState('北京');
  const [channels, setChannels] = useState([]);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [group, setGroup] = useState('');
  const [keyword, setKeyword] = useState('');
  const [current, setCurrent] = useState(null);

  const ispOptions = useMemo(() => LIVE_PROVINCES.filter(row => row.province === province), [province]);
  const pickedIsp = ispOptions.some(row => row.url === picked.url) ? picked.url : ispOptions[0].url;

  useEffect(() => {
    let alive = true;
    setLoading(true); setError(''); setCurrent(null); setGroup(''); setChannels([]);
    api(`live/m3u?url=${encodeURIComponent(picked.url)}`)
      .then(data => { if (alive) { setChannels(data.channels || []); setTruncated(Boolean(data.truncated)); } })
      .catch(failure => { if (alive) setError(failure.message || '播放列表读取失败'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [picked.url]);

  const groups = useMemo(() => [...new Set(channels.map(row => row.group))], [channels]);
  const visible = useMemo(() => channels.filter(row =>
    (!group || row.group === group) && (!keyword || row.name.toLowerCase().includes(keyword.trim().toLowerCase()))).slice(0, 400), [channels, group, keyword]);
  const activeName = picked.name;

  const chooseProvince = value => {
    setProvince(value);
    const first = LIVE_PROVINCES.find(row => row.province === value);
    if (first) setPicked({ id: first.url, name: first.name, url: first.url });
  };
  const chooseIsp = url => {
    const row = LIVE_PROVINCES.find(item => item.url === url);
    if (row) setPicked({ id: row.url, name: row.name, url: row.url });
  };

  return <section className="browse-section live-section" aria-label="直播">
    <header className="section-heading">
      <div><div className="heading-kicker">LIVE TV</div><h2><Icon name="tv" size={25} />直播</h2><p>使用应用内置的直播源：4 个公共播放列表，以及 31 省各运营商单播列表。视频经本站代理播放。</p></div>
    </header>
    <div className="live-grid">
      <div className="live-panel">
        <p className="count-note">公共直播源</p>
        <ul className="live-sources" aria-label="公共直播源">
          {LIVE_PUBLIC.map(row => <li key={row.id}>
            <button type="button" className={activeName === row.name ? 'active' : ''} onClick={() => setPicked({ id: row.id, name: row.name, url: row.url })} disabled={loading}>{row.name}</button>
          </li>)}
        </ul>
        <p className="count-note">分省运营商单播</p>
        <div className="live-form">
          <label>省份<select value={province} onChange={event => chooseProvince(event.target.value)}>{PROVINCES.map(name => <option key={name} value={name}>{name}</option>)}</select></label>
          <label>运营商<select value={pickedIsp} onChange={event => chooseIsp(event.target.value)}>{ispOptions.map(row => {
            const isp = row.name.replace(row.province, '').replace('单播', '');
            return <option key={row.url} value={row.url}>{isp || ISP_LABEL[row.isp]}</option>;
          })}</select></label>
        </div>
      </div>
      <div className="live-main">
        {current && <div className="live-now"><StreamPlayer url={current.url} label="直播" /><p><Icon name="tv" size={16} />{current.name}<span>{current.group}</span></p></div>}
        {error && <div className="inline-error"><span>{error}</span></div>}
        {loading && <p className="count-note" role="status">正在读取 {activeName}…</p>}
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
        {!loading && !channels.length && !error && <div className="empty empty-compact"><div className="empty-icon"><Icon name="tv" size={26} /></div><div><h3>这个源暂时没有频道</h3><p>可以换一个公共源或其他省份、运营商。</p></div></div>}
      </div>
    </div>
  </section>;
}
