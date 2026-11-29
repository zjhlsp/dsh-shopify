import React, { useEffect, useRef, useState } from 'react';
import type { Context } from '@deepseek-ai/cordis';
import type {} from '@deepseek-ai/dsh-client-connection/client';
import type {} from '@deepseek-ai/dsh-client-locale/client';
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client';
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client';
import type { ConnectionHandle } from '@deepseek-ai/dsh-client-connection/client';
import styles from './style.css';

declare module '@deepseek-ai/cordis' { interface Context { connection: ConnectionHandle } }
declare module '@deepseek-ai/dsh-client-ui-slots' { interface LocaleNamespaceMap { shopify: 'title' } }

type View = { configured: boolean; shop?: string; currency?: string; timezone?: string; checkedAt?: string };
type Call = (payload: object, signal?: AbortSignal) => Promise<View>;

function Settings({ call }: { call: Call }) {
  const [view, setView] = useState<View>({ configured: false });
  const [shop, setShop] = useState('');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState('loading');
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const lifetime = useRef<AbortController | null>(null);
  useEffect(() => {
    const abort = new AbortController(); lifetime.current = abort;
    call({ action: 'describe' }, abort.signal).then(value => {
      if (!abort.signal.aborted) { setView(value); setShop(value.shop ?? ''); }
    }).catch(() => {
      if (!abort.signal.aborted) { setMessage('无法读取连接状态，请关闭后重新打开插件页面。'); setFailed(true); }
    }).finally(() => { if (!abort.signal.aborted) setBusy(''); });
    return () => { abort.abort(); lifetime.current = null; };
  }, [call]);

  async function run(action: 'save' | 'check' | 'disconnect') {
    if (busy || !lifetime.current) return;
    const signal = lifetime.current.signal;
    setBusy(action); setMessage(''); setFailed(false);
    try {
      const value = await call(action === 'save' ? { action, shop, accessToken: token } : { action }, signal);
      if (signal.aborted) return;
      setView(value); setShop(value.shop ?? ''); setToken(''); setConfirmDisconnect(false);
      setMessage(action === 'disconnect' ? '已断开连接并删除此插件保存的凭据。' : '店铺与报表权限验证通过，现在可以在会话中查询。');
    } catch (error) {
      if (!signal.aborted) { setFailed(true); setMessage(error instanceof Error ? error.message : '操作失败，请重试。'); }
    } finally { if (!signal.aborted) setBusy(''); }
  }

  return <section className="dsh-shopify" aria-label="Shopify 店铺连接">
    <header className="dsh-shopify-heading">
      <div><h2>连接你的 Shopify 店铺</h2><p>将销售报表带入对话，随时查询和比较经营指标。</p></div>
      <span className="dsh-shopify-badge">只读访问</span>
    </header>
    <div className="dsh-shopify-status" role="status">
      <span className={view.configured ? 'dsh-shopify-dot connected' : 'dsh-shopify-dot'} />
      <div><strong>{busy === 'loading' ? '正在读取配置…' : view.configured ? '已保存店铺连接' : '尚未连接店铺'}</strong>
        <p>{view.configured ? `${view.shop} · ${view.currency} · ${view.timezone}` : '填写店铺和 Token，验证后即可使用。'}</p>
        {view.checkedAt && <small>上次验证：{new Date(view.checkedAt).toLocaleString()}（当前状态可通过“检查连接”确认）</small>}
      </div>
    </div>
    <form onSubmit={event => { event.preventDefault(); void run('save'); }}>
      <fieldset disabled={Boolean(busy)}>
        <label htmlFor="dsh-shopify-shop">店铺域名</label>
        <input id="dsh-shopify-shop" name="shop" value={shop} onChange={event => setShop(event.target.value)} placeholder="your-store.myshopify.com" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={255} required />
        <p className="dsh-shopify-hint">填写 myshopify.com 域名或短店名，不是店铺显示名称。</p>
        <label htmlFor="dsh-shopify-token">Admin API Access Token</label>
        <input id="dsh-shopify-token" name="accessToken" type="password" value={token} onChange={event => setToken(event.target.value)} autoComplete="new-password" placeholder={view.configured ? '留空保留当前店铺的 Token' : '输入 Shopify Admin API Token'} maxLength={4096} required={!view.configured} />
        <p className="dsh-shopify-hint">应用需具备 read_reports 权限。Token 仅保存在 DSH 本机凭据库中，不会发给模型。</p>
        <div className="dsh-shopify-actions">
          <button className="primary" type="submit">{busy === 'save' ? '正在验证…' : '验证并保存'}</button>
          {view.configured && <button type="button" onClick={() => void run('check')}>{busy === 'check' ? '正在检查…' : '检查连接'}</button>}
        </div>
      </fieldset>
    </form>
    {message && <p className={failed ? 'dsh-shopify-message error' : 'dsh-shopify-message'} role={failed ? 'alert' : 'status'}>{message}</p>}
    {view.configured && <div className="dsh-shopify-next">
      <h3>回到会话，试着问</h3>
      <blockquote>昨天净销售额、订单数和客单价是多少？</blockquote>
      <blockquote>最近 7 天相比之前 7 天，哪个销售渠道贡献了变化？</blockquote>
      <p className="dsh-shopify-hint">日期按店铺时区计算。查询结果会附上数据口径和查询时间。</p>
      {!confirmDisconnect ? <button type="button" className="link" disabled={Boolean(busy)} onClick={() => setConfirmDisconnect(true)}>断开连接…</button> : <div className="dsh-shopify-disconnect">
        <p>断开会删除本插件保存的 Token，之后需重新配置。</p>
        <button type="button" disabled={Boolean(busy)} onClick={() => void run('disconnect')}>{busy === 'disconnect' ? '正在断开…' : '断开并删除凭据'}</button>
        <button type="button" disabled={Boolean(busy)} onClick={() => setConfirmDisconnect(false)}>取消</button>
      </div>}
    </div>}
  </section>;
}

export const inject = ['slots', 'locale', 'connection'];
export function apply(ctx: Context): void {
  ctx.effect(() => {
    const style = document.createElement('style'); style.textContent = styles; document.head.appendChild(style);
    return () => style.remove();
  });
  ctx.effect(() => ctx.locale.register('shopify', { en: { title: 'Shopify Analytics' }, zh: { title: 'Shopify 报表助手' } }));
  const call: Call = async (payload, signal) => {
    const response = await ctx.connection.rpc.call('/api', 'dsh-shopify', payload, signal);
    if (!response.ok) throw new Error(response.error.message);
    const value = response.value;
    if (!value || typeof value !== 'object' || !('configured' in value) || typeof value.configured !== 'boolean') throw new Error('连接状态响应无效，请重试。');
    return value as View;
  };
  ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({ name: 'plugins.bundle.config', key: 'dsh-shopify', locale: 'shopify' }, () => <Settings call={call} />));
}
