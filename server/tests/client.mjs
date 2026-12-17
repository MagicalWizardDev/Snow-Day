// A tiny test client for the Snow Day server.
export class Client {
  constructor(url, name) { this.url = url; this.name = name; this.inbox = []; this.waiters = []; this.n = 0; }
  open() {
    return new Promise((res, rej) => {
      this.ws = new WebSocket(this.url);
      this.ws.onopen = () => res(this);
      this.ws.onerror = (e) => rej(new Error('ws error'));
      this.ws.onclose = () => { this.closed = true; };
      this.ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        this.inbox.push(m);
        for (const w of [...this.waiters]) if (w.test(m)) { this.waiters.splice(this.waiters.indexOf(w), 1); w.res(m); }
      };
    });
  }
  raw(s) { this.ws.send(s); }
  send(o) { const rid = ++this.n; this.ws.send(JSON.stringify({ ...o, rid })); return this.wait((m) => m.rid === rid); }
  post(o) { this.ws.send(JSON.stringify(o)); }
  wait(test, ms = 4000) {
    const hit = this.inbox.find((m) => test(m) && !m._seen);
    if (hit) { hit._seen = true; return Promise.resolve(hit); }
    return new Promise((res, rej) => { const w = { test, res: (m) => { m._seen = true; res(m); } }; this.waiters.push(w); setTimeout(() => { const i = this.waiters.indexOf(w); if (i >= 0) { this.waiters.splice(i, 1); rej(new Error(`${this.name}: timed out waiting`)); } }, ms); });
  }
  waitT(t, ms) { return this.wait((m) => m.t === t, ms); }
  async register() { const r = await this.send({ t: 'register', name: this.name, tz: 480 }); this.token = r.token; this.me = r.me; return r; }
  close() { try { this.ws.close(); } catch (e) {} }
}
