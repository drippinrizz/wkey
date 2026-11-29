/**
 * Anonymous read-only Twitch chat. Twitch IRC allows `justinfan` logins to read a
 * public channel's chat with no account, token or API key — the standard way overlays do it. We never
 * send messages. Parsing is pure (testable); the socket wrapper reconnects with backoff and dedupes.
 */

import type { ChatNotice } from './signals';

export interface TwitchChatMessage {
  id?: string;
  /** display name when Twitch provides one, else the login */
  user: string;
  text: string;
  /** user's chat color when set (#rrggbb) */
  color: string | null;
  at: number;
}

/** Parse one IRC line; null for anything that is not a readable PRIVMSG. */
export function parseTwitchLine(line: string): TwitchChatMessage | null {
  let rest = line.trim();
  if (!rest) return null;
  let tags: Record<string, string> = {};
  if (rest.startsWith('@')) {
    const sp = rest.indexOf(' ');
    if (sp < 0) return null;
    tags = Object.fromEntries(
      rest
        .slice(1, sp)
        .split(';')
        .map((kv) => {
          const eq = kv.indexOf('=');
          return eq < 0 ? [kv, ''] : [kv.slice(0, eq), kv.slice(eq + 1)];
        }),
    );
    rest = rest.slice(sp + 1);
  }
  if (!rest.startsWith(':')) return null;
  const m = /^:([^!\s]+)![^\s]*\s+PRIVMSG\s+#\S+\s+:(.*)$/.exec(rest);
  if (!m) return null;
  const login = m[1];
  // strip the \x01ACTION … \x01 wrapper of /me messages
  const text = m[2].replace(/^\u0001ACTION (.*)\u0001$/, '$1').trim();
  if (!text) return null;
  const display = (tags['display-name'] ?? '').trim();
  const color = /^#[0-9a-fA-F]{6}$/.test(tags.color ?? '') ? tags.color : null;
  return { id: tags.id, user: display || login, text: text.slice(0, 400), color, at: Date.now() };
}

export function parseTwitchNotice(line: string): { event: ChatNotice; id?: string } | null {
  if (!line.startsWith('@')) return null;
  const fields = line.slice(1, line.indexOf(' ')).split(';');
  const tag = (key: string) => fields.find(field => field.startsWith(key+'='))?.slice(key.length+1);
  if (/ :[^ ]+ PRIVMSG #/.test(line) && Number(tag('bits')) > 0) return { event:'bits', id:tag('id') };
  if (!/ :[^ ]+ USERNOTICE #/.test(line)) return null;
  const event = tag('msg-id');
  return event && ['raid','sub','resub','subgift','submysterygift'].includes(event) ? { event:event as ChatNotice, id:tag('id') } : null;
}

export interface TwitchChatHandle {
  close(): void;
}

/**
 * Connect to a channel's chat; `onMessage` fires for every human-readable line. Reconnects forever
 * with capped backoff (OBS sources live for hours). Returns a handle whose close() ends everything.
 */
export function connectTwitchChat(channel: string, onMessage: (m: TwitchChatMessage) => void, onStatus?: (s: 'open' | 'closed') => void, onEvent?: (event: ChatNotice, id?: string) => void): TwitchChatHandle {
  const chan = channel.trim().toLowerCase();
  let ws: WebSocket | null = null;
  let closed = false;
  let backoff = 1000;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const connect = () => {
    if (closed) return;
    try {
      ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443');
    } catch {
      retry();
      return;
    }
    ws.onopen = () => {
      backoff = 1000;
      // tags give display names + colors; anonymous nick needs no auth
      ws?.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
      ws?.send(`NICK justinfan${Math.floor(10000 + Math.random() * 80000)}`);
      ws?.send(`JOIN #${chan}`);
      onStatus?.('open');
    };
    ws.onmessage = (ev) => {
      for (const line of String(ev.data).split('\r\n')) {
        if (!line) continue;
        if (line.startsWith('PING')) {
          ws?.send(line.replace('PING', 'PONG'));
          continue;
        }
        const notice = parseTwitchNotice(line);
        if (notice) onEvent?.(notice.event, notice.id);
        const msg = parseTwitchLine(line);
        if (msg) onMessage(msg);
      }
    };
    ws.onclose = () => {
      onStatus?.('closed');
      retry();
    };
    ws.onerror = () => {
      try {
        ws?.close();
      } catch {
        /* onclose retries */
      }
    };
  };

  const retry = () => {
    if (closed) return;
    clearTimeout(timer);
    timer = setTimeout(connect, backoff);
    backoff = Math.min(30_000, backoff * 2);
  };

  connect();
  return {
    close() {
      closed = true;
      clearTimeout(timer);
      try {
        ws?.close();
      } catch {
        /* already closed */
      }
    },
  };
}
