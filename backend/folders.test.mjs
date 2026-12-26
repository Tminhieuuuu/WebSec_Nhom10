import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import mysql from 'mysql2/promise';

test('SecureDocs · năm API thư mục của Minh', async (t) => {
  const env = process.env;
  assert.ok(env.DB_NAME?.endsWith('_test'), 'Cần cơ sở dữ liệu thử có đuôi _test');
  env.NODE_ENV = 'test';
  env.JWT_ACCESS_SECRET = randomBytes(40).toString('hex');
  env.JWT_REFRESH_SECRET = randomBytes(40).toString('hex');
  const { createApp } = await import('./dist/bootstrap.js');
  const app = await createApp();
  app.useLogger(['error']);
  t.after(() => app.close());
  const db = await mysql.createConnection({
    host: '127.0.0.1',
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    port: Number(env.DB_PORT || 3306),
  });
  t.after(() => db.end());
  await app.listen(0, '127.0.0.1');
  const origin = await app.getUrl();

  async function check(method, path, status, token, body) {
    const headers = {};
    if (body) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = 'Bearer ' + token;
    const response = await fetch(origin + '/api/' + path, {
      method,
      headers,
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    assert.equal(response.status, status, method + ' ' + path + ' → ' + response.status);
    const raw = await response.text();
    assert.doesNotMatch(raw, /passwordHash|_mongoBson|tokenHash|refreshToken/);
    if (status === 204) assert.equal(raw, '');
    return raw && JSON.parse(raw);
  }

  async function account() {
    const email = randomBytes(12).toString('hex') + '@example.test';
    const password = 'Aa1!' + randomBytes(14).toString('hex');
    await check('POST', 'auth/register', 201, null, { name: 'Minh Test', email, password });
    return check('POST', 'auth/login', 200, null, { email, password });
  }

  const { user, accessToken: token } = await account();
  const { accessToken: other } = await account();
  const base = 'folders';
  const name = 'Thu muc nhom 10';
  const renamed = 'Tai lieu nhom 10';
  const create = (data, status = 201) => check('POST', base, status, token, data);
  const path = (id) => base + '/' + id;
  let folder;

  await t.test('POST /api/folders → 201', async () => {
    folder = await create({ name: '  ' + name + '  ' });
    assert.match(folder.id, /^[a-f0-9]{24}$/);
    assert.equal(folder.ownerId, user.id);
    assert.equal(folder.parentId, null);
    assert.equal(folder.name, name);
  });
  const url = path(folder.id);
  await t.test('GET /api/folders → 200, chỉ liệt kê thư mục của mình', async () => {
    assert.deepEqual(await check('GET', base, 200, token), [folder]);
    assert.deepEqual(await check('GET', base, 200, other), []);
  });
  await t.test('GET /api/folders/:id → 200', async () => {
    assert.deepEqual(await check('GET', url, 200, token), folder);
  });
  await t.test('PATCH /api/folders/:id → 200, lưu tên mới', async () => {
    const data = await check('PATCH', url, 200, token, { name: renamed });
    assert.equal(data.id, folder.id);
    assert.equal(data.name, renamed);
    assert.deepEqual(await check('GET', url, 200, token), data);
  });
  await t.test('Cả năm API yêu cầu đăng nhập', async () => {
    for (const [method, route] of [
      ['GET', base],
      ['POST', base],
      ['GET', url],
      ['PATCH', url],
      ['DELETE', url],
    ]) {
      await check(method, route, 401);
    }
  });
  await t.test('Chặn người khác đọc, sửa, xóa và tạo thư mục con', async () => {
    await check('GET', url, 403, other);
    await check('PATCH', url, 403, other, { name });
    await check('DELETE', url, 403, other);
    await check('POST', base, 403, other, { name, parentId: folder.id });
    const [events] = await db.execute('SELECT _id FROM securityevents WHERE type=? AND resourceId=?', [
      'ACCESS_DENIED',
      folder.id,
    ]);
    assert.equal(events.length, 3);
  });
  await t.test('Trùng tên trong cùng thư mục → 409, khác chủ sở hữu → 201', async () => {
    await create({ name: renamed }, 409);
    const copy = await check('POST', base, 201, other, { name: renamed });
    await check('DELETE', path(copy.id), 204, other);
  });
  await t.test('Dữ liệu sai hoặc thiếu → 400', async () => {
    for (const input of [
      {},
      { name: '   ' },
      { name: 45 },
      { name: 'a'.repeat(121) },
      { name, ownerId: user.id },
      { name, parentId: 'bad' },
    ]) {
      await create(input, 400);
    }
    for (const input of [{}, { name: null }, { name: ' ' }])
      await check('PATCH', url, 400, token, input);
    await check('GET', path('bad'), 400, token);
  });
  await t.test('Không cho phép vòng lặp hoặc xóa thư mục có thư mục con', async () => {
    const child = await create({ name, parentId: folder.id });
    assert.equal(child.parentId, folder.id);
    await create({ name, parentId: folder.id }, 409);
    await check('DELETE', url, 409, token);
    await check('PATCH', url, 409, token, { parentId: folder.id });
    await check('PATCH', url, 409, token, { parentId: child.id.toUpperCase() });
    const moved = await check('PATCH', path(child.id), 200, token, { parentId: null });
    assert.equal(moved.parentId, null);
    assert.equal(moved.name, name);
    await check('PATCH', path(child.id), 409, token, { name: renamed });
    await check('DELETE', path(child.id), 204, token);
  });
  await t.test('Hai yêu cầu đồng thời không tạo trùng tên ở cấp gốc', async () => {
    const responses = await Promise.all(
      [1, 2].map(() =>
        fetch(origin + '/api/folders', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'Thư mục mới' }),
          signal: AbortSignal.timeout(8000),
        }),
      ),
    );
    assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
    const [created] = await Promise.all(
      responses.sort((a, b) => a.status - b.status).map((r) => r.json()),
    );
    await check('DELETE', path(created.id), 204, token);
  });
  const documentId = randomBytes(12).toString('hex');
  await t.test('Tài liệu đang dùng chặn xóa, tài liệu đã xóa được giữ lại', async () => {
    await db.execute(
      'INSERT INTO documents (_id, ownerId, folderId, status, _mongoBson) VALUES (?, ?, ?, ?, ?)',
      [documentId, user.id, folder.id, 'ACTIVE', Buffer.from([5, 0, 0, 0, 0])],
    );
    await check('DELETE', url, 409, token);
    await db.execute('UPDATE documents SET status = ? WHERE _id = ?', ['DELETED', documentId]);
  });
  await t.test('DELETE /api/folders/:id → 204, đọc lại → 404', async () => {
    await check('DELETE', url, 204, token);
    await check('GET', url, 404, token);
    const [[doc]] = await db.execute('SELECT folderId FROM documents WHERE _id = ?', [documentId]);
    assert.equal(doc.folderId, null);
    const [logs] = await db.execute(
      'SELECT action FROM auditlogs WHERE resourceId = ? AND actorId = ? ORDER BY action',
      [folder.id, user.id],
    );
    assert.deepEqual(
      logs.map((row) => row.action),
      ['FOLDER_CREATED', 'FOLDER_DELETED', 'FOLDER_UPDATED'],
    );
  });
});
