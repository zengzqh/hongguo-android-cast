import React, { useEffect, useRef, useState } from 'react';
import Icon from './icons.jsx';
import { api } from './api.js';
import { SPEEDS } from './preferences.js';
import PlaybackSettings from './playback-settings.jsx';

export function AccountHeading({ icon, kicker, title, description, children }) {
  return <header className="section-heading account-heading"><div><div className="heading-kicker">{kicker}</div><h2><Icon name={icon} size={25} />{title}<span className="heading-dot" /></h2><p>{description}</p></div>{children}</header>;
}

function PasswordInput({ id, label, value, setValue, autoComplete = 'current-password', placeholder = '请输入密码', minLength = 8 }) {
  const [visible, setVisible] = useState(false);
  return <label className="account-field" htmlFor={id}><span>{label}</span><span className="account-password"><input id={id} type={visible ? 'text' : 'password'} value={value} onChange={event => setValue(event.target.value)} autoComplete={autoComplete} placeholder={placeholder} minLength={minLength} maxLength={128} required /><button type="button" aria-label={visible ? `隐藏${label}` : `显示${label}`} onClick={() => setVisible(value => !value)}><Icon name={visible ? 'eyeOff' : 'eye'} size={19} /></button></span></label>;
}

function FormError({ message }) { return message ? <p className="account-error" role="alert"><Icon name="info" size={17} />{message}</p> : null; }

