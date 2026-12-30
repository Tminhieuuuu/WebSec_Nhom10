import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import mysql from 'mysql2/promise';

test('SecureDocs · 19 API của Hiếu', async t => {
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

  async function check(path, status, { body, bearer, cookie, method = body ? 'POST' : 'GET' } = {}) {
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

  await t.test('POST /api/auth/refresh → 200, cookie đã dùng chỉ được chấp nhận một lần', async () => {
    const oldCookie = login.cookie;
    const result = await check('/api/auth/refresh', 200, { cookie: oldCookie, method: 'POST' });
    login = await session(result);
    assert.ok(login.cookie !== oldCookie);
    await check('/api/auth/refresh', 401, { cookie: oldCookie, method: 'POST' });
    await check('/api/auth/refresh', 401, { method: 'POST' });
  });
  await t.test('GET /api/departments yêu cầu đăng nhập và trả danh sách phòng ban', async () => {
    await check('/api/departments', 401);
    const { data } = await check('/api/departments', 200, { bearer: login.bearer });
    assert.ok(Array.isArray(data));
  });
  await t.test('Các API quản trị yêu cầu quyền ADMIN', async () => {
    await check('/api/admin/users', 401);
    const bearer = login.bearer;
    for (const path of ['/api/admin/users', '/api/admin/audit-logs', '/api/admin/security/events', '/api/admin/security/summary']) {
      await check(path, 403, { bearer });
    }
    await check('/api/departments', 403, { bearer, body: { name: 'Test', code: 'TEST' } });
  });

  // Create a unique fixture in the test database without adding a privileged registration route.
  const { UsersService } = await import('./dist/users.service.js');
  const users = app.get(UsersService);
  const adminEmail = 'admin-' + email;
  const admin = await users.createManaged({ name: 'Test Admin', email: adminEmail, password, role: 'ADMIN' });
  try {
    const { data: signedIn } = await check('/api/auth/login', 200, { body: { email: adminEmail, password } });
    const bearer = signedIn.accessToken;
    const request = async (path, method = 'GET', body, status = 200) =>
      (await check('/api' + path, status, { bearer, body, method })).data;
    const managedEmail = 'user-' + email;
    let managedId, departmentId;

    await t.test('POST, GET /api/admin/users và GET /api/admin/users/:id', async () => {
      const person = { name: 'Test Manager', role: 'MANAGER', email: managedEmail, password };

      await request('/admin/users', 'POST', { ...person, name: '  ' }, 400);
      const created = await request('/admin/users', 'POST', person, 201);
      managedId = created.id;
      assert.equal(created.role, 'MANAGER');
      const result = await request('/admin/users?limit=1&role=MANAGER&search=' + encodeURIComponent(managedEmail));
      assert.equal(result.total, 1);
      assert.equal(result.items[0].id, managedId);
      assert.equal((await request('/admin/users/' + managedId)).email, managedEmail);
      await request('/admin/users/invalid', 'GET', undefined, 400);
      await request('/admin/users', 'POST', person, 409);
      await request('/admin/users/' + admin.id, 'DELETE', undefined, 403);
      await request('/admin/users/' + admin.id.toUpperCase(), 'PATCH', { status: 'DISABLED' }, 403);
    });
    await t.test('POST /api/departments và GET /api/departments/:id', async () => {
      const body = { name: 'Phòng ' + id, code: id, managerId: managedId };
      const department = await request('/departments', 'POST', body, 201);
      departmentId = department.id;
      assert.equal(department.code, id.toUpperCase());
      assert.equal(department.managerId, managedId);
      assert.equal((await request('/admin/users/' + managedId)).departmentId, departmentId);
      const detail = await check('/api/departments/' + departmentId, 200, { bearer: login.bearer });
      assert.equal(detail.data.name, body.name);
      await request('/departments', 'POST', { ...body, managerId: null }, 409);
      await request('/departments', 'POST', { ...body, managerId: login.user.id }, 400);
      await request('/departments/invalid', 'GET', undefined, 400);
      await request('/departments/' + randomBytes(12).toString('hex'), 'GET', undefined, 404);
    });
    await t.test('PATCH và DELETE /api/departments/:id cập nhật và lưu trữ phòng ban', async () => {
      const path = '/departments/' + departmentId;
      const name = 'Đã cập nhật ' + id;
      await request(path, 'PATCH', { name: null }, 400);
      await request(path, 'PATCH', { code: null }, 400);
      assert.equal((await request(path, 'PATCH', { name })).name, name);
      assert.equal((await request(path, 'DELETE')).status, 'ARCHIVED');
      assert.equal((await request('/admin/users/' + managedId)).departmentId, null);
      await request('/admin/users/' + managedId, 'PATCH', { departmentId }, 400);
    });
    await t.test('PATCH và DELETE /api/admin/users/:id cập nhật và vô hiệu hóa tài khoản', async () => {
      const path = '/admin/users/' + managedId;
      await request(path, 'PATCH', { status: null }, 400);
      await request(path, 'PATCH', { role: null }, 400);
      assert.equal((await request(path, 'PATCH', { role: 'EMPLOYEE' })).role, 'EMPLOYEE');
      assert.equal((await request(path, 'DELETE')).status, 'DISABLED');
      assert.equal((await request(path)).status, 'DISABLED');
    });
    await t.test('GET /api/activity lọc theo người thực hiện, GET /api/admin/audit-logs trả về chi tiết', async () => {
      const own = await request('/activity?search=' + encodeURIComponent(adminEmail));
      assert.ok(own.items.length >= 6 && own.items.every(row => row.actorId === admin.id));
      const other = await check('/api/activity?search=' + managedId, 200, { bearer: login.bearer });
      assert.equal(other.data.total, 0);
      const entries = await request('/admin/audit-logs?action=USER_ROLE_CHANGED&search=' + managedId);
      assert.equal(entries.total, 1);
      assert.equal(entries.items[0].actorId.email, adminEmail);
      assert.deepEqual(entries.items[0].details, { from: 'MANAGER', to: 'EMPLOYEE' });
    });
    await t.test('GET /api/admin/security/events và /api/admin/security/summary', async () => {
      const events = await request('/admin/security/events?type=PRIVILEGE_VIOLATION&severity=HIGH&limit=2');
      assert.ok(events.total >= 5);
      assert.equal(events.items.length, 2);
      assert.ok(events.items.every(event => event.type === 'PRIVILEGE_VIOLATION' && event.userId?.id));
      const summary = await request('/admin/security/summary');
      assert.ok(summary.cards.failedLogins >= 1 && summary.cards.accessDenied >= 5);
      for (const series of [summary.overTime, summary.byType, summary.bySeverity]) {
        assert.equal(series.reduce((sum, item) => sum + item.count, 0), summary.cards.total);
      }
      await request('/admin/security/events?limit=101', 'GET', undefined, 400);
    });
  } finally {
    await users.disable(admin.id);
  }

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
