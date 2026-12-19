const fs = require('fs'),
  { chromium } = require('playwright-core');
const assert = require('node:assert/strict'),
  net = require('net'),
  { PrismaClient } = require('@prisma/client');
const { execFileSync, spawn } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const dir = fs.mkdtempSync('.next/launch-');
const base = 'http://127.0.0.1:35252';
const container = 'dz-test-' + randomUUID();
const password = randomUUID();
const env = {
  ...process.env,
  POSTGRES_PASSWORD: password,
  HOSTNAME: '127.0.0.1',
  PORT: '35252',
  NEXTAUTH_URL: base,
  NEXTAUTH_SECRET: randomUUID(),
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: '35253',
  MAIL_FROM: 'test@example.test',
  RESEND_API_KEY: '',
  SMTP_USER: '',
  SMTP_PASS: '',
  DONATE_URL: 'http://127.0.0.1:35254/thanks',
  MAX_GROUP_STORAGE_GB: '0.09',
  MAX_USER_STORAGE_GB: '0.075',
  MAX_UPLOAD_TOTAL_GB: '1',
  VAPID_PRIVATE_KEY: '',
};
let db,
  app,
  started = false;
function docker(...args) {
  return execFileSync('docker', args, { env, encoding: 'utf8', windowsHide: true }).trim();
}
const wait = (t) => new Promise((r) => setTimeout(r, t));
let browser,
  mail = '';
const smtp = net
  .createServer((s) => {
    s.write('220 localhost test\r\n');
    let buf = '',
      inData = false;
    s.on('data', (chunk) => {
      buf += chunk;
      while (buf.includes('\r\n')) {
        const pos = buf.indexOf('\r\n'),
          line = buf.slice(0, pos);
        buf = buf.slice(pos + 2);
        if (inData && line !== '.') {
          mail += line + '\n';
          continue;
        }
        if (line === '.') inData = false;
        if (line === 'DATA') {
          inData = true;
          s.write('354 go\r\n');
        } else if (line === 'QUIT') {
          s.end('221 bye\r\n');
        } else s.write('250 localhost\r\n');
      }
    });
  })
  .listen(35253, '127.0.0.1');
const pay = require('http')
  .createServer((req, res) => res.end('Donation page'))
  .listen(35254, '127.0.0.1');
