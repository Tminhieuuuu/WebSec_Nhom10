import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import test from 'node:test';
import { getModelToken } from '@nestjs/mongoose';

test('SecureDocs · 6 API tài liệu của Minh', async (t) => {
  assert.match(process.env.DB_NAME ?? '', /_test$/, 'Chỉ dùng cơ sở dữ liệu thử nghiệm');
  Object.assign(process.env, {
    NODE_ENV: 'test',
    JWT_ACCESS_SECRET: randomBytes(48).toString('hex'),
    JWT_REFRESH_SECRET: randomBytes(48).toString('hex'),
    MAX_FILE_SIZE_BYTES: '1048576',
  });
  const { createApp } = await import('./dist/bootstrap.js');
  const app = await createApp();
  app.useLogger(['error']);
  t.after(() => app.close());
  await app.listen(0, '127.0.0.1');
  let base = (await app.getUrl()) + '/api';
  const documents = app.get(getModelToken('Document'));
  const shares = app.get(getModelToken('DocumentShare'));
  const audit = app.get(getModelToken('AuditLog'));
  const events = app.get(getModelToken('SecurityEvent'));
  const db = app.get((await import('./dist/database.js')).MariaDatabase);
  const suffix = randomBytes(5).toString('hex');
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  );
  const bytes = Buffer.concat([png, Buffer.alloc(270000, 42)]);
  const docs = '/documents';

  async function request(token, path, method = 'GET', data, status = 200) {
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    const multipart = data instanceof FormData;
    if (data && !multipart) headers['Content-Type'] = 'application/json';
    const response = await fetch(base + path, {
      method,
      headers,
      body: multipart ? data : JSON.stringify(data),
      signal: AbortSignal.timeout(10000),
    });
    if (response.status !== status) {
      assert.fail(
        method +
          ' ' +
          path +
          ' → ' +
          response.status +
          ', expected ' +
          status +
          (response.status >= 400 ? ' ' + (await response.text()).slice(0, 200) : ''),
      );
    }
    if (path.endsWith('/download') && status === 200) return response;
    const raw = await response.text();
    if (status === 204) return assert.equal(raw, '');
    assert.doesNotMatch(raw, /passwordHash|_mongoBson|tokenHash/);
    return JSON.parse(raw);
  }
  function upload(fields, content = png, filename = 'minh.png', type = 'image/png') {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    if (content) form.set('file', new Blob([content], { type }), filename);
    return form;
  }
  const account = (name) =>
    request(
      null,
      '/auth/register',
      'POST',
      {
        name,
        email: name + suffix + '@example.test',
        password: 'Aa8!' + randomBytes(16).toString('hex'),
      },
      201,
    );
  const owner = await account('Owner');
  const other = await account('Reader');
  const a = owner.accessToken,
    b = other.accessToken;
  const folder = await request(a, '/folders', 'POST', { name: 'Minh ' + suffix }, 201);
  const title = 'Plan [A] ' + suffix;
  const fields = {
    title,
    folderId: folder.id,
    classification: 'CONFIDENTIAL',
    description: 'Test document',
  };
  const doc = await request(a, docs, 'POST', upload(fields, bytes), 201);
  const path = docs + '/' + doc.id;
  const download = path + '/download';

  await t.test('POST /documents lưu tệp nhiều phần và gán đúng chủ sở hữu', async () => {
    assert.equal(doc.ownerId, owner.user.id);
    assert.equal(doc.folderId, folder.id);
    assert.equal(doc.status, 'ACTIVE');
    assert.equal(doc.file.sha256, createHash('sha256').update(bytes).digest('hex'));
    assert.equal(doc.file.size, bytes.length);
    assert.equal(doc.file.mimeType, 'image/png');
    assert.equal(
      (await db.read('SELECT partNo FROM documentfilechunks WHERE documentId=?', [doc.id])).length,
      2,
    );
  });
  await t.test('GET /documents/:id trả về đúng tài liệu', async () => {
    assert.deepEqual(await request(a, path), doc);
    await request(a, docs + '/bad', 'GET', undefined, 400);
    await request(a, docs + '/' + randomBytes(12).toString('hex'), 'GET', undefined, 404);
  });
  await t.test('GET /documents/:id/download trả đúng tên, kích thước và nội dung', async () => {
    const response = await request(a, download);
    assert.equal(response.headers.get('content-type'), 'image/png');
    assert.equal(response.headers.get('content-length'), String(bytes.length));
    assert.match(response.headers.get('content-disposition'), /^attachment;.*minh\.png$/);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
  });
  await t.test('Cả 6 API yêu cầu đăng nhập', async () => {
    for (const [method, url] of [
      ['GET', docs],
      ['POST', docs],
      ['GET', path],
      ['GET', download],
      ['PATCH', path],
      ['DELETE', path],
    ]) {
      await request(null, url, method, undefined, 401);
    }
  });
  await t.test('GET /documents phân trang, tìm kiếm, lọc và sắp xếp', async () => {
    const next = await request(a, docs, 'POST', upload({ title: 'Alpha', folderId: '' }), 201);
    assert.equal(next.folderId, null);
    const list = await request(a, docs + '?sortBy=title&sortOrder=asc&limit=1&page=2');
    assert.deepEqual(list, { items: [doc], total: 2, page: 2, pages: 2, limit: 1 });
    const q =
      '?folderId=' + folder.id + '&classification=CONFIDENTIAL&search=' + encodeURIComponent('plan [a]');
    assert.deepEqual((await request(a, docs + q)).items, [doc]);
    assert.equal((await request(a, docs + '?search=DOCUMENT')).total, 1);
    assert.equal((await request(b, docs + q)).total, 0);
    await request(a, docs + '/' + next.id, 'DELETE', undefined, 204);
  });
  await t.test('Từ chối tệp sai định dạng, thiếu tệp hoặc vượt dung lượng', async () => {
    await request(a, docs, 'POST', upload(fields, null), 400);
    await request(a, docs, 'POST', upload(fields, png, 'a.pdf', 'application/pdf'), 415);
    await request(a, docs, 'POST', upload(fields, Buffer.alloc(1048577)), 413);
    assert.ok(await events.exists({ type: 'FILE_UPLOAD_BLOCKED', userId: owner.user.id }));
    assert.equal((await request(a, docs)).total, 1);
  });
  await t.test('Chặn truy cập và di chuyển tài liệu sang thư mục của người khác', async () => {
    await request(b, path, 'GET', undefined, 403);
    await request(b, download, 'GET', undefined, 403);
    await request(b, path, 'DELETE', undefined, 403);
    await request(b, docs, 'POST', upload(fields), 403);
    assert.ok(await events.exists({ type: 'ACCESS_DENIED', userId: other.user.id, resourceId: doc.id }));
    const foreign = await request(b, '/folders', 'POST', { name: 'Other' }, 201);
    await request(a, path, 'PATCH', { folderId: foreign.id }, 403);
  });
  await t.test('PATCH /documents/:id cập nhật từng trường và bỏ liên kết thư mục', async () => {
    const updated = await request(a, path, 'PATCH', { title: 'New title', folderId: null });
    assert.equal(updated.title, 'New title');
    assert.equal(updated.folderId, null);
    assert.equal(updated.description, fields.description);
    assert.deepEqual(updated.file, doc.file);
    assert.deepEqual(await request(a, path), updated);
  });
  await t.test('Phân biệt quyền xem, tải xuống, sửa và quyền hết hạn', async () => {
    const grant = await shares.create({
      documentId: doc.id,
      sharedWithUserId: other.user.id,
      sharedBy: owner.user.id,
      permission: 'VIEW',
    });
    assert.equal((await request(b, docs)).total, 1);
    assert.equal((await request(b, path)).id, doc.id);
    await request(b, download, 'GET', undefined, 403);
    const change = (values) => shares.findByIdAndUpdate(grant.id, { $set: values }).exec();
    await change({ permission: 'DOWNLOAD' });
    assert.deepEqual(Buffer.from(await (await request(b, download)).arrayBuffer()), bytes);
    await request(b, path, 'PATCH', { title }, 403);
    await change({ permission: 'EDIT' });
    await request(b, path, 'PATCH', { folderId: null }, 403);
    assert.equal((await request(b, path, 'PATCH', { title })).title, title);
    await request(b, path, 'DELETE', undefined, 403);
    await change({ expiresAt: new Date(Date.now() - 60000) });
    assert.equal((await request(b, docs)).total, 0);
    await request(b, path, 'GET', undefined, 403);
  });
  // Use an independent server for department, validation and deletion checks.
  const second = await createApp();
  t.after(() => second.close());
  second.useLogger(['error']);
  await second.listen(0, '127.0.0.1');
  base = (await second.getUrl()) + '/api';

  await t.test('Quản lý chỉ xem tài liệu cùng phòng ban chưa bị hạn chế', async () => {
    const departments = app.get(getModelToken('Department'));
    const { id: departmentId } = await departments.create({ name: 'Documents ' + suffix, code: 'DOC' + suffix });
    const manager = await account('Manager');
    await app
      .get(getModelToken('User'))
      .findByIdAndUpdate(manager.user.id, { $set: { departmentId, role: 'MANAGER' } })
      .exec();
    const token = manager.accessToken;
    await request(token, path, 'GET', undefined, 403);
    await documents.findByIdAndUpdate(doc.id, { $set: { departmentId } }).exec();
    assert.equal((await request(token, path)).id, doc.id);
    await documents.findByIdAndUpdate(doc.id, { $set: { classification: 'RESTRICTED' } }).exec();
    await request(token, path, 'GET', undefined, 403);
  });
  await t.test('Từ chối dữ liệu không hợp lệ và các trường do máy chủ quản lý', async () => {
    await request(a, docs, 'POST', upload({ ...fields, ownerId: other.user.id }), 400);
    await request(a, docs, 'POST', upload({ ...fields, title: ' ' }), 400);
    for (const body of [
      {},
      { title: ' ' },
      { title: 1 },
      { classification: null },
      { status: 'DELETED' },
      { folderId: 'bad' },
    ]) {
      await request(a, path, 'PATCH', body, 400);
    }
    for (const query of ['page=0', 'limit=101', 'sortBy=other', 'classification=other']) {
      await request(a, docs + '?' + query, 'GET', undefined, 400);
    }
  });
  await t.test('DELETE /documents/:id xóa mềm và ẩn tài liệu khỏi danh sách', async () => {
    await request(a, path, 'DELETE', undefined, 204);
    await request(a, path, 'GET', undefined, 404);
    await request(a, download, 'GET', undefined, 404);
    assert.equal((await request(a, docs)).total, 0);
    assert.equal((await documents.findById(doc.id)).status, 'DELETED');
  });
  await t.test('Ghi nhật ký tạo, tải xuống, sửa và xóa theo tài khoản', async () => {
    const logs = await audit.find({ actorId: owner.user.id, resourceId: doc.id }).exec();
    assert.deepEqual(logs.map((row) => row.action).sort(), [
      'DOCUMENT_CREATED',
      'DOCUMENT_DELETED',
      'DOCUMENT_DOWNLOADED',
      'DOCUMENT_UPDATED',
    ]);
  });
});
