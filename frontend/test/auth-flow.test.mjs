import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

test('protected dashboard, registration, login and logout in React', async () => {
  const dom = new JSDOM('<div id="root"></div>', {
    url: 'http://localhost/register',
  });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.HTMLElement = dom.window.HTMLElement;
  globalThis.FormData = dom.window.FormData;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  const originalFetch = globalThis.fetch;
  let loggedIn = false;
  let registration;
  const user = {
    id: 'react-test-account',
    name: 'React Test Student',
    email: 'react-test@example.test',
  };
  // Only the React test uses fixture responses; backend tests use HTTP and Atlas.
  globalThis.fetch = async (path, options = {}) => {
    const body = options.body && JSON.parse(options.body);
    if (path === '/api/auth/register') {
      registration = body;
      return Response.json({ user }, { status: 201 });
    }
    if (path === '/api/auth/login') {
      assert.equal(body.email, registration.email);
      assert.equal(body.password, registration.password);
      loggedIn = true;
      return Response.json({ user });
    }
    if (path === '/api/auth/logout') {
      loggedIn = false;
      return Response.json({ message: 'Logged out.' });
    }
    if (!loggedIn)
      return Response.json({ error: 'Please log in.' }, { status: 401 });
    if (path === '/api/auth/me') return Response.json({ user });
    if (path === '/api/portal/workspace')
      return Response.json({
        profile: { ...user, bio: '', university: '', teach: [], learn: [] },
        students: [],
        connections: [],
        sessions: [],
        messages: [],
        reviews: [],
        notifications: [],
        demand: [],
        preferences: {},
      });
    throw new Error(`Unexpected request: ${path}`);
  };
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });
  const React = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { MemoryRouter } = await import('react-router');
  const { default: App } = await vite.ssrLoadModule('/src/App.jsx');
  let root;
  const settle = async (condition) => {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (condition()) return;
      await React.act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
      });
    }
    assert.fail(
      `React did not reach the expected screen: ${document.body.textContent.slice(0, 500)}`,
    );
  };
  const mount = async (path) => {
    root = createRoot(document.getElementById('root'));
    await React.act(async () =>
      root.render(
        React.createElement(
          MemoryRouter,
          { initialEntries: [path] },
          React.createElement(App),
        ),
      ),
    );
  };
  const submit = async (values) => {
    const form = document.querySelector('form');
    for (const [name, value] of Object.entries(values))
      form.elements[name].value = value;
    await React.act(async () =>
      form.dispatchEvent(
        new dom.window.Event('submit', { bubbles: true, cancelable: true }),
      ),
    );
  };
  try {
    await mount('/app/dashboard');
    await settle(() => document.getElementById('login-title'));
    assert.equal(document.querySelector('#workspace-sidebar'), null);
    await React.act(async () => root.unmount());
    await mount('/register');
    await submit({
      fullName: user.name,
      email: user.email,
      password: 'React-flow-password',
      confirmPassword: 'React-flow-password',
    });
    await settle(() => document.getElementById('login-title'));
    assert.equal(loggedIn, false);
    assert.match(document.body.textContent, /Your account is ready/);
    await submit({ email: user.email, password: 'React-flow-password' });
    await settle(() =>
      document.body.textContent.includes('Welcome back, React!'),
    );
    assert.ok(document.querySelector('#workspace-sidebar'));
    assert.ok(
      document.querySelector('a[href="/app/dashboard"][aria-current="page"]'),
    );
    assert.match(document.body.textContent, /Complete my profile/);
    assert.doesNotMatch(
      document.body.textContent,
      /Try demo|Demo student|Interactive demo/i,
    );
    const logout = [...document.querySelectorAll('button')].find(
      (button) => button.textContent === 'Logout',
    );
    await React.act(async () => logout.click());
    await settle(() => document.getElementById('login-title'));
    assert.equal(loggedIn, false);
    assert.equal(document.querySelector('#workspace-sidebar'), null);
  } finally {
    if (root) await React.act(async () => root.unmount());
    await vite.close();
    globalThis.fetch = originalFetch;
    dom.window.close();
  }
});