export function AuthPanel({ mode, sessionInfo, navigate, onAuthenticated, notify, retrySession }) {
  const registration = mode === 'register';
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async event => {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      const result = await api(`auth/${registration ? 'register' : 'login'}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, ...(registration ? { name, ...(setupToken ? { setupToken } : {}) } : {}) }) });
      onAuthenticated(result.user);
      notify(registration ? '账号创建成功，欢迎来到红果短剧。' : '登录成功，欢迎回来。');
    } catch (error) { setError(error.message || '暂时无法完成操作。'); }
    finally { setBusy(false); }
  };
  return <section className="account-page auth-page" aria-label={registration ? '注册账号' : '登录账号'}>
    <AccountHeading icon={registration ? 'user' : 'lock'} kicker="YOUR DRAMA, YOUR SPACE" title={registration ? '创建你的账号' : '欢迎回来'} description={registration ? '注册网页端账号，管理个人资料与播放偏好。' : '登录红果短剧网页端，继续你的好故事。'} />
    <div className="auth-layout"><div className="account-card auth-card"><div className="account-tabs"><button type="button" aria-pressed={!registration} onClick={() => navigate('login')}>登录</button><button type="button" aria-pressed={registration} onClick={() => navigate('register')}>注册账号</button></div>
      <div className="auth-card-heading"><span className="account-emblem"><Icon name={registration ? 'user' : 'lock'} size={24} /></span><div><h3>{registration ? '开始你的追剧旅程' : '登录你的账号'}</h3><p>{registration ? '一个账号，管理你的网页端偏好。' : '使用注册邮箱与密码登录。'}</p></div></div>
      {sessionInfo.configured === false && <div className="account-note account-warning" role="status"><Icon name="info" size={19} /><span>{sessionInfo.serviceError || '账号服务尚未配置或暂不可用，请稍后重试。'}</span><button type="button" className="text-link" onClick={retrySession} disabled={sessionInfo.checking}>重新检查</button></div>}
      <form className="account-form" onSubmit={submit}>
        <label className="account-field" htmlFor="auth-email"><span>邮箱地址</span><input id="auth-email" type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="name@example.com" autoComplete="email" maxLength={254} required /></label>
        {registration && <label className="account-field" htmlFor="auth-name"><span>昵称 <small>选填</small></span><input id="auth-name" value={name} onChange={event => setName(event.target.value)} placeholder="怎么称呼你？" autoComplete="nickname" maxLength={32} /></label>}
        <PasswordInput id="auth-password" label="密码" value={password} setValue={setPassword} autoComplete={registration ? 'new-password' : 'current-password'} placeholder={registration ? '至少 8 个字符' : '请输入密码'} />
        {registration && sessionInfo.setupRequired && sessionInfo.setupConfigured && <details className="setup-details"><summary><Icon name="shield" size={16} />初始化首位管理员（仅部署者）</summary><label className="account-field" htmlFor="auth-setup"><span>管理员初始化密钥</span><input id="auth-setup" type="password" value={setupToken} onChange={event => setSetupToken(event.target.value)} placeholder="仅管理员初始化时填写" autoComplete="off" /></label><p>普通用户不需要填写此项。有效密钥仅可用于创建首位管理员。</p></details>}
        {registration && sessionInfo.setupRequired && sessionInfo.setupConfigured === false && <p className="account-inline-note">普通账号可注册。首位管理员需部署者先配置初始化密钥。</p>}
        <FormError message={error} />
        <button type="submit" className="button primary account-submit" disabled={busy || sessionInfo.checking || sessionInfo.configured === false}><Icon name={registration ? 'user' : 'arrow'} size={19} />{busy ? '处理中…' : registration ? '创建账号' : '登录'}</button>
      </form>
      <p className="auth-switch">{registration ? '已经有账号？' : '还没有账号？'} <button type="button" className="text-link" onClick={() => navigate(registration ? 'login' : 'register')}>{registration ? '去登录' : '立即注册'} <Icon name="chevron" size={14} /></button></p>
    </div><aside className="account-card auth-aside"><div className="account-feature-icon"><Icon name="sparkles" size={29} /></div><span className="heading-kicker">GOOD STORIES. YOUR WAY.</span><h3>好剧随时开场，<br /><em>偏好由你决定。</em></h3><p>网页登录账号独立于红果官方账号，不会读取你的红果账号 Cookie，也不会解锁付费分集。</p><ul><li><Icon name="check" size={17} />跨设备保留网页播放偏好</li><li><Icon name="check" size={17} />管理昵称与账号密码</li><li><Icon name="check" size={17} />登录后浏览与观看短剧</li></ul><button type="button" className="text-link" onClick={() => navigate('register')}>还没有账号？立即注册 <Icon name="arrow" size={17} /></button></aside></div>
  </section>;
}

function Toggle({ label, description, checked, onChange, disabled }) {
  return <div className="setting-row"><div><strong>{label}</strong><p>{description}</p></div><button type="button" className="setting-switch" role="switch" aria-label={label} aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}><span />{checked ? '开启' : '关闭'}</button></div>;
}

export function SettingsPanel({ user, sessionInfo, preferences, onPreferences, onUser, navigate, notify, clearData, counts, onAbout }) {
  const [name, setName] = useState(user?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [preferenceBusy, setPreferenceBusy] = useState(false);
  useEffect(() => setName(user?.name || ''), [user?.name]);
  const saveProfile = async event => { event.preventDefault(); setProfileBusy(true); setProfileError(''); try { const result = await api('account/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) }); onUser(result.user); notify('昵称已保存。'); } catch (error) { setProfileError(error.message); } finally { setProfileBusy(false); } };
  const savePassword = async event => { event.preventDefault(); setPasswordError(''); if (newPassword !== confirmPassword) { setPasswordError('两次输入的新密码不一致。'); return; } setPasswordBusy(true); try { const result = await api('account/password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword, newPassword }) }); onUser(result.user); setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); notify('密码已更新，其他设备已退出。'); } catch (error) { setPasswordError(error.message); } finally { setPasswordBusy(false); } };
  const changePreference = async (key, value) => { if (preferenceBusy) return; const next = { ...preferences, [key]: value }; onPreferences(next); if (user) { setPreferenceBusy(true); try { const result = await api('account/preferences', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ [key]: value }) }); onUser(result.user); } catch (error) { notify(error.message || '暂时无法同步偏好。'); } finally { setPreferenceBusy(false); } } };
  const clear = (key, label) => { if (window.confirm(`确定清空当前浏览器的${label}吗？此操作不可撤销。`)) { clearData(key); notify(`${label}已清空。`); } };
  return <section className="account-page settings-page" aria-label="应用设置"><AccountHeading icon="settings" kicker="MAKE IT YOURS" title="设置" description="账号、播放与本地数据，按你的习惯调整。"><button type="button" className="button secondary small" onClick={() => navigate(user?.role === 'admin' ? 'admin' : 'login')}><Icon name={user?.role === 'admin' ? 'shield' : 'user'} size={17} />{user?.role === 'admin' ? '管理后台' : '登录 / 注册'}</button></AccountHeading>
    <div className="settings-grid"><div className="account-card settings-card"><div className="card-heading"><span className="account-emblem"><Icon name="user" size={22} /></span><div><h3>账号资料</h3><p>{user ? '网页端独立账号，不是红果官方账号。' : '登录后可以管理昵称、密码与账号偏好。'}</p></div></div>
      {user ? <><div className="account-identity"><span className="account-avatar">{user.name?.slice(0, 1).toUpperCase() || 'H'}</span><div><strong>{user.name}</strong><span>{user.email}</span></div><span className={`account-badge ${user.role === 'admin' ? 'admin' : ''}`}>{user.role === 'admin' ? '管理员' : '普通用户'}</span></div><form className="account-form" onSubmit={saveProfile}><label className="account-field" htmlFor="profile-name"><span>昵称</span><input id="profile-name" value={name} onChange={event => setName(event.target.value)} maxLength={32} required /></label><FormError message={profileError} /><button type="submit" className="button secondary" disabled={profileBusy || name.trim() === user.name}>{profileBusy ? '保存中…' : '保存资料'}</button></form></> : <><p className="setting-description">登录后可浏览短剧，并跨设备保留播放偏好。</p><div className="account-actions"><button type="button" className="button primary" onClick={() => navigate('login')}>登录</button><button type="button" className="button secondary" onClick={() => navigate('register')}>注册账号</button></div>{sessionInfo.configured === false && <p className="account-inline-note">账号服务未配置；登录后才能浏览与观看。</p>}</>}
    </div><div className="account-card settings-card"><div className="card-heading"><span className="account-emblem"><Icon name="play" size={22} /></span><div><h3>播放设置</h3><p>{user ? '登录后自动同步到你的网页账号。' : '仅保存在当前浏览器。'}</p></div></div><Toggle label="自动连播" description="当前集结束后，自动播放本剧下一集。" checked={preferences.autoplay} disabled={preferenceBusy} onChange={value => changePreference('autoplay', value)} /><Toggle label="记住播放进度" description="重新打开同一剧时，从上次位置继续。" checked={preferences.resume} disabled={preferenceBusy} onChange={value => changePreference('resume', value)} /><div className="setting-row"><div><strong>播放倍速</strong><p>适用于网页播放器，部分浏览器可能限制倍速。</p></div><select aria-label="播放倍速" value={preferences.speed} disabled={preferenceBusy} onChange={event => changePreference('speed', Number(event.target.value))}>{SPEEDS.map(speed => <option value={speed} key={speed}>{speed}×</option>)}</select></div></div>
    <div className="account-card settings-card"><div className="card-heading"><span className="account-emblem"><Icon name="history" size={22} /></span><div><h3>本地数据</h3><p>数据仅保存在当前浏览器，不会上传。</p></div></div><Toggle label="记住搜索历史" description="关闭后不再保存新的搜索词。" checked={preferences.rememberSearch} disabled={preferenceBusy} onChange={value => changePreference('rememberSearch', value)} />{[{ key: 'history', label: '观看历史', count: counts.history }, { key: 'favorites', label: '追剧收藏', count: counts.favorites }, { key: 'search', label: '搜索历史', count: counts.search }].map(item => <div className="setting-row" key={item.key}><div><strong>{item.label}</strong><p>{item.count} 条本地记录</p></div><button type="button" className="button secondary small" disabled={!item.count} onClick={() => clear(item.key, item.label)}><Icon name="trash" size={15} />清空</button></div>)}</div>
    <div className="account-card settings-card"><div className="card-heading"><span className="account-emblem"><Icon name="lock" size={22} /></span><div><h3>账号安全</h3><p>登录后可修改密码，其他设备将退出登录。</p></div></div>{user ? <form className="account-form" onSubmit={savePassword}><PasswordInput id="old-password" label="当前密码" value={currentPassword} setValue={setCurrentPassword} /><PasswordInput id="new-password" label="新密码" value={newPassword} setValue={setNewPassword} autoComplete="new-password" placeholder="至少 8 个字符" /><PasswordInput id="confirm-password" label="确认新密码" value={confirmPassword} setValue={setConfirmPassword} autoComplete="new-password" placeholder="再次输入新密码" /><FormError message={passwordError} /><button type="submit" className="button secondary" disabled={passwordBusy}>{passwordBusy ? '更新中…' : '修改密码'}</button></form> : <p className="setting-description">登录后可在此修改密码。忘记密码请联系网站管理员。</p>}</div>
    {user && <PlaybackSettings notify={notify} />}
    <div className="account-card settings-card settings-wide"><div className="card-heading"><span className="account-emblem"><Icon name="info" size={22} /></span><div><h3>网页与 Android 设置说明</h3><p>网页保留适合浏览器的设置；Android 原生功能不在网页端提供。</p></div></div><p className="setting-description">网页提供独立的匿名播放身份重置与线路配置；不提供 Android 原生投屏、电视配对、后台下载、息屏听剧、IPTV、TVBox 或外部影视源设置，也不使用红果官方账号或其云同步。</p><div className="account-actions"><button type="button" className="button secondary small" onClick={onAbout}><Icon name="info" size={16} />关于网页端</button><button type="button" className="button secondary small" onClick={() => navigate('admin')}><Icon name="shield" size={16} />管理后台</button></div></div></div>
  </section>;
}

function AdminDialog({ title, children, close }) {
  const ref = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    ref.current?.querySelector('input, button')?.focus();
    const key = event => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); if (previous?.isConnected) previous.focus(); };
  }, [close]);
  return <div className="admin-dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) close(); }}><div className="account-card admin-dialog" ref={ref} role="dialog" aria-modal="true" aria-label={title}><button type="button" className="icon-button admin-dialog-close" aria-label="关闭用户操作" onClick={close}><Icon name="close" size={20} /></button><h3>{title}</h3>{children}</div></div>;
}

function UserForm({ user, mode, close, onDone }) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [role, setRole] = useState('user');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const reset = mode === 'reset';
  const submit = async event => { event.preventDefault(); setError(''); if (password !== confirm) { setError('两次输入的密码不一致。'); return; } setBusy(true); try { const data = reset ? { password } : { email, name, password, role }; await api(reset ? `admin/users/${user.id}/reset-password` : 'admin/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }); onDone(reset ? '密码已重置，该用户其他会话已退出。' : '用户已创建。'); } catch (error) { setError(error.message); } finally { setBusy(false); } };
  return <AdminDialog title={reset ? '重置用户密码' : '新增用户'} close={close}><p className="admin-dialog-description">{reset ? `为 ${user.name}（${user.email}）设置新密码。` : '创建网页端账号，可选择普通用户或管理员。'}</p><form className="account-form" onSubmit={submit}>{!reset && <><label className="account-field" htmlFor="admin-user-email"><span>邮箱地址</span><input id="admin-user-email" type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="off" maxLength={254} required /></label><label className="account-field" htmlFor="admin-user-name"><span>昵称</span><input id="admin-user-name" value={name} onChange={event => setName(event.target.value)} maxLength={32} required /></label><label className="account-field" htmlFor="admin-user-role"><span>角色</span><select id="admin-user-role" value={role} onChange={event => setRole(event.target.value)}><option value="user">普通用户</option><option value="admin">管理员</option></select></label></>}<PasswordInput id="admin-user-password" label={reset ? '新密码' : '密码'} value={password} setValue={setPassword} autoComplete="new-password" placeholder="至少 8 个字符" /><PasswordInput id="admin-user-confirm" label="确认密码" value={confirm} setValue={setConfirm} autoComplete="new-password" placeholder="再次输入密码" /><FormError message={error} /><button type="submit" className="button primary" disabled={busy}>{busy ? '处理中…' : reset ? '重置密码' : '创建用户'}</button></form></AdminDialog>;
}

function date(value) { if (!value) return '尚未登录'; try { return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(value); } catch { return '—'; } }

export function AdminPanel({ user, sessionInfo, navigate, notify }) {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, totalPages: 1, stats: {} });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState('');
  useEffect(() => {
    if (user?.role !== 'admin') return undefined;
    let live = true; setLoading(true); setError('');
    api(`admin/users?${new URLSearchParams({ q: search, page: String(page) })}`).then(value => { if (live) setData(value); }).catch(error => { if (live) setError(error.message); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [user?.role, search, page, revision]);
  const refresh = () => setRevision(value => value + 1);
  const mutate = async (target, action) => {
    if (busy) return;
    if (action === 'delete' && !window.confirm(`确定删除用户 ${target.name}？此操作不可撤销。`)) return;
    setBusy(target.id); setError('');
    try { const path = `admin/users/${target.id}`; if (action === 'delete') await api(path, { method: 'DELETE' }); else { const payload = action === 'role' ? { role: target.role === 'admin' ? 'user' : 'admin' } : { active: !target.active }; await api(path, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }); } notify(action === 'delete' ? '用户已删除。' : action === 'role' ? '用户角色已更新。' : target.active ? '用户已停用。' : '用户已启用。'); refresh(); }
    catch (error) { setError(error.message); } finally { setBusy(''); }
  };
  return <section className="account-page admin-page" aria-label="管理后台"><AccountHeading icon="shield" kicker="ADMIN CONSOLE" title="管理后台" description="查看、创建和管理网页端用户。"><button type="button" className="button secondary small" onClick={() => navigate('settings')}><Icon name="settings" size={17} />返回设置</button></AccountHeading>
    {user?.role !== 'admin' ? <div className="account-card admin-gate"><span className="account-emblem"><Icon name="shield" size={30} /></span><h3>{user ? '此页面仅管理员可访问' : '管理员登录后可管理用户'}</h3><p>{user ? '当前账号没有管理员权限。请联系网站管理员。' : '登录管理员账号即可管理用户、角色与账号状态。'}</p>{sessionInfo.configured === false && <p className="account-inline-note">账号服务尚未配置；部署者需绑定 Cloudflare D1 并初始化首位管理员。</p>}{!user && sessionInfo.configured && sessionInfo.setupRequired && !sessionInfo.setupConfigured && <p className="account-inline-note">尚未初始化管理员；部署者需先配置管理员初始化密钥。</p>}<button type="button" className="button primary" onClick={() => navigate(user ? 'settings' : 'login')}><Icon name={user ? 'settings' : 'lock'} size={18} />{user ? '返回设置' : '登录管理员账号'}</button>{!user && sessionInfo.setupRequired && sessionInfo.setupConfigured && <button type="button" className="text-link" onClick={() => navigate('register')}><Icon name="shield" size={17} />初始化首位管理员</button>}</div> : <>
      <div className="admin-stats">{[{ label: '用户总数', value: data.stats.total, icon: 'users' }, { label: '启用用户', value: data.stats.active, icon: 'check' }, { label: '停用用户', value: data.stats.disabled, icon: 'lock' }, { label: '管理员', value: data.stats.admins, icon: 'shield' }].map(item => <div className="account-card admin-stat" key={item.label}><span><Icon name={item.icon} size={21} /></span><div><p>{item.label}</p><strong>{item.value ?? '—'}</strong></div></div>)}</div>
      <div className="account-card admin-users"><div className="admin-toolbar"><div><h3>用户列表</h3><p>搜索邮箱或昵称；至少保留一位启用中的管理员。</p></div><button type="button" className="button primary small" onClick={() => setDialog({ mode: 'add' })}><Icon name="plus" size={17} />新增用户</button></div><form className="admin-search" onSubmit={event => { event.preventDefault(); setPage(1); setSearch(query.trim()); }}><Icon name="search" size={19} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索邮箱或昵称" aria-label="搜索用户" maxLength={100} /><button type="submit" className="button secondary small">搜索</button>{search && <button type="button" className="text-link" onClick={() => { setQuery(''); setSearch(''); setPage(1); }}>清除</button>}</form><FormError message={error} />
      <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>用户</th><th>角色</th><th>状态</th><th>最近登录</th><th>操作</th></tr></thead><tbody>{loading ? <tr><td colSpan="5" className="admin-empty">正在加载用户…</td></tr> : data.items.length ? data.items.map(item => <tr key={item.id}><td data-label="用户"><div className="admin-user"><span className="account-avatar">{item.name.slice(0, 1).toUpperCase()}</span><span><strong>{item.name}{item.id === user.id && <small>你</small>}</strong><span>{item.email}</span></span></div></td><td data-label="角色"><span className={`account-badge ${item.role === 'admin' ? 'admin' : ''}`}>{item.role === 'admin' ? '管理员' : '普通用户'}</span></td><td data-label="状态"><span className={`user-state ${item.active ? 'enabled' : 'disabled'}`}>{item.active ? '启用' : '停用'}</span></td><td data-label="最近登录">{date(item.last_login_at)}</td><td data-label="操作"><div className="admin-actions"><button type="button" className="text-link" disabled={item.id === user.id || busy === item.id} onClick={() => mutate(item, 'role')}>{item.role === 'admin' ? '设为用户' : '设为管理员'}</button><button type="button" className="text-link" disabled={item.id === user.id || busy === item.id} onClick={() => mutate(item, 'active')}>{item.active ? '停用' : '启用'}</button><button type="button" className="text-link" disabled={item.id === user.id || busy === item.id} onClick={() => setDialog({ mode: 'reset', user: item })}>重置密码</button><button type="button" className="text-link danger" disabled={item.id === user.id || busy === item.id} onClick={() => mutate(item, 'delete')}>删除</button></div></td></tr>) : <tr><td colSpan="5" className="admin-empty">{search ? '没有找到匹配的用户。' : '暂无用户。'}</td></tr>}</tbody></table></div><div className="admin-pagination"><span>共 {data.total} 位用户</span><div><button type="button" className="button secondary small" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>上一页</button><span>第 {page} / {data.totalPages} 页</span><button type="button" className="button secondary small" disabled={page >= data.totalPages} onClick={() => setPage(value => value + 1)}>下一页</button></div></div></div>
    </>}{dialog && <UserForm mode={dialog.mode} user={dialog.user} close={() => setDialog(null)} onDone={message => { setDialog(null); notify(message); refresh(); }} />}
  </section>;
}
