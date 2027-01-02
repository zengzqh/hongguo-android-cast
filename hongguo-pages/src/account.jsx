import React, { useState } from 'react';
import Icon from './icons.jsx';
import { api } from './api.js';
import { SPEEDS } from './preferences.js';
import PlaybackSettings from './playback-settings.jsx';

export function AccountHeading({ icon, kicker, title, description }) {
  return <header className="section-heading account-heading"><div><div className="heading-kicker">{kicker}</div><h2><Icon name={icon} size={25} />{title}<span className="heading-dot" /></h2><p>{description}</p></div></header>;
}

function PasswordInput({ value, setValue }) {
  const [visible, setVisible] = useState(false);
  return <label className="account-field" htmlFor="auth-password"><span>访问密码</span><span className="account-password"><input id="auth-password" type={visible ? 'text' : 'password'} value={value} onChange={event => setValue(event.target.value)} autoComplete="current-password" placeholder="请输入访问密码" maxLength={256} required /><button type="button" aria-label={visible ? '隐藏密码' : '显示密码'} aria-pressed={visible} onClick={() => setVisible(value => !value)}><Icon name={visible ? 'eyeOff' : 'eye'} size={19} /></button></span></label>;
}

export function AuthPanel({ sessionInfo, onAuthenticated, notify, retrySession }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async event => {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      const result = await api('auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) });
      setPassword('');
      onAuthenticated(result.user);
      notify('登录成功，欢迎回来。');
    } catch (error) { setError(error.message || '暂时无法登录，请重试。'); }
    finally { setBusy(false); }
  };
  return <section className="account-page auth-page" aria-label="访问登录">
    <AccountHeading icon="lock" kicker="YOUR DRAMA, YOUR SPACE" title="欢迎回来" description="输入访问密码，开启你的好故事。" />
    <div className="auth-layout"><div className="account-card auth-card">
      <div className="auth-card-heading"><span className="account-emblem"><Icon name="lock" size={24} /></span><div><h3>输入密码进入</h3><p>无需账号，登录后即可浏览与观看短剧。</p></div></div>
      {sessionInfo.configured === false && <div className="account-note account-warning" role="status"><Icon name="info" size={19} /><span>{sessionInfo.serviceError || '访问服务尚未配置或暂不可用，请稍后重试。'}</span><button type="button" className="text-link" onClick={retrySession} disabled={sessionInfo.checking}>重新检查</button></div>}
      <form className="account-form" onSubmit={submit}>
        <PasswordInput value={password} setValue={setPassword} />
        {error && <p className="account-error" role="alert"><Icon name="info" size={17} />{error}</p>}
        <button type="submit" className="button primary account-submit" disabled={busy || sessionInfo.checking || sessionInfo.configured === false}><Icon name="arrow" size={19} />{busy ? '正在进入…' : '进入短剧'}</button>
      </form>
    </div></div>
  </section>;
}

function Toggle({ label, description, checked, onChange }) {
  return <div className="setting-row"><div><strong>{label}</strong><p>{description}</p></div><button type="button" className="setting-switch" role="switch" aria-label={label} aria-checked={checked} onClick={() => onChange(!checked)}><span />{checked ? '开启' : '关闭'}</button></div>;
}

export function SettingsPanel({ preferences, onPreferences, navigate, notify, clearData, counts, onAbout }) {
  const changePreference = (key, value) => onPreferences({ ...preferences, [key]: value });
  const clear = (key, label) => { if (window.confirm(`确定清空当前浏览器的${label}吗？此操作不可撤销。`)) { clearData(key); notify(`${label}已清空。`); } };
  return <section className="account-page settings-page" aria-label="应用设置"><AccountHeading icon="settings" kicker="MAKE IT YOURS" title="设置" description="播放与本地数据，按你的习惯调整。" />
    <div className="settings-grid">
      <div className="account-card settings-card"><div className="card-heading"><span className="account-emblem"><Icon name="play" size={22} /></span><div><h3>播放设置</h3><p>仅保存在当前浏览器。</p></div></div><Toggle label="自动连播" description="当前集结束后，自动播放本剧下一集。" checked={preferences.autoplay} onChange={value => changePreference('autoplay', value)} /><Toggle label="记住播放进度" description="重新打开同一剧时，从上次位置继续。" checked={preferences.resume} onChange={value => changePreference('resume', value)} /><div className="setting-row"><div><strong>播放倍速</strong><p>适用于网页播放器，部分浏览器可能限制倍速。</p></div><select aria-label="播放倍速" value={preferences.speed} onChange={event => changePreference('speed', Number(event.target.value))}>{SPEEDS.map(speed => <option value={speed} key={speed}>{speed}×</option>)}</select></div></div>
      <div className="account-card settings-card"><div className="card-heading"><span className="account-emblem"><Icon name="history" size={22} /></span><div><h3>本地数据</h3><p>数据仅保存在当前浏览器，不会上传。</p></div></div><Toggle label="记住搜索历史" description="关闭后不再保存新的搜索词。" checked={preferences.rememberSearch} onChange={value => changePreference('rememberSearch', value)} />{[{ key: 'history', label: '观看历史', count: counts.history }, { key: 'favorites', label: '追剧收藏', count: counts.favorites }, { key: 'search', label: '搜索历史', count: counts.search }].map(item => <div className="setting-row" key={item.key}><div><strong>{item.label}</strong><p>{item.count} 条本地记录</p></div><button type="button" className="button secondary small" disabled={!item.count} onClick={() => clear(item.key, item.label)}><Icon name="trash" size={15} />清空</button></div>)}</div>
      <PlaybackSettings notify={notify} />
      <div className="account-card settings-card settings-wide"><div className="card-heading"><span className="account-emblem"><Icon name="info" size={22} /></span><div><h3>网页与 Android 设置说明</h3><p>网页保留适合浏览器的设置；Android 原生功能不在网页端提供。</p></div></div><p className="setting-description">网页提供独立的匿名播放身份重置与线路配置；不提供 Android 原生投屏、电视配对、后台下载、息屏听剧、IPTV、TVBox 或外部影视源设置，也不使用红果官方账号或其云同步。</p><div className="account-actions"><button type="button" className="button secondary small" onClick={onAbout}><Icon name="info" size={16} />关于网页端</button><button type="button" className="button secondary small" onClick={() => navigate('discover')}><Icon name="compass" size={16} />返回发现</button></div></div>
    </div>
  </section>;
}
