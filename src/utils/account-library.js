const emptyLibrary = () => ({ favorites: [], own: [], saved: [], liked: [] });

export function createAccountLibrary({ fetcher = fetch, base = document.baseURI } = {}) {
  let user = null;
  let library = emptyLibrary();
  let status = 'checking';
  let tail = Promise.resolve();
  const listeners = new Set();

  const publish = () => listeners.forEach((listener) => listener());
  function serialize(task) {
    const pending = tail.then(task);
    tail = pending.catch(() => {});
    return pending;
  }

  async function request(route, body) {
    const response = await fetcher(new URL(`api/${route}`, base), {
      credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(12000),
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    });
    if (route === 'session' && response.status === 404) return { staticSite: true };
    const result = await response.json().catch(() => null);
    if (!response.ok || !result) {
      throw Object.assign(new Error(result?.error || 'Chưa kết nối được tài khoản. Vui lòng thử lại.'), { status: response.status });
    }
    return result;
  }

  function selectUser(nextUser) {
    if (user?.id !== nextUser?.id) library = emptyLibrary();
    user = nextUser;
  }

  async function readLibrary() {
    status = 'checking';
    publish();
    try {
      const result = await request('library');
      selectUser(result.user);
      library = result.library;
      status = 'ready';
    } catch (error) {
      if (error.status === 401) { selectUser(null); status = 'guest'; }
      else status = 'error';
    }
    publish();
  }

  async function restore() {
    try {
      const result = await request('session');
      selectUser(result.user || null);
      if (user) return readLibrary();
      status = result.staticSite ? 'static' : 'guest';
    } catch {
      status = 'error';
    }
    publish();
  }

  return {
    get user() { return user; },
    get library() { return library; },
    get status() { return status; },
    subscribe: (listener) => listeners.add(listener),
    refresh: () => serialize(restore),
    authenticate: (mode, values) => serialize(async () => {
      const result = await request(mode, values);
      selectUser(result.user);
      await readLibrary();
    }),
    signOut: () => serialize(async () => {
      await request('logout', {});
      selectUser(null);
      status = 'guest';
      publish();
    }),
    change(edits) {
      const owner = user?.id;
      return serialize(async () => {
        if (!owner || user?.id !== owner || status !== 'ready') throw new Error('Thư viện tài khoản chưa sẵn sàng. Vui lòng đồng bộ rồi thử lại.');
        try {
          const result = await request('library', { userId: owner, edits });
          library = result.library;
          publish();
        } catch (error) {
          if (error.status === 401 || error.status === 409) await restore();
          throw error;
        }
      });
    }
  };
}
