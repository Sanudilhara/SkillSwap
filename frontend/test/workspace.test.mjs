import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';
import { createApp } from '../../backend/src/app.js';
import { initializeAuth } from '../../backend/src/routes/auth.js';
import { initializePortal } from '../../backend/src/routes/portal.js';
import { memoryDatabase } from '../../backend/src/test-support/memoryDatabase.js';
import { seedDummyData, dummyPassword } from '../../backend/src/dummyData.js';

test('all pages and the student exchange flow through React and the HTTP API', async () => {
  process.env.JWT_SECRET ||= randomBytes(48).toString('hex');
  const db = memoryDatabase();
  await initializeAuth(db);
  await initializePortal(db);
  await seedDummyData(db);
  const app = createApp();
  app.locals.db = db;
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const previousOrigin = process.env.APP_URL;
  process.env.APP_URL = origin;
  const dom = new JSDOM('<div id="root"></div>', {
    url: origin,
    pretendToBeVisual: true,
  });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.HTMLElement = dom.window.HTMLElement;
  globalThis.FormData = dom.window.FormData;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  const originalFetch = globalThis.fetch;
  let cookie = '';
  let ignorePictureUpdate = false;
  let holdWorkspace = false;
  let releaseWorkspace;
  let holdMessage = false;
  let releaseMessage;
  // The real React components call the real API, using an isolated test database.
  globalThis.fetch = async (path, options = {}) => {
    if (ignorePictureUpdate && path === '/api/portal/profile') {
      const body = JSON.parse(options.body);
      delete body.profilePicture;
      options = { ...options, body: JSON.stringify(body) };
    }
    const response = await originalFetch(new URL(path, origin), {
      ...options,
      headers: { ...options.headers, Origin: origin, Cookie: cookie },
    });
    const nextCookie = response.headers.get('set-cookie');
    if (nextCookie) cookie = nextCookie.split(';')[0];
    if (holdWorkspace && path === '/api/portal/workspace') {
      holdWorkspace = false;
      await new Promise((resolve) => {
        releaseWorkspace = resolve;
      });
    }
    if (holdMessage && path === '/api/portal/messages') {
      holdMessage = false;
      await new Promise((resolve) => {
        releaseMessage = resolve;
      });
    }
    return response;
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
  const originalSetInterval = globalThis.setInterval;
  let refreshWorkspace;
  globalThis.setInterval = (callback, delay, ...args) => {
    if (delay === 20000) refreshWorkspace = callback;
    return originalSetInterval(callback, delay, ...args);
  };
  async function api(path, body, method = body === undefined ? 'GET' : 'POST') {
    let result;
    await React.act(async () => {
      const response = await fetch(`/api/${path}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      result = await response.json();
      assert.ok(response.ok, `${path}: ${JSON.stringify(result)}`);
    });
    return result;
  }
  async function waitFor(condition) {
    for (let attempt = 0; attempt < 200; attempt++) {
      if (condition()) return;
      await React.act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
      });
    }
    assert.fail(
      `Expected screen was not rendered: ${document.body.textContent.slice(-1500)}`,
    );
  }
  async function mount(path, heading) {
    if (root) await React.act(async () => root.unmount());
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
    await waitFor(() =>
      document.querySelector('h1')?.textContent.includes(heading),
    );
  }
  async function clickButton(text) {
    const button = [...document.querySelectorAll('button')].find(
      (element) => element.textContent.trim() === text,
    );
    assert.ok(button, `Button exists: ${text}`);
    assert.equal(button.disabled, false, `Button enabled: ${text}`);
    await React.act(async () => button.click());
  }
  async function setValue(selector, value) {
    const element = document.querySelector(selector);
    assert.ok(element, selector);
    const prototype =
      element.tagName === 'TEXTAREA'
        ? dom.window.HTMLTextAreaElement.prototype
        : element.tagName === 'SELECT'
          ? dom.window.HTMLSelectElement.prototype
          : dom.window.HTMLInputElement.prototype;
    await React.act(async () => {
      Object.getOwnPropertyDescriptor(prototype, 'value').set.call(
        element,
        value,
      );
      element.dispatchEvent(
        new dom.window.Event(
          element.tagName === 'SELECT' ? 'change' : 'input',
          { bubbles: true },
        ),
      );
    });
  }
  async function submit(selector, values = {}) {
    for (const [name, value] of Object.entries(values))
      await setValue(`${selector} [name="${name}"]`, value);
    await React.act(async () =>
      document
        .querySelector(selector)
        .dispatchEvent(
          new dom.window.Event('submit', { bubbles: true, cancelable: true }),
        ),
    );
  }
  const notice = (text) =>
    document.querySelector('[role="status"]')?.textContent.includes(text);
  try {
    for (const [path, heading] of [
      ['/', 'Learn something'],
      ['/about', 'Everyone has'],
      ['/login', 'Welcome back'],
      ['/register', 'Join the'],
      ['/forgot-password', 'Forgot your'],
      ['/reset-password', 'Reset your password'],
      ['/missing', 'Page not found'],
    ])
      await mount(path, heading);
    await mount('/register', 'Join the');
    await submit('form', {
      fullName: 'Test User',
      email: 'test@example.test',
      password: 'Password-123!',
      confirmPassword: 'Different-123!',
    });
    assert.match(
      document.querySelector('[role="alert"]').textContent,
      /Passwords do not match/,
    );
    await api('auth/login', {
      email: 'alex.test@example.test',
      password: dummyPassword,
    });
    const alex = await db
      .collection('accounts')
      .findOne({ email: 'alex.test@example.test' });
    const maya = await db
      .collection('accounts')
      .findOne({ email: 'maya.test@example.test' });
    const ethan = await db
      .collection('accounts')
      .findOne({ email: 'ethan.test@example.test' });
    for (const [path, heading] of [
      ['/app', 'Welcome back, Alex!'],
      ['/app/dashboard', 'Welcome back, Alex!'],
      ['/app/profile', 'My Profile'],
      ['/app/profile/edit', 'Edit Profile'],
      ['/app/skills', 'My Skills'],
      ['/app/students', 'Discover Students'],
      ['/app/matches', 'My Matches'],
      [`/app/students/${maya._id}`, 'Student Profile'],
      [`/app/matches/${maya._id}`, 'Match Details'],
      ['/app/requests', 'Connection Requests'],
      ['/app/connections', 'My Connections'],
      ['/app/sessions', 'Sessions'],
      [
        '/app/sessions/skillswap-dummy-v1:session:design-basics',
        'Session Details',
      ],
      ['/app/messages', 'Messages'],
      ['/app/reviews', 'Reviews & Ratings'],
      ['/app/notifications', 'Notifications'],
      ['/app/settings', 'Settings'],
      ['/app/settings/password', 'Change Password'],
      ['/app/statistics', 'Statistics'],
      ['/app/help', 'Help & Support'],
      ['/app/missing', 'Page not found'],
    ])
      await mount(path, heading);

    await mount('/app/dashboard', 'Welcome back, Alex!');
    const toggle = document.querySelector('[aria-label="Toggle navigation"]');
    await React.act(async () => toggle.click());
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    await React.act(async () =>
      document.querySelector('#workspace-sidebar').dispatchEvent(
        new dom.window.KeyboardEvent('keydown', {
          key: 'Escape',
          bubbles: true,
        }),
      ),
    );
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    const picture =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZ1sAAAAASUVORK5CYII=';
    await api(
      'portal/profile',
      { name: 'Alex Morgan', profilePicture: picture },
      'PUT',
    );
    await mount('/app/profile/edit', 'Edit Profile');
    assert.ok(document.querySelector(`img[src="${picture}"]`));
    const pictureInput = document.querySelector('#edit-picture');
    Object.defineProperty(pictureInput, 'files', {
      configurable: true,
      value: [
        new dom.window.File(['text'], 'photo.txt', { type: 'text/plain' }),
      ],
    });
    await React.act(async () =>
      pictureInput.dispatchEvent(
        new dom.window.Event('change', { bubbles: true }),
      ),
    );
    assert.match(
      document.querySelector('[role="alert"]').textContent,
      /JPEG, PNG, or WebP/,
    );
    await submit('form', {
      name: 'Alex Morgan (Test)',
      bio: 'Updated through the React form',
      university: 'LUT University',
    });
    await waitFor(
      () => document.querySelector('h1')?.textContent === 'My Profile',
    );
    assert.match(document.body.textContent, /Updated through the React form/);
    assert.ok(document.querySelector(`img[src="${picture}"]`));
    await mount('/app/profile/edit', 'Edit Profile');
    await clickButton('Remove picture');
    assert.equal(document.querySelector(`form img[src="${picture}"]`), null);
    // An older API can acknowledge the profile while ignoring the picture.
    ignorePictureUpdate = true;
    await submit('form');
    await waitFor(() =>
      document
        .querySelector('[role="alert"]')
        ?.textContent.includes('Your profile picture was not saved'),
    );
    assert.equal(document.querySelector('h1').textContent, 'Edit Profile');
    assert.equal(document.querySelector('[role="status"]'), null);
    ignorePictureUpdate = false;
    await submit('form');
    await waitFor(
      () => document.querySelector('h1')?.textContent === 'My Profile',
    );
    assert.equal(document.querySelector(`img[src="${picture}"]`), null);
    assert.equal((await api('portal/workspace')).profile.profilePicture, '');

    // A slow background response must not undo a newly saved profile.
    await mount('/app/profile/edit', 'Edit Profile');
    holdWorkspace = true;
    await React.act(async () => refreshWorkspace());
    await waitFor(() => Boolean(releaseWorkspace));
    await submit('form', { bio: 'Saved after the background refresh started' });
    await waitFor(
      () => document.querySelector('h1')?.textContent === 'My Profile',
    );
    await React.act(async () => {
      releaseWorkspace();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    assert.match(
      document.body.textContent,
      /Saved after the background refresh started/,
    );

    await mount('/app/skills', 'My Skills');
    await submit('form', { skill: 'Software Testing', type: 'teach' });
    await waitFor(() =>
      document.querySelector(
        '[aria-label="Remove Software Testing from teaching skills"]',
      ),
    );
    await React.act(async () =>
      document
        .querySelector(
          '[aria-label="Remove Software Testing from teaching skills"]',
        )
        .click(),
    );
    await waitFor(
      () =>
        !document.querySelector(
          '[aria-label="Remove Software Testing from teaching skills"]',
        ),
    );
    await mount('/app/students', 'Discover Students');
    await setValue('#student-search', 'No student with this name');
    assert.equal(document.querySelectorAll('article').length, 0);
    await setValue('#student-search', 'Maya');
    assert.equal(document.querySelectorAll('article').length, 1);
    // Include a review written by someone other than the signed-in viewer.
    await db.collection('reviews').insertOne({
      _id: 'ethan-review-of-maya',
      authorId: ethan._id.toString(),
      recipientId: maya._id.toString(),
      rating: 4,
      comment: 'Thoughtful feedback from another learning partner.',
      createdAt: new Date(),
    });
    const profileLink = [...document.querySelectorAll('a')].find(
      (link) => link.textContent.trim() === 'View profile',
    );
    await React.act(async () => profileLink.click());
    await waitFor(() =>
      document.body.textContent.includes(
        'Thoughtful feedback from another learning partner.',
      ),
    );
    const reviewsSection = document.querySelector(
      '[aria-labelledby="student-reviews-title"]',
    );
    assert.match(reviewsSection.textContent, /4.5 out of 5/);
    assert.match(reviewsSection.textContent, /2 reviews/);
    assert.match(
      reviewsSection.textContent,
      /Clear explanations and practical design exercises/,
    );
    assert.ok(reviewsSection.textContent.includes(ethan.name));
    assert.ok(
      reviewsSection
        .querySelector('article')
        .textContent.includes('Thoughtful feedback'),
    );
    assert.equal(
      reviewsSection.textContent.includes('Patient React guidance'),
      false,
    );
    assert.ok(reviewsSection.querySelector('time[datetime]'));
    await mount(`/app/students/${ethan._id}`, 'Student Profile');
    await waitFor(() => document.body.textContent.includes('No reviews yet.'));
    assert.equal(
      document.body.textContent.includes('Thoughtful feedback'),
      false,
    );
    await mount('/app/students', 'Discover Students');
    await setValue('#student-search', '');
    await setValue('#student-category', 'Music');
    assert.equal(document.querySelectorAll('article').length, 1);
    await setValue('#student-sort', 'name');

    const connectionId = [alex._id.toString(), ethan._id.toString()]
      .sort()
      .join(':');
    await mount('/app/requests', 'Connection Requests');
    await clickButton('Decline');
    await waitFor(() => notice('Connection updated.'));
    assert.equal(
      (await db.collection('connections').findOne({ _id: connectionId }))
        .status,
      'declined',
    );
    await mount(`/app/students/${ethan._id}`, 'Student Profile');
    await clickButton('Request exchange');
    await waitFor(() => notice('Connection request sent.'));
    const sent = await db
      .collection('connections')
      .findOne({ _id: connectionId });
    assert.equal(sent.status, 'pending');
    assert.equal(sent.senderId, alex._id.toString());
    assert.equal(sent.recipientId, ethan._id.toString());
    await mount('/app/requests', 'Connection Requests');
    await clickButton('Sent');
    assert.ok(document.querySelectorAll('article').length > 0);
    assert.equal(
      [...document.querySelectorAll('main button')].some((button) =>
        ['Accept', 'Decline'].includes(button.textContent.trim()),
      ),
      false,
    );
    await api('auth/login', {
      email: 'ethan.test@example.test',
      password: dummyPassword,
    });
    await mount('/app/requests', 'Connection Requests');
    await clickButton('Accept');
    await waitFor(() => notice('Connection updated.'));
    assert.equal(
      (await db.collection('connections').findOne({ _id: connectionId }))
        .status,
      'accepted',
    );
    await api('auth/login', {
      email: 'alex.test@example.test',
      password: dummyPassword,
    });
    await mount(`/app/messages?student=${ethan._id}`, 'Messages');
    await setValue('#message-draft', 'Hello from the React test');
    holdMessage = true;
    await submit('form');
    await waitFor(() => Boolean(releaseMessage));
    assert.ok(
      [...document.querySelectorAll('.message-layout aside button')].every(
        (button) => button.disabled,
      ),
    );
    await React.act(async () => releaseMessage());
    await waitFor(() =>
      document.body.textContent.includes('Hello from the React test'),
    );
    await waitFor(() => document.querySelector('#message-draft').value === '');

    await mount(`/app/sessions?student=${ethan._id}`, 'Sessions');
    await submit('form', { topic: 'React test session', startsAt: '' });
    assert.match(
      document.querySelector('form [role="alert"]').textContent,
      /valid future date/,
    );
    await submit('form', {
      topic: 'React test session',
      startsAt: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
      duration: '30',
    });
    await waitFor(
      () => document.querySelector('h1')?.textContent === 'Session Details',
    );
    const session = await db
      .collection('exchangeSessions')
      .findOne({ topic: 'React test session' });
    assert.ok(session);
    // Move only this isolated test session into the past to exercise completion.
    await db
      .collection('exchangeSessions')
      .updateOne(
        { _id: session._id },
        { $set: { startsAt: new Date(Date.now() - 3600000) } },
      );
    await mount(`/app/sessions/${session._id}`, 'Session Details');
    await clickButton('Mark completed');
    await waitFor(() => document.body.textContent.includes('Leave a review'));
    await mount(`/app/reviews?session=${session._id}`, 'Reviews & Ratings');
    await submit('form', {
      sessionId: session._id,
      rating: '5',
      comment: 'Helpful exchange through the React flow',
    });
    await waitFor(() =>
      document.body.textContent.includes(
        'Helpful exchange through the React flow',
      ),
    );
    assert.equal(
      (await db.collection('reviews').findOne({ sessionId: session._id }))
        .authorId,
      alex._id.toString(),
    );

    await mount('/app/notifications', 'Notifications');
    await clickButton('Mark all as read');
    await waitFor(() => notice('Notifications marked as read.'));
    assert.ok(
      (
        await db
          .collection('notifications')
          .find({ userId: alex._id.toString() })
          .toArray()
      ).every((item) => item.read),
    );
    await mount('/app/settings', 'Settings');
    await React.act(async () =>
      document.querySelector('input[type="checkbox"]').click(),
    );
    await submit('form');
    await waitFor(() => notice('Preferences saved.'));
    assert.equal(
      (await db.collection('accounts').findOne({ _id: alex._id })).preferences
        .discoverable,
      false,
    );
    await mount('/app/settings/password', 'Change Password');
    await submit('form', {
      currentPassword: dummyPassword,
      password: 'New-test-password-123!',
      confirmPassword: 'Mismatch-123!',
    });
    assert.match(
      document.querySelector('form [role="alert"]').textContent,
      /Passwords do not match/,
    );
    // Message history remains accessible when no connections are active.
    await db
      .collection('connections')
      .updateMany(
        { members: alex._id.toString() },
        { $set: { status: 'closed' } },
      );
    await mount('/app/messages', 'Messages');
    assert.ok(document.querySelector('#message-draft'));
    assert.equal(document.querySelector('#message-draft').disabled, true);
    assert.match(document.body.textContent, /read-only conversation/);
    await clickButton('Logout');
    await waitFor(() => document.getElementById('login-title'));
  } finally {
    if (root) await React.act(async () => root.unmount());
    await vite.close();
    await new Promise((resolve) => server.close(resolve));
    globalThis.fetch = originalFetch;
    globalThis.setInterval = originalSetInterval;
    dom.window.close();
    if (previousOrigin === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previousOrigin;
  }
});
