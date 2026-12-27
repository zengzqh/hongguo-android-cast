import React, { useEffect, useState } from 'react';
import Icon from './icons.jsx';
import { api } from './api.js';

const date = value => value ? new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' }).format(value) : '';
const routeName = value => ({ player_v1_device: '播放器 · 真机', preload_device: '预加载 · 真机', preload_backup: '预加载 · 备用', video_tab_device: '视频页 · 真机', video_tab_alt: '视频页 · 备用', preload_primary: '预加载 · 主线', player_v1: '播放器', video_tab: '视频页' }[value] || value);

export default function PlaybackSettings({ notify }) {
  const [identity, setIdentity] = useState(null);
  const [config, setConfig] = useState(null);
  const [identityBusy, setIdentityBusy] = useState(false);
  const [configBusy, setConfigBusy] = useState(false);
  const [identityError, setIdentityError] = useState('');
  const [configError, setConfigError] = useState('');
  const [configMessage, setConfigMessage] = useState('');
  useEffect(() => {
    let live = true;
    api('playback/identity').then(value => { if (live) setIdentity(value); }).catch(error => { if (live) setIdentityError(error.message); });
    api('playback/config').then(value => { if (live) setConfig(value); }).catch(error => { if (live) setConfigError(error.message); });
    return () => { live = false; };
  }, []);
  const reset = async () => {
    if (identityBusy) return;
    if (!window.confirm('确定重置当前网页账号的匿名播放身份？下次播放将重新登记；不会清除收藏或观看历史。')) return;
    setIdentityBusy(true); setIdentityError('');
    try { const value = await api('playback/identity', { method: 'DELETE' }); setIdentity(value.identity); notify(value.reset ? '播放身份已重置，下次播放将注册全新匿名身份。' : '当前没有已保存的播放身份，下次播放将注册全新匿名身份。'); }
    catch (error) { setIdentityError(error.message); }
    finally { setIdentityBusy(false); }
  };
  const refresh = async () => {
    if (configBusy) return;
    setConfigBusy(true); setConfigError(''); setConfigMessage('');
    try { const value = await api('playback/config', { method: 'POST' }); setConfig(value); setConfigMessage(value.message || '播放线路配置已更新。'); if (value.error) setConfigError(value.error); notify(value.message || '播放线路配置已更新。'); }
    catch (error) { setConfigError(error.message); }
    finally { setConfigBusy(false); }
  };
  return <>
    <div className="account-card settings-card" aria-label="播放身份"><div className="card-heading"><span className="account-emblem"><Icon name="shield" size={22} /></span><div><h3>播放身份</h3><p>取源异常时可重置当前网页账号的匿名身份。</p></div></div>
      <p className="setting-description">下次播放将重新登记全新匿名设备；不会清除收藏、观看历史或网页账号。此身份独立于红果官方账号。</p>
      <p className="setting-description playback-status" role="status">{identity ? identity.registered ? `已登记${identity.lastUsedAt ? ` · 最近使用 ${date(identity.lastUsedAt)}` : ''}` : '尚未登记 · 下次播放自动登记' : identityError ? '暂未读取' : '读取中…'}</p>
      <div className="account-actions"><button type="button" className="button secondary" disabled={identityBusy} onClick={reset}><Icon name="refresh" size={17} />{identityBusy ? '重置中…' : '重置播放身份'}</button></div>{identityError && <p className="account-error" role="alert">{identityError}</p>}
    </div>
    <div className="account-card settings-card" aria-label="播放线路配置"><div className="card-heading"><span className="account-emblem"><Icon name="tv" size={22} /></span><div><h3>播放线路配置</h3><p>红果上游接口变动时，可一键拉取最新线路与签名配置。</p></div></div>
      <p className="setting-description playback-status" role="status">{config ? `${config.summary || '内置默认'} · ${config.source === 'remote' ? '远程热切' : '内置默认'}${config.updatedAt ? ` · 规则 ${config.updatedAt.replace('T', ' ').replace('Z', ' UTC')}` : ''}` : configError ? '暂未读取' : '读取中…'}</p>
      {config?.order?.length > 0 && <details className="playback-routes"><summary>查看 {config.routeCount || config.order.length} 条线路</summary><ol>{config.order.map((route, index) => <li key={route}><span>{index + 1}</span>{routeName(route)}<code>{route}</code></li>)}</ol></details>}
      {configMessage && <p className="setting-description playback-message">{configMessage}</p>}{configError && <p className="account-error" role="alert">{configError}</p>}
      <div className="account-actions"><button type="button" className="button secondary" disabled={configBusy} onClick={refresh}><Icon name="refresh" size={17} />{configBusy ? '更新中…' : '更新线路配置'}</button></div>
    </div>
  </>;
}
