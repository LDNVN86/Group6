import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../src/app.js';

let server;
let baseUrl;

async function apiFetch(path, options = {}) {
  const res = await fetch(`${baseUrl}/api/v1${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });
  const body = await res.json();
  return { status: res.status, body };
}

test.before(async () => {
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('AC: Member login, profile/posts, suspended login block, and Admin toggle status', async () => {
  // 1. Suspended user cannot log in
  const suspendedLogin = await apiFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'hoa.le@example.com', password: 'Member123!' }),
  });
  assert.equal(suspendedLogin.status, 403);

  // 2. Active member logs in and inspects own account + posts
  const memberLogin = await apiFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'linh.nguyen@example.com', password: 'Member123!' }),
  });
  assert.equal(memberLogin.status, 200);
  const memberToken = memberLogin.body.data.accessToken;

  const meRes = await apiFetch('/auth/me', {
    headers: { Authorization: `Bearer ${memberToken}` },
  });
  assert.equal(meRes.status, 200);
  assert.equal(meRes.body.data.roleName, 'MEMBER');
  assert.ok(meRes.body.data.blogs.length >= 1);
  assert.ok(meRes.body.data.videos.length >= 1);

  // 3. Public feed shows active member posts and excludes suspended member (user_id=4)
  const publicBefore = await apiFetch('/posts?limit=50');
  assert.equal(publicBefore.status, 200);
  assert.ok(publicBefore.body.data.items.some((p) => p.author_id === 2));
  assert.ok(!publicBefore.body.data.items.some((p) => p.author_id === 4));

  // 4. Admin logs in, searches/filters members, inspects member 2, and suspends member 2
  const adminLogin = await apiFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@veganplatform.com', password: 'Admin123!' }),
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.body.data.accessToken;

  const listSuspended = await apiFetch('/admin/users?status=SUSPENDED', {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(listSuspended.status, 200);
  assert.equal(listSuspended.body.data.items.length, 1);
  assert.equal(listSuspended.body.data.items[0].email, 'hoa.le@example.com');

  const inspectMember2 = await apiFetch('/admin/users/2', {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(inspectMember2.status, 200);
  assert.ok(inspectMember2.body.data.blogs.length >= 1);

  const suspendRes = await apiFetch('/admin/users/2/status', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ status: 'SUSPENDED' }),
  });
  assert.equal(suspendRes.status, 200);
  assert.equal(suspendRes.body.data.status, 'SUSPENDED');

  // 5. Once suspended, member 2 cannot post, cannot log in, and posts are hidden from public feed
  const blockedPost = await apiFetch('/posts/blogs', {
    method: 'POST',
    headers: { Authorization: `Bearer ${memberToken}` },
    body: JSON.stringify({ title: 'Blocked', content: 'Should fail' }),
  });
  assert.equal(blockedPost.status, 403);

  const blockedLogin = await apiFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'linh.nguyen@example.com', password: 'Member123!' }),
  });
  assert.equal(blockedLogin.status, 403);

  const publicWhileSuspended = await apiFetch('/posts?limit=50');
  assert.ok(!publicWhileSuspended.body.data.items.some((p) => p.author_id === 2));

  // 6. Admin reactivates member 2 -> can log in, post, and posts are viewable again
  const reactivateRes = await apiFetch('/admin/users/2/status', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ status: 'ACTIVE' }),
  });
  assert.equal(reactivateRes.status, 200);
  assert.equal(reactivateRes.body.data.status, 'ACTIVE');

  const reloginRes = await apiFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'linh.nguyen@example.com', password: 'Member123!' }),
  });
  assert.equal(reloginRes.status, 200);
  const newToken = reloginRes.body.data.accessToken;

  const createBlogRes = await apiFetch('/posts/blogs', {
    method: 'POST',
    headers: { Authorization: `Bearer ${newToken}` },
    body: JSON.stringify({ title: 'Reactivated Blog', content: 'Back online!' }),
  });
  assert.equal(createBlogRes.status, 201);

  const publicAfterReactivate = await apiFetch('/posts?limit=50');
  assert.ok(publicAfterReactivate.body.data.items.some((p) => p.author_id === 2));

  // 7. Logout revokes token
  const logoutRes = await apiFetch('/auth/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${newToken}` },
  });
  assert.equal(logoutRes.status, 200);

  const afterLogoutMe = await apiFetch('/auth/me', {
    headers: { Authorization: `Bearer ${newToken}` },
  });
  assert.equal(afterLogoutMe.status, 401);
});