async function play(p) {
  const v = p.locator('video').first();
  await v.waitFor({ timeout: 10000 });
  await v.evaluate((el) => {
    el.muted = true;
    el.play().catch(() => {});
  });
  await p.waitForFunction(
    () => {
      const v = document.querySelector('video');
      return v && v.videoWidth > 0 && v.currentTime > 0.18;
    },
    null,
    { timeout: 8000 },
  );
}
async function signup(p, name) {
  await p.getByLabel('Display name').fill(name);
  await p.getByLabel('Email', { exact: true }).fill(name + '@example.test');
  await p.getByLabel('Password', { exact: true }).fill('initial-local-test');
  await p.locator('form button').click();
  await p.waitForURL('**/groups**');
}
(async () => {
  fs.cpSync('.next/standalone', dir, { recursive: true, filter: (p) => !p.endsWith(require('path').join('public', 'uploads')) });
  fs.cpSync('.next/static', dir + '/.next/static', { recursive: true });
  fs.cpSync('public', dir + '/public', { recursive: true, filter: (p) => !p.endsWith('uploads') });
  fs.copyFileSync('CHANGELOG.md', dir + '/CHANGELOG.md');
  docker(
    'run',
    '-d',
    '--rm',
    '--name',
    container,
    '-p',
    '127.0.0.1::5432',
    '-e',
    'POSTGRES_PASSWORD',
    'postgres:16-alpine',
  );
  started = true;
  const addr = docker('port', container, '5432/tcp');
  assert(addr.startsWith('127.0.0.1:'));
  env.DATABASE_URL = 'postgresql://postgres:' + password + '@' + addr + '/postgres';
  for (let i = 0; i < 50; i++) {
    try {
      docker('exec', container, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres');
      break;
    } catch {
      await wait(250);
    }
  }
  execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], {
    env,
    windowsHide: true,
  });
  db = new PrismaClient({ datasourceUrl: env.DATABASE_URL });
  app = spawn(process.execPath, ['server.js'], {
    cwd: dir,
    env,
    windowsHide: true,
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  async function open() {
    let p = await browser.newPage({ serviceWorkers: 'block' });
    p.setDefaultTimeout(10000);
    p.on('pageerror', (e) => console.log('PAGE', e.message.slice(0, 110)));
    return p;
  }
  for (let i = 0; i < 40; i++) {
    if (app.exitCode !== null) throw new Error('Test server failed to start');
    try {
      await fetch(base + '/api/changelog');
      break;
    } catch {
      await wait(200);
    }
  }
  assert.equal(app.exitCode, null);
  const p = await open();
  await p.goto(base);
  assert.equal(
    await p.locator('meta[property="og:image"]').getAttribute('content'),
    base + '/dropzone-social.jpg',
  );
  await p.screenshot({ path: '.next/home.png' });
  await p.setViewportSize({ width: 360, height: 820 });
  await p.screenshot({ path: '.next/mobile.png', fullPage: true });
  assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  await p.getByText('Invite', { exact: true }).click();
  await p.getByText('Join demo group').click();
  await p.getByText('Try a link').click();
  await p.getByText('Medal · Night race').click();
  await play(p);
  await p.getByText('Support Dropzone', { exact: true }).click();
  await p.waitForURL('**/thanks');
  console.log('PASS landing, OG, mobile, demo invite + clip playback, donate');
  await p.goto(base);
  await p.getByText('Start a free group').click();
  await signup(p, 'alpha');
  await p.goto(base);
  await p.waitForURL('**/groups');
  await p.getByRole('button', { name: 'Create group', exact: true }).click();
  await p.getByPlaceholder('Group name').fill('Night Squad');
  await p.locator('form button[type=submit]').click();
  await p.waitForURL('**/groups/*');
  const group = await db.group.findFirstOrThrow();
  const feed = base + '/groups/' + group.id;
  const q = await open();
  await q.goto(base + '/join/' + group.joinCode);
  await q.getByText('Sign up to join').click();
  await signup(q, 'beta');
  await q.waitForURL(feed);
  console.log('PASS signup, signed-in root, create and join private group');
  await db.user.update({ where: { email: 'alpha@example.test' }, data: { isSiteAdmin: true } });
  const beta = await db.user.findUniqueOrThrow({ where: { email: 'beta@example.test' } });
  const rest = '/api/groups/' + group.id;
  assert.equal((await q.request.get(base + '/api/admin/daily')).status(), 403);
  await p.goto(base + '/admin');
  await p.getByText('Mark supporter').first().click();
  await p.getByText('Remove supporter').waitFor();
  await q.goto(base + '/profile');
  await q.locator('[title=Supporter]').waitFor();
  const message = await q.request.post(base + rest + '/posts', { data: { note: 'test post' } });
  assert.equal(message.status(), 201);
  await p.goto(feed);
  await p.locator('.drop-meta [title=Supporter]').waitFor();
  p.on('dialog', (d) => d.accept('Testing moderation'));
  await p.getByTitle('Report post').click();
  await p.getByTitle('Report sent').waitFor();
  await p.getByTitle('Report group').click();
  await p.locator('[title="Report sent"]').nth(1).waitFor();
  await p.goto(base + '/admin');
  await p.getByText('Reports', { exact: true }).click();
  await p.getByText('Resolve', { exact: true }).nth(1).click();
  await p.waitForFunction(() => document.querySelectorAll('article').length === 1);
  console.log('PASS badge, admin protection, group/post reports and resolution');
  const r = await open();
  await r.goto(base + '/login');
  await r.getByText('Forgot your password?').click();
  await r.getByLabel('Email').fill('beta@example.test');
  await r.getByText('Email me a reset link').click();
  await r.getByRole('status').waitFor();
  for (let i = 0; i < 60 && !mail.includes('password#'); i++) await wait(100);
  const link = mail
    .replace(/=\n/g, '')
    .match(/http:\/\/127\.0\.0\.1:35252\/forgot-password#[a-f0-9]{64}/)?.[0];
  assert(!!link, 'SMTP reset link missing');
  await r.goto(link);
  await r.getByLabel('New password').fill('replacement-local-test');
  await r.getByText('Save password').click();
  await r.getByText('Password changed.', { exact: false }).waitFor();
  assert.equal((await q.request.get(base + '/api/groups')).status(), 401);
  assert.equal(
    (
      await r.request.put(base + '/api/recovery', {
        data: { token: link.split('#')[1], password: 'unused-test-value' },
      })
    ).status(),
    400,
  );
  await r.getByText('Back to sign in').click();
  await r.getByLabel('Email').fill('beta@example.test');
  await r.getByLabel('Password', { exact: true }).fill('replacement-local-test');
  await r.locator('form button').click();
  await r.waitForURL('**/groups');
  console.log('PASS SMTP reset, one-time use, old session invalidation, new login');

  const clips = [
    ['medal', 'https://medal.tv/games/valorant/clips/jTBFnLKdLy15K'],
    ['streamable', 'https://streamable.com/dnd1'],
  ];
  for (const [site, url] of clips) {
    const response = await p.request.post(base + rest + '/posts', { data: { url } });
    assert.equal(response.status(), 201);
    const post = await response.json();
    let status;
    for (let i = 0; i < 120; i++) {
      await wait(1200);
      status = await (
        await p.request.get(
          base + '/api/fetch-' + site + '?postId=' + post.id + '&url=' + encodeURIComponent(url),
        )
      ).json();
      if (status.status !== 'pending') break;
    }
    console.log(site, status.status, status.error || '');
    assert.equal(status.status, 'ready');
    await p.goto(feed);
    await play(p);
    assert((await p.locator('video').first().getAttribute('src')).includes(site + '_'));
    const share = await (await p.request.post(base + '/api/share', { data: { postId: post.id } })).json();
    const visitor = await open();
    await visitor.goto(share.url);
    await play(visitor);
    await visitor.close();
    console.log('PASS real archive and playback in feed + anonymous share', site);
  }
  const up = await p.request.post(base + rest + '/upload', {
    multipart: {
      file: { name: 'pic.jpg', mimeType: 'image/jpeg', buffer: fs.readFileSync('public/night-run.jpg') },
    },
  });
  assert.equal(up.status(), 201);
  const photo = await up.json();
  assert.equal((await p.request.get(base + photo.uploadUrl)).status(), 200);
  const stats = await (await p.request.get(base + '/api/admin/daily')).json();
  console.log('DAILY', stats[0]);
  for (const [k, n] of Object.entries({ signup: 2, invite: 1, group: 1, donate: 1, archive: 2 }))
    assert.equal(stats[0][k], n);
  console.log('PASS image upload, totals');
  const missing = await p.request.post(base + '/api/recovery', { data: { email: 'nobody@example.test' } });
  assert.equal(missing.status(), 202);
  assert.deepEqual(await missing.json(), { ok: true });
  const file = { name: 'pic.jpg', mimeType: 'image/jpeg', buffer: fs.readFileSync('public/night-run.jpg') };
  const dummy = dir + '/public/uploads/limit.jpg';
  fs.writeFileSync(dummy, '');
  fs.truncateSync(dummy, Math.ceil(0.075 * 1024 ** 3));
  const quotaPost = await db.post.create({
    data: { uploadUrl: '/api/uploads/limit.jpg', uploadType: 'image', groupId: group.id, authorId: beta.id },
  });
  const full = await r.request.post(base + rest + '/upload', { multipart: { file } });
  assert.equal(full.status(), 507);
  assert.match((await full.json()).error, /Your storage/);
  const groupFull = await p.request.post(base + rest + '/upload', { multipart: { file } });
  assert.equal(groupFull.status(), 507);
  assert.match((await groupFull.json()).error, /group/);
  const linkPost = await db.post.create({
    data: { url: clips[0][1], mediaKey: '', authorId: beta.id, groupId: group.id },
  });
  const rejected = await r.request.post(base + '/api/fetch-medal', {
    data: { url: linkPost.url, postId: linkPost.id },
  });
  assert.match((await rejected.json()).error, /storage limit/);
  const fresh = await db.post.create({
    data: { url: 'https://medal.tv/games/valorant/clips/jTBFnLKdLy15K?test=quota', groupId:group.id, authorId:beta.id, mediaKey:'' }
  });
  const reqUrl = base + '/api/fetch-medal';
  const result = await r.request.post(reqUrl,{data:{url:fresh.url, postId:fresh.id}});
  assert.equal(result.status(),202);
  await wait(800);
  const blocked = await (await r.request.get(reqUrl+'?postId='+fresh.id+'&url='+encodeURIComponent(fresh.url))).json();
  assert.match(blocked.error,/storage limit/);
  await db.post.delete({ where: { id: quotaPost.id } });
  fs.unlinkSync(dummy);
  assert((await r.request.get(base + photo.uploadUrl)).ok());
  console.log('PASS user + group storage and cached archive cap');
  for (const [url, data] of [
    ['/api/auth/register', {}],
    [rest + '/posts', {}],
    ['/api/fetch-medal', {}],
  ]) {
    let status;
    for (let n = 0; n < 62; n++) {
      status = (await p.request.post(base + url, { data })).status();
      if (status === 429) break;
    }
    assert.equal(status, 429, url);
  }
  console.log('PASS signup, post and archive rate limits');
})()
  .catch(async (e) => {
    console.error(
      'Test failed',
      e.message.split('Call log')[0].replace(/#[0-9a-f]{64}/g, '#hidden'),
      e.stack
        .split('\n')
        .filter((l) => l.includes('public-launch.cjs'))
        .slice(-1),
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    app?.kill();
    smtp.close();
    pay.close();
    await browser?.close();
    await db?.$disconnect();
    if (started) docker('stop', container);
  });
