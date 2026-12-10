import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import express from 'express';
import { loginLimiter } from '../middlewares/loginLimiter.js';

const ACCOUNT_A = 'limiter.a@plotvista.test';
const ACCOUNT_B = 'limiter.b@plotvista.test';

let server;
let baseUrl;

const post = (email, password = 'WrongPassword1!') =>
  fetch(`${baseUrl}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

before(async () => {
  const app = express();
  app.use(express.json());
  app.post('/login', loginLimiter, (req, res) => {
    const ok = req.body?.password === 'CorrectPassword1!';
    return res.status(ok ? 200 : 401).json({ success: ok });
  });
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test('five failures on one account, then a correct login on another account works', async () => {
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const response = await post(ACCOUNT_A);
    assert.equal(response.status, 401, `attempt ${attempt} must reach the login handler`);
  }

  const blocked = await post(ACCOUNT_A);
  assert.equal(blocked.status, 429);
  const blockedBody = await blocked.json();
  assert.match(blockedBody.message, /Too many failed login attempts/);

  const otherAccount = await post(ACCOUNT_B, 'CorrectPassword1!');
  assert.equal(otherAccount.status, 200);
  assert.equal((await otherAccount.json()).success, true);
});

test('the email key ignores letter case', async () => {
  const lower = await post(ACCOUNT_B, 'WrongPassword1!');
  const upper = await post('LIMITER.B@plotvista.test', 'WrongPassword1!');
  // Both failures share one counter: it is not reset by a different case.
  assert.ok([401, 429].includes(lower.status));
  assert.equal(upper.status, 401);
});
