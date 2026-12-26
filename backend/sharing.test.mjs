import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { getModelToken } from '@nestjs/mongoose';

test('SecureDocs · 7 API của Huy', async t => {
  assert.match(process.env.DB_NAME ?? '', /_test$/, 'Chỉ dùng cơ sở dữ liệu thử nghiệm');
  Object.assign(process.env, {
    DB_HOST: '127.0.0.1', NODE_ENV: 'test', CORS_ORIGINS: 'http://127.0.0.1:5173',
    JWT_ACCESS_SECRET: randomBytes(48).toString('hex'),
    JWT_REFRESH_SECRET: randomBytes(48).toString('hex'),
  });
  const { createApp } = await import('./dist/bootstrap.js');
  const app = await createApp();
  t.after(() => app.close());
  app.useLogger(['error']);
  await app.listen(0, '127.0.0.1');
  let base = (await app.getUrl()) + '/api';
  const users = app.get(getModelToken('User'));
  const docs = app.get(getModelToken('Document'));
  const depts = app.get(getModelToken('Department'));
  const shares = app.get(getModelToken('DocumentShare'));
  const audit = app.get(getModelToken('AuditLog'));
  const suffix = randomBytes(5).toString('hex');
  const unknown = randomBytes(12).toString('hex');
  async function request(token, path, method = 'GET', body = undefined, status = 200) {
    const headers = { 'X-Requested-With': 'XMLHttpRequest' };
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body) headers['Content-Type'] = 'application/json';
    const response = await fetch(base + path, { method, headers, body: JSON.stringify(body) });
    const text = await response.text();
    assert.equal(response.status, status, method + ' ' + path + ' → ' + response.status +
      (response.status >= 400 ? ' ' + text.slice(0, 220) : ''));
    if (status === 204) return assert.equal(text, '');
    assert.doesNotMatch(text, /passwordHash|_mongoBson|tokenHash/);
    return JSON.parse(text);
  }
  const account = name => request(null, '/auth/register', 'POST', {
    name, email: name + suffix + '@example.test', password: 'Aa8!' + randomBytes(16).toString('hex'),
  }, 201);
  const owner = await account('Owner');
  const reader = await account('Reader');
  const other = await account('Other');
  const disabled = await account('Disabled');
  await users.findByIdAndUpdate(disabled.user.id, { $set: { status: 'DISABLED' } }).exec();
  const dept = await depts.create({ name: 'QA ' + suffix, code: 'A' + suffix });
  const archived = await depts.create({ name: 'Old ' + suffix, code: 'B' + suffix, status: 'ARCHIVED' });
  const createDoc = (title, fields = {}) => docs.create({
    ownerId: owner.user.id, title, departmentId: dept.id, status: 'ACTIVE', ...fields,
  });
  const doc = await createDoc('Huy ' + suffix);
  const docPath = '/shares/document/' + doc.id;
  const inbox = '/shares/received';
  const a = owner.accessToken, b = reader.accessToken, c = other.accessToken;
  const grant = { sharedWithUserId: reader.user.id, permission: 'VIEW' };
  const future = new Date(Date.now() + 3600000).toISOString();
  const past = new Date(Date.now() - 60000).toISOString();

  await t.test('Cả 7 API đều yêu cầu đăng nhập', async () => {
    for (const [method, path] of [['GET', '/departments'], ['GET', '/shares/recipients'], ['GET', inbox],
      ['GET', docPath], ['POST', docPath], ['PATCH', '/shares/' + unknown], ['DELETE', '/shares/' + unknown]]) {
      await request(null, path, method, undefined, 401);
    }
  });
  await t.test('GET /departments sắp xếp phòng đang hoạt động trước phòng đã lưu trữ', async () => {
    const list = (await request(a, '/departments')).map(d => d.id);
    assert.ok(list.indexOf(dept.id) >= 0 && list.indexOf(archived.id) > list.indexOf(dept.id));
  });
  await t.test('GET /shares/recipients loại chính mình và tài khoản bị khóa', async () => {
    const list = (await request(a, '/shares/recipients')).map(row => row.id);
    assert.ok(list.includes(reader.user.id) && !list.includes(owner.user.id) && !list.includes(disabled.user.id));
  });
  await t.test('Kiểm tra người nhận, quyền, thời hạn, mã tài liệu và phân trang', async () => {
    await request(a, '/shares/document/invalid', 'GET', undefined, 400);
    await request(a, '/shares/document/' + unknown, 'GET', undefined, 404);
    for (const params of ['?page=0', '?limit=101', '?page=-1', '?limit=1.5']) {
      await request(b, inbox + params, 'GET', undefined, 400);
    }
    for (const patch of [{ permission: 'ADMIN' }, { expiresAt: past }, { expiresAt: 'no' },
      { sharedWithUserId: unknown }, { sharedWithUserId: disabled.user.id }, { sharedBy: reader.user.id }]) {
      await request(a, docPath, 'POST', { ...grant, ...patch }, 400);
    }
    await request(a, docPath, 'POST', { ...grant, sharedWithUserId: owner.user.id.toUpperCase() }, 409);
    await request(c, docPath, 'POST', grant, 403);
  });

  // Use a fresh application instance for the sharing flow. The validation cases
  // above have their own 10-request window under the global throttler.
  const flow = await createApp();
  t.after(() => flow.close());
  flow.useLogger(['error']);
  await flow.listen(0, '127.0.0.1');
  base = (await flow.getUrl()) + '/api';
  const created = await request(a, docPath, 'POST', { ...grant, expiresAt: future }, 201);
  const sharePath = '/shares/' + created.id;
  await t.test('POST /shares/document/:documentId cấp quyền và ghi nhật ký', async () => {
    assert.equal(created.sharedBy, owner.user.id);
    assert.equal(created.expiresAt, future);
    assert.equal(created.documentId, doc.id);
    const row = await audit.findOne({ action: 'DOCUMENT_SHARED', resourceId: doc.id }).exec();
    assert.equal(row.details.sharedWithUserId, reader.user.id);
  });
  await t.test('GET /shares/document/:documentId và cấp lại quyền không tạo bản ghi trùng', async () => {
    const second = await request(a, docPath, 'POST', { ...grant, permission: 'EDIT' }, 201);
    assert.equal(second.id, created.id);
    const list = await request(a, docPath);
    assert.equal(list.length, 1);
    assert.equal(list[0].sharedWithUserId.email, reader.user.email);
    assert.equal(list[0].permission, 'EDIT');
    assert.equal(list[0].expiresAt, null);
  });
  await t.test('Quyền EDIT không cho phép chia sẻ tiếp hoặc thu hồi quyền', async () => {
    await request(b, docPath, 'GET', undefined, 403);
    await request(b, docPath, 'POST', { ...grant, sharedWithUserId: other.user.id }, 403);
    await request(b, sharePath, 'PATCH', { permission: 'VIEW' }, 403);
    await request(c, sharePath, 'DELETE', undefined, 403);
  });
  await t.test('PATCH /shares/:shareId cập nhật quyền, đặt và xóa ngày hết hạn', async () => {
    for (const body of [{}, { permission: null }, { permission: 'OWNER' }, { expiresAt: past }]) {
      await request(a, sharePath, 'PATCH', body, 400);
    }
    const result = await request(a, sharePath, 'PATCH', { permission: 'DOWNLOAD', expiresAt: future });
    assert.equal(result.permission, 'DOWNLOAD');
    assert.equal(result.expiresAt, future);
    assert.equal((await request(a, sharePath, 'PATCH', { expiresAt: null })).expiresAt, null);
  });
  await t.test('GET /shares/received chỉ trả quyền còn hiệu lực của đúng người nhận', async () => {
    const deleted = await createDoc('Deleted', { status: 'DELETED' });
    const expired = await createDoc('Expired');
    await shares.create({ ...grant, documentId: deleted.id, sharedBy: owner.user.id });
    await shares.create({ ...grant, documentId: expired.id, sharedBy: owner.user.id, expiresAt: new Date(past) });
    const page = await request(b, inbox + '?limit=1');
    assert.equal(page.total, 1);
    assert.equal(page.pages, 1);
    assert.equal(page.items[0].documentId.id, doc.id);
    assert.equal(page.items[0].documentId.title, doc.title);
    assert.deepEqual((await request(b, inbox + '?page=2&limit=1')).items, []);
    assert.equal((await request(c, inbox)).total, 0);
    await request(a, '/shares/document/' + deleted.id, 'POST', grant, 404);
  });
  await t.test('Hai yêu cầu chia sẻ đồng thời chỉ tạo một quyền', async () => {
    const extra = await createDoc('Concurrent');
    const path = '/shares/document/' + extra.id;
    const pair = await Promise.all([request(a, path, 'POST', grant, 201), request(a, path, 'POST', grant, 201)]);
    assert.equal(pair[0].id, pair[1].id);
    assert.equal((await request(a, path)).length, 1);
    assert.equal((await request(b, inbox + '?limit=1')).pages, 2);
    await request(a, '/shares/' + pair[0].id, 'DELETE', undefined, 204);
  });
  await t.test('Quản lý chỉ quản lý chia sẻ cùng phòng và không được xem tài liệu hạn chế', async () => {
    await users.findByIdAndUpdate(other.user.id, { $set: { role: 'MANAGER', departmentId: dept.id } }).exec();
    const restricted = await createDoc('Restricted', { classification: 'RESTRICTED' });
    const outside = await createDoc('Outside', { departmentId: archived.id });
    assert.equal((await request(c, docPath)).length, 1);
    await request(c, '/shares/document/' + restricted.id, 'GET', undefined, 403);
    await request(c, '/shares/document/' + outside.id, 'GET', undefined, 403);
    await users.findByIdAndUpdate(other.user.id, { $set: { role: 'ADMIN' } }).exec();
    assert.deepEqual(await request(c, '/shares/document/' + restricted.id), []);
  });
  await t.test('DELETE /shares/:shareId trả 204 và loại tài liệu khỏi danh sách nhận', async () => {
    await request(a, sharePath, 'DELETE', undefined, 204);
    await request(a, sharePath, 'DELETE', undefined, 404);
    await request(a, sharePath, 'PATCH', { permission: 'EDIT' }, 404);
    assert.equal((await request(b, inbox)).total, 0);
    assert.deepEqual(await request(a, docPath), []);
  });
});
