import WindowControls from './WindowControls';
import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import guestKey from './guestKey';
import './CommunityChat.css';

export const chatApi = axios.create({ baseURL: '/api/chat' });

export default function CommunityChat({ token, close }) {
  const [headers] = useState(() => token ? { Authorization: 'Bearer ' + token } : { 'X-Chat-Guest': guestKey() });
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState('');
  const [reply, setReply] = useState(null);
  const input = useRef(null);
  const [showBans, setShowBans] = useState(false);
  const [error, setError] = useState('');
  const [offline, setOffline] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const list = useRef(null);
  const follow = useRef(true);

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    async function refresh() {
      try {
        const response = await chatApi.get('/', { headers, signal: controller.signal });
        if (!controller.signal.aborted) {
          setData(response.data);
          setOffline('');
        }
      } catch (e) {
        if (!controller.signal.aborted) setOffline(e.response?.status === 401 ? 'Сеанс завершено. Увійдіть знову.' : 'Немає зв’язку з чатом. Відновлюємо…');
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, 2000);
      }
    }
    refresh();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [headers, revision]);

  const lastId = data?.messages.at(-1)?.id;
  useEffect(() => {
    if (list.current && follow.current) list.current.scrollTop = list.current.scrollHeight;
  }, [lastId, showBans]);

  async function act(method, url, body) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await chatApi.request({ method, url, data: body, headers });
      if (method === 'post') { setDraft(''); setReply(null); follow.current = true; }
    } catch (e) {
      if (method === 'post' && e.response?.status === 404) {
        setReply(null);
        setError('Повідомлення вже видалено. Оберіть інше або надішліть текст окремо.');
      } else {
        setError(e.response?.status === 403 ? 'Дію заборонено.' : 'Не вдалося виконати дію. Спробуйте ще раз.');
      }
    } finally {
      setRevision(n => n + 1);
      setBusy(false);
    }
  }

  const ban = (id, banned) => act('put', '/members/' + id + '/ban', { banned });
  return <section className="community-panel" role="dialog" aria-label="Чат спільноти"
    onKeyDown={e => { if (e.key === 'Escape') close(); }}>
    <WindowControls />
    <header data-window-action="title"><strong>Чат спільноти</strong><button aria-label="Закрити чат" onClick={close}>×</button></header>
    {token && <button className="community-tab" onClick={() => setShowBans(!showBans)}>
      {showBans ? '← До повідомлень' : 'Заблоковані учасники (' + (data?.banned.length ?? 0) + ')'}
    </button>}
    <div className="community-feed" ref={list} onScroll={e => {
      const el = e.currentTarget;
      follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
    }}>
      {!data && !offline && <p>Завантаження…</p>}
      {data && showBans && (data.banned.length ? data.banned.map(member =>
        <div className="community-person" key={member.id}>{member.name}
          <button disabled={busy} onClick={() => ban(member.id, false)}>Розблокувати</button>
        </div>) : <p>Заблокованих учасників немає.</p>)}
      {data && !showBans && data.messages.map(msg => <article key={msg.id} className={msg.memberId === data.me ? 'community-own' : ''}>
        <div className="community-byline"><b>{msg.member.name}</b>
          {msg.memberId === 'admin' && <span>адмін</span>}
          <time>{new Date(msg.sentAt).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}</time></div>
        {msg.replyTo && <blockquote className="community-quote">
          <strong>↳ {msg.replyTo.member.name}{msg.replyTo.member.id === 'admin' && ' · адмін'}</strong>
          <span>{msg.replyTo.text}</span>
        </blockquote>}
        <div>{msg.text}</div>
        <div className="community-actions">
          {!data.blocked && <button disabled={busy} onClick={() => { setReply(msg); setError(''); input.current?.focus(); }}>↩ Відповісти</button>}
          {token && <button disabled={busy} onClick={() => act('delete', '/messages/' + msg.id)}>Видалити</button>}
          {token && msg.memberId !== 'admin' && !msg.member.banned && <button disabled={busy} onClick={() => ban(msg.memberId, true)}>Заблокувати</button>}
        </div>
      </article>)}
    </div>
    {(offline || error) && <small role="status">{offline || error}</small>}
    {!showBans && (data?.blocked ? <small>Вас заблоковано. Ви можете читати чат.</small> :
      <form onSubmit={e => { e.preventDefault(); if (draft.trim()) act('post', '/messages', { text: draft.trim(), replyToId: reply?.id }); }}>
        {reply && <div className="community-reply-preview">
          <div className="community-quote"><strong>Відповідь для {reply.member.name}{reply.memberId === 'admin' && ' · адмін'}</strong><span>{reply.text}</span></div>
          <button type="button" aria-label="Скасувати відповідь" disabled={busy} onClick={() => { setReply(null); input.current?.focus(); }}>×</button>
        </div>}
        <input ref={input} autoFocus aria-label="Ваше повідомлення" placeholder="Напишіть повідомлення…" maxLength={500}
          value={draft} onChange={e => setDraft(e.target.value)} disabled={busy} />
        <button aria-label="Надіслати повідомлення" disabled={!draft.trim() || !data || busy}>➤</button>
      </form>)}
  </section>;
}
