const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');
const eventRoutes = require('../src/routes/events');
const registrationRoutes = require('../src/routes/registrations');
const userRoutes = require('../src/routes/users');
const pool = require('../src/db');
const userController = require('../src/controllers/userController');

const secret = 'eventflow-auth-test-secret';
const app = express();
let server;
let baseUrl;

app.use(express.json());
app.use('/api/events', eventRoutes);
app.use('/api/registrations', registrationRoutes);
app.use('/api/users', userRoutes);

before(async () => {
  process.env.JWT_SECRET = secret;
  server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close(error => (error ? reject(error) : resolve()));
  });
});

const makeToken = (role = 'participant', key = secret) =>
  jwt.sign({ id: 1, email: 'test@example.com', role }, key, { expiresIn: '5m' });

const request = (path, { method = 'GET', token, body } = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
};

test('protected routes return 401 without a token', async () => {
  const cases = [
    ['POST', '/api/events'],
    ['PUT', '/api/events/1'],
    ['DELETE', '/api/events/1'],
    ['POST', '/api/registrations'],
    ['DELETE', '/api/registrations/1'],
    ['GET', '/api/registrations/me'],
    ['GET', '/api/users/me'],
  ];

  for (const [method, path] of cases) {
    const response = await request(path, { method });
    assert.equal(response.status, 401, `${method} ${path}`);
  }
});

test('a valid signed JWT works without calling the login route', async () => {
  const response = await request('/api/users/me', { token: makeToken() });

  assert.equal(response.status, 200);
  assert.equal((await response.json()).user.id, 1);
});

test('malformed authorization headers and forged JWTs return 401', async () => {
  const malformedHeader = await fetch(`${baseUrl}/api/users/me`, {
    headers: { Authorization: `Token ${makeToken()}` },
  });
  const forgedToken = await request('/api/users/me', {
    token: makeToken('participant', 'wrong-secret'),
  });

  assert.equal(malformedHeader.status, 401);
  assert.equal(forgedToken.status, 401);
});

test('event write routes require organizers and registration routes require participants', async () => {
  const participantOnEvents = await request('/api/events', {
    method: 'POST',
    token: makeToken('participant'),
    body: {},
  });
  const organizerOnRegistrations = await request('/api/registrations', {
    method: 'POST',
    token: makeToken('organizer'),
    body: {},
  });
  const organizerOnEvents = await request('/api/events', {
    method: 'POST',
    token: makeToken('organizer'),
    body: {},
  });
  const participantOnRegistrations = await request('/api/registrations', {
    method: 'POST',
    token: makeToken('participant'),
    body: {},
  });

  assert.equal(participantOnEvents.status, 403);
  assert.equal(organizerOnRegistrations.status, 403);
  assert.equal(organizerOnEvents.status, 400);
  assert.equal(participantOnRegistrations.status, 400);
});

test('public registration ignores a requested organizer role', async () => {
  const originalQuery = pool.query;
  let insertedRole;
  let responseBody;
  let responseStatus;
  pool.query = async (query, values) => {
    assert.match(query, /INSERT INTO users/);
    insertedRole = values[3];
    return { rows: [{ id: 2, name: 'Test', email: 'test@example.com', role: 'participant' }] };
  };
  const response = {
    status(statusCode) {
      responseStatus = statusCode;
      return this;
    },
    json(body) {
      responseBody = body;
    },
  };

  try {
    await userController.register({
      body: {
        name: 'Test',
        email: 'test@example.com',
        password: 'password',
        role: 'organizer',
      },
    }, response);
  } finally {
    pool.query = originalQuery;
  }

  assert.equal(insertedRole, undefined);
  assert.equal(responseStatus, 201);
  assert.equal(responseBody.user.role, 'participant');
});
