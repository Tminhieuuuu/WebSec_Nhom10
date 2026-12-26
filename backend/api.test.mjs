import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import mysql from 'mysql2/promise';

test('SecureDocs · năm API của Hiếu', async t => {
  const env = process.env;
  assert.ok(env.DB_NAME?.endsWith('_test'), 'Chỉ chạy kiểm thử trên CSDL riêng có đuôi _test');
  env.NODE_ENV = 'test';
  env.JWT_ACCESS_SECRET = randomBytes(40).toString('hex');
  env.JWT_REFRESH_SECRET = randomBytes(40).toString('hex');
  env.JWT_ACCESS_TTL_SECONDS = '900';
  const { createApp } = await import('./dist/bootstrap.js');
  const app = await createApp();
  app.useLogger(['error']);
  t.after(() => app.close());
  const db = await mysql.createConnection({
    host: '127.0.0.1', user: env.DB_USER, password: env.DB_PASSWORD,
    database: env.DB_NAME, port: Number(env.DB_PORT || 3306),
  });
  t.after(() => db.end());
  await app.listen(0, '127.0.0.1');
  const origin = await app.getUrl();
  const id = randomBytes(10).toString('hex');
  const agent = 'SecureDocs-test-' + id;
  const email = id + '@example.test';
  const password = 'Aa1!' + randomBytes(14).toString('hex');
  const profile = { name: '  Hiếu Kiểm Thử  ', email, password };
  const jwt = new JwtService();
  let registered, login;

  async function check(path, status, { body, bearer, cookie } = {}) {
    const method = body ? 'POST' : 'GET';
    const headers = { 'User-Agent': agent };
    if (body) headers['Content-Type'] = 'application/json';
    if (bearer) headers.Authorization = 'Bearer ' + bearer;
    if (cookie) headers.Cookie = cookie;
    const res = await fetch(origin + path, {
      method, headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(8000),
    });
    assert.equal(res.status, status, method + ' ' + path + ' returned ' + res.status);
    const text = await res.text();
    assert.ok(!/passwordHash|_mongoBson|tokenHash|refreshToken/.test(text) && !text.includes(password));
    if (status === 204) assert.equal(text, '');
    const data = text && JSON.parse(text);
    const setCookie = res.headers.get('set-cookie');
    if (status >= 400) {
      assert.equal(setCookie, null);
      assert.ok(!data.accessToken);
    }
    return { data, setCookie };
  }

  async function session({ data, setCookie }) {
    assert.equal(data.user.name, profile.name.trim());
    assert.equal(data.user.email, email);
    assert.equal(data.user.role, 'EMPLOYEE');
    assert.equal(data.user.status, 'ACTIVE');
    assert.equal(data.expiresIn, 900);
    const access = jwt.verify(data.accessToken, { secret: env.JWT_ACCESS_SECRET });
    assert.equal(access.type, 'access');
    assert.equal(access.sub, data.user.id);
    for (const flag of ['HttpOnly', 'SameSite=Strict', 'Path=/api/auth', 'securedocs_refresh=']) {
      assert.ok(setCookie.includes(flag));
    }
    const cookie = setCookie.split(';')[0];
    const token = cookie.split('=')[1];
    const refresh = jwt.verify(token, { secret: env.JWT_REFRESH_SECRET });
    assert.equal(refresh.type, 'refresh');
    assert.equal(refresh.sub, data.user.id);
    const [[row]] = await db.execute(
      'SELECT tokenHash FROM refreshsessions WHERE sessionId = ? AND userId = ?',
      [refresh.sid, data.user.id],
    );
    assert.ok(row.tokenHash === createHmac('sha256', env.JWT_REFRESH_SECRET).update(token).digest('hex'));
    return { user: data.user, bearer: data.accessToken, cookie, sid: refresh.sid };
  }

  await t.test('GET /api → 200', async () => {
    const { data } = await check('/api', 200);
    assert.equal(data.service, 'securedocs-api');
    assert.equal(data.status, 'ok');
    assert.equal(new Date(data.timestamp).toISOString(), data.timestamp);
  });
  await t.test('POST /api/auth/register → 201, mật khẩu lưu bằng Argon2id', async () => {
    registered = await session(await check('/api/auth/register', 201, { body: profile }));
    const [[row]] = await db.execute('SELECT passwordHash FROM users WHERE email = ?', [email]);
    assert.ok(row.passwordHash.startsWith('$argon2id$') && await argon2.verify(row.passwordHash, password));
  });
  for (const [description, status, patch] of [
    ['Email đã đăng ký', 409, { email: email.toUpperCase() }],
    ['Mật khẩu ngắn', 400, { password: 'short' }],
    ['Tự gán quyền quản trị', 400, { role: 'ADMIN' }],
    ['Email sai định dạng', 400, { email: 'bad' }],
  ]) {
    await t.test(description + ' → ' + status, () =>
      check('/api/auth/register', status, { body: { ...profile, ...patch } }));
  }
  await t.test('POST /api/auth/login → 200, tạo phiên mới', async () => {
    login = await session(await check('/api/auth/login', 200, { body: { email, password } }));
    assert.equal(login.user.id, registered.user.id);
    assert.notEqual(login.sid, registered.sid);
  });
  await t.test('Sai mật khẩu → 401, có ghi sự kiện', async () => {
    await check('/api/auth/login', 401, { body: { email, password: password + 'x' } });
    const [events] = await db.execute('SELECT _id FROM securityevents WHERE type = ? AND userAgent = ?', ['LOGIN_FAILED', agent]);
    assert.equal(events.length, 1);
  });
  await t.test('Thiếu mật khẩu → 400', () => check('/api/auth/login', 400, { body: { email } }));
  await t.test('GET /api/auth/me → 200, chỉ trả thông tin công khai của đúng người dùng', async () => {
    const { data } = await check('/api/auth/me', 200, { bearer: login.bearer });
    const { status, ...user } = login.user;
    assert.deepEqual(data, { user });
  });
  await t.test('Thiếu access token → 401', () => check('/api/auth/me', 401));
  await t.test('Token sai → 401', () => check('/api/auth/me', 401, { bearer: 'invalid' }));
  await t.test('Token đã hết hạn → 401', async () => {
    const bearer = jwt.sign({ sub: login.user.id, type: 'access' }, { secret: env.JWT_ACCESS_SECRET, expiresIn: -1 });
    await check('/api/auth/me', 401, { bearer });
  });
  async function logout(cookie) {
    const { setCookie } = await check('/api/auth/logout', 204, { cookie, body: {} });
    assert.ok(setCookie.startsWith('securedocs_refresh=;') && setCookie.includes('Path=/api/auth'));
    assert.ok(setCookie.includes('HttpOnly') && setCookie.includes('Expires=Thu, 01 Jan 1970'));
  }
  async function sessions() {
    const [rows] = await db.execute('SELECT sessionId FROM refreshsessions WHERE userId = ?', [login.user.id]);
    return rows.map(row => row.sessionId);
  }
  await t.test('POST /api/auth/logout → 204, chỉ thu hồi phiên hiện tại', async () => {
    await logout(login.cookie);
    assert.deepEqual(await sessions(), [registered.sid]);
  });
  await t.test('Đăng xuất lại với cookie cũ → 204', async () => {
    await logout(login.cookie);
    assert.deepEqual(await sessions(), [registered.sid]);
  });
  await t.test('Đăng xuất không có cookie → 204', async () => {
    await logout();
    assert.deepEqual(await sessions(), [registered.sid]);
  });
  await t.test('Đăng xuất phiên đăng ký → 204, không còn phiên làm mới', async () => {
    await logout(registered.cookie);
    assert.deepEqual(await sessions(), []);
  });
});
