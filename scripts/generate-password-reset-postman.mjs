import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const config = {
  forgot_password_url: 'https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/api/forgot_password.php',
  reset_password_url: 'https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/api/reset_password.php',
  login_url: 'https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/api/login.php',
  account_email: 'janedoe@gmail.com',
  new_password: 'NewPassword123!',
  rejected_password: 'AnotherPassword123!',
  expired_reset_token: '',
  expected_reset_token: '',
  reset_token_path: 'reset_token',
  success_message_path: 'message',
  error_message_path: 'Error',
  created_message: '',
  changed_message: '',
  invalid_token_message: '',
  expired_token_message: '',
  reused_token_message: '',
  required_email_message: '',
  invalid_email_message: '',
  login_email_field: 'email',
  login_password_field: 'password',
  login_success_mode: 'token',
  login_success_path: 'auth_token',
  login_success_value: 'true',
  login_success_status: '200',
  login_failure_status: '401',
  login_failure_message_path: 'Error',
  invalid_token_status: '400',
  expired_token_status: '410',
  reused_token_status: '400',
  unknown_email_status: '200',
  unknown_email_message_path: 'message',
  unknown_email_message: 'If an account exists for this email, a password reset request was successfully created. Check your email.',
}

const stages = [
  'request-reset', 'change-password', 'confirm-login', 'invalid-token',
  'expired-token', 'empty-email', 'missing-email', 'invalid-email',
  'unknown-email', 'replay-token', 'unchanged-login', 'rejected-login', 'injection',
]
const ids = Object.fromEntries(stages.map((stage, i) => [stage, `ce281b6a-7fe5-4fbd-a616-${String(i + 1).padStart(12, '0')}`]))
const definitions = String.raw`
const keys = ${JSON.stringify(Object.keys(config))};
const readConfig = key => pm.variables.get(key);
const binding = () => JSON.stringify([pm.info.iteration, keys.map(key => readConfig(key))]);
const save = state => pm.variables.set('_pr_run', JSON.stringify(state));
const state = () => {
  try { return JSON.parse(pm.variables.get('_pr_run') || '{}'); }
  catch (_) { return {}; }
};
`.trim()

const pre = '(function () {\nconst stage = __STAGE__;\n' + definitions + '\n' + String.raw`
try {
  for (const key of keys) {
    const value = pm.environment.has(key) ? pm.environment.get(key) : pm.collectionVariables.get(key);
    pm.variables.set(key, value === undefined || value === null ? '' : String(value));
  }
  for (const key of ['_pr_run', '_pr_pending', '_pr_token', '_pr_stage']) {
    if ([pm.environment, pm.collectionVariables, pm.iterationData, pm.globals].some(scope => scope && scope.has(key))) {
      throw new Error('Remove reserved runtime variable ' + key + ' from environment, collection, Runner data and globals.');
    }
  }
  pm.variables.set('_pr_pending', '');
  pm.variables.set('_pr_token', '');
  pm.variables.set('_pr_stage', stage);
  let current = state();
  if (stage === 'request-reset') current = { binding: binding() };
  if (stage === 'change-password') {
    delete current.consumedToken;
    delete current.loginConfirmed;
    delete current.replayRejected;
  }
  if (stage === 'confirm-login') delete current.loginConfirmed;
  if (stage === 'replay-token') delete current.replayRejected;
  save(current);
  const required = key => {
    const value = readConfig(key);
    if (!value || !value.trim()) throw new Error('Set ' + key + ' in the active environment.');
    return value;
  };
  const endpoint = key => {
    const value = required(key);
    if (!/^https?:\/\/[^\s<>#{}]+$/.test(value)) throw new Error(key + ' must be a complete HTTP(S) URL without angle brackets or unresolved variables.');
  };
  const status = (key, rejection) => {
    const value = required(key);
    if (!/^\d{3}$/.test(value) || Number(value) < (rejection ? 400 : 100) || Number(value) > (rejection ? 499 : 599)) {
      throw new Error(key + ' must be an exact ' + (rejection ? '4xx' : 'HTTP') + ' status code from the API contract.');
    }
  };
  const prerequisite = property => {
    if (current.binding !== binding()) throw new Error('Configuration changed or no token exists in this run. Run all folders starting with Test 1.');
    if (!current[property]) throw new Error('Missing ' + property + ': run Test 1, Test 2 reset and Test 2 login in order.');
  };
  required('account_email');
  const login = ['confirm-login', 'unchanged-login', 'rejected-login'].includes(stage);
  if (login) {
    endpoint('login_url');
    required('login_success_path');
    if (!['token', 'value'].includes(readConfig('login_success_mode'))) throw new Error('login_success_mode must be token or value.');
    if (readConfig('login_success_mode') === 'value') {
      const value = JSON.parse(required('login_success_value'));
      if (value === null || value === false || value === '' || typeof value === 'object') throw new Error('login_success_value must be a scalar JSON value proving successful login.');
    }
    status(stage === 'rejected-login' ? 'login_failure_status' : 'login_success_status', false);
    if (stage === 'rejected-login') required('login_failure_message_path');
    prerequisite('consumedToken');
    if (stage !== 'confirm-login') prerequisite('replayRejected');
    const password = required(stage === 'rejected-login' ? 'rejected_password' : 'new_password');
    const emailKey = required('login_email_field');
    const passwordKey = required('login_password_field');
    if (emailKey === passwordKey) throw new Error('Login email/password field names must differ.');
    pm.request.body.urlencoded.clear();
    pm.request.body.urlencoded.add({ key: emailKey, value: required('account_email') });
    pm.request.body.urlencoded.add({ key: passwordKey, value: password });
  } else if (['change-password', 'invalid-token', 'expired-token', 'replay-token'].includes(stage)) {
    endpoint('reset_password_url');
    required('new_password');
    required('error_message_path');
  } else endpoint('forgot_password_url');
  if (stage === 'request-reset') {
    required('reset_token_path');
    required('success_message_path');
  }
  if (stage === 'change-password') {
    required('success_message_path');
    prerequisite('generatedToken');
    pm.variables.set('_pr_token', current.generatedToken);
  }
  if (stage === 'invalid-token') status('invalid_token_status', true);
  if (stage === 'expired-token') {
    required('expired_reset_token');
    status('expired_token_status', true);
  }
  if (stage === 'replay-token') {
    status('reused_token_status', true);
    prerequisite('loginConfirmed');
    required('rejected_password');
    if (readConfig('new_password') === readConfig('rejected_password')) throw new Error('rejected_password must differ from new_password to test replay protection.');
    pm.variables.set('_pr_token', current.consumedToken);
  }
  if (stage === 'unknown-email') {
    status('unknown_email_status', false);
    required('unknown_email_message_path');
    required('unknown_email_message');
  }
  if (['empty-email', 'missing-email', 'invalid-email', 'injection'].includes(stage)) required('error_message_path');
  if (pm.request.headers.has('Cookie') || pm.request.headers.has('Authorization')) throw new Error('Remove Cookie/Authorization headers: this request must not inherit a signed-in session.');
  pm.variables.set('_pr_pending', JSON.stringify({ stage, binding: binding() }));
} catch (error) {
  pm.test('Configuration and prerequisite checks', function () { throw error; });
  pm.execution.skipRequest();
}
})();`.trim()

const post = '(function () {\nconst stage = pm.variables.get("_pr_stage");\n' + definitions + '\n' + String.raw`
const check = (name, condition, hint) => {
  pm.test(name, function () { pm.expect(condition, hint || name).to.equal(true); });
  return condition;
};
let pending;
try { pending = JSON.parse(pm.variables.get('_pr_pending') || '{}'); } catch (_) { pending = {}; }
if (!check('Response belongs to the prepared request in this run', pending.stage === stage && pending.binding === binding())) return;
pm.variables.set('_pr_pending', '');
let data;
try { data = pm.response.json(); } catch (_) { data = undefined; }
const object = data !== null && typeof data === 'object' && !Array.isArray(data);
if (!check('Response is a JSON object', object)) return;
const field = path => String(path).split('.').reduce((value, key) => value == null || !Object.prototype.hasOwnProperty.call(Object(value), key) ? undefined : value[key], data);
const text = value => typeof value === 'string' && value.trim().length > 0;
const tokenText = value => text(value) && !/^(?:true|false|null|undefined|0)$/i.test(value.trim());
const noError = () => {
  const error = field(readConfig('error_message_path'));
  const empty = error === undefined || error === null || error === false || error === 0 || typeof error === 'string' && !error.trim();
  return check('Successful response contains no configured error or false success flag', empty && data.success !== false);
};
const status = code => check('HTTP status is ' + code, pm.response.code === Number(code));
const message = (pathKey, exactKey, pattern, title, success) => {
  const value = field(readConfig(pathKey));
  const exact = readConfig(exactKey);
  const positive = !success || !/\b(?:not|never|no|cannot|can.t|couldn.t|wasn.t|isn.t|didn.t|unsuccessful|failed|failure|unable|invalid|expired|error|unsent)\b/i.test(String(value));
  return check(title, text(value) && positive && (exact ? value === exact : pattern.test(value)), 'Configure ' + pathKey + ' and optionally ' + exactKey + ' for the actual response contract.');
};
const leaksToken = value => {
  if (!value || typeof value !== 'object') return false;
  return Object.entries(value).some(([key, item]) => /^(?:reset[_-]?(?:token|code)|password[_-]?reset[_-]?(?:token|code)|auth[_-]?token|access[_-]?token)$/i.test(key) && text(item) || leaksToken(item));
};
const noToken = () => check('Rejected/unknown response discloses no reset or authentication token', !text(field(readConfig('reset_token_path'))) && !leaksToken(data));
const current = state();
const login = ['confirm-login', 'unchanged-login', 'rejected-login'].includes(stage);
if (login) {
  const evidence = field(readConfig('login_success_path'));
  const matches = readConfig('login_success_mode') === 'value'
    ? evidence === JSON.parse(readConfig('login_success_value'))
    : tokenText(evidence);
  if (stage === 'rejected-login') {
    status(readConfig('login_failure_status'));
    check('Rejected replacement password cannot authenticate', !matches);
    if (readConfig('login_success_mode') === 'token') {
      check('Failed login returns no authentication token value', evidence === undefined || evidence === null || evidence === false || typeof evidence === 'string' && !evidence.trim());
    }
    check('Failed login provides an error message', text(field(readConfig('login_failure_message_path'))));
  } else {
    const codeOK = status(readConfig('login_success_status'));
    const authOK = check('Fresh password login provides configured authentication evidence', matches);
    const errorOK = noError();
    if (stage === 'confirm-login' && codeOK && authOK && errorOK) { current.loginConfirmed = true; save(current); }
  }
} else if (stage === 'request-reset') {
  const codeOK = status(200);
  const messageOK = message('success_message_path', 'created_message', /(?:reset|request|token|code).*(?:creat|sent|success)|(?:creat|sent|success).*(?:reset|request|token|code)/i, 'Password reset request was successfully created', true);
  const token = field(readConfig('reset_token_path'));
  const tokenOK = check('Response contains a nonempty reset token', tokenText(token));
  const errorOK = noError();
  const expected = readConfig('expected_reset_token');
  const fixtureOK = expected ? check('Reset token matches the supplied expected fixture', token === expected) : true;
  if (!expected) pm.test.skip('Fixed token comparison: configure expected_reset_token to enable', function () {});
  if (codeOK && messageOK && tokenOK && fixtureOK && errorOK) { current.generatedToken = token; save(current); }
} else if (stage === 'change-password') {
  const codeOK = status(200);
  const messageOK = message('success_message_path', 'changed_message', /password.*(?:chang|reset|updat|success)|(?:chang|reset|updat|success).*password/i, 'Password was successfully changed', true);
  const errorOK = noError();
  if (codeOK && messageOK && errorOK) { current.consumedToken = pm.variables.get('_pr_token'); delete current.generatedToken; save(current); }
} else if (['invalid-token', 'expired-token', 'replay-token'].includes(stage)) {
  const prefix = stage === 'invalid-token' ? 'invalid' : stage === 'expired-token' ? 'expired' : 'reused';
  const codeOK = status(readConfig(prefix + '_token_status'));
  const pattern = stage === 'expired-token' ? /(?:token|code).*expir|expir.*(?:token|code)/i
    : stage === 'invalid-token' ? /(?:token|code).*(?:invalid|not valid)|(?:invalid|not valid).*(?:token|code)/i
    : /(?:token|code).*(?:invalid|used|consum|expir)|(?:invalid|used|consum|expir).*(?:token|code)/i;
  const messageOK = message('error_message_path', prefix + '_token_message', pattern, 'Reset token is rejected for the expected reason', false);
  const noTokenOK = noToken();
  if (stage === 'replay-token' && codeOK && messageOK && noTokenOK) { current.replayRejected = true; save(current); }
  if (stage !== 'replay-token') pm.test.skip('MANUAL: compare password hash before/after to prove no change', function () {});
} else if (stage === 'empty-email' || stage === 'missing-email') {
  status(400);
  message('error_message_path', 'required_email_message', /\b(?:provide|enter|required|missing|empty|blank)\b.*email|email.*\b(?:provide|enter|required|missing|empty|blank)\b/i, 'An email must be provided', false);
} else if (stage === 'invalid-email' || stage === 'injection') {
  status(400);
  message('error_message_path', 'invalid_email_message', /(?:invalid|not (?:a )?valid|bad format|incorrect format|malformed).*email|email.*(?:invalid|not (?:a )?valid|bad format|incorrect format|malformed)/i, 'Input is rejected by email validation', false);
  if (stage === 'injection') pm.test.skip('MANUAL: inspect database/audit evidence for no SQL execution or other-account changes', function () {});
} else if (stage === 'unknown-email') {
  status(readConfig('unknown_email_status'));
  check('Unknown email follows the configured application response', field(readConfig('unknown_email_message_path')) === readConfig('unknown_email_message'));
  noToken();
  pm.test.skip('MANUAL: inspect reset records and password hashes for other-account changes', function () {});
}
})();`.trim()

function request(stage, name, urlKey, fields, description) {
  return {
    id: ids[stage], name,
    event: [{ listen: 'prerequest', script: { type: 'text/javascript', exec: pre.replace('__STAGE__', JSON.stringify(stage)).split('\n') } }],
    request: {
      method: 'POST', auth: { type: 'noauth' },
      header: [{ key: 'Content-Type', value: 'application/x-www-form-urlencoded' }],
      body: { mode: 'urlencoded', urlencoded: Object.entries(fields).map(([key, value]) => ({ key, value, type: 'text' })) },
      url: `{{${urlKey}}}`, description,
    },
    response: [],
    protocolProfileBehavior: { disableCookies: true, followRedirects: false },
  }
}
const forgot = (stage, name, fields, description) => request(stage, name, 'forgot_password_url', fields, description)
const reset = (stage, name, token, password, description) => request(stage, name, 'reset_password_url', { reset_token: token, password }, description)
const login = (stage, name, description) => request(stage, name, 'login_url', { '{{login_email_field}}': '{{account_email}}', '{{login_password_field}}': stage === 'rejected-login' ? '{{rejected_password}}' : '{{new_password}}' }, description)
const items = [
  [forgot('request-reset', 'Test 1 - Request Password Reset With Valid Email', { email: '{{account_email}}' }, 'HTTP 200; successful reset request; capture the generated token. expected_reset_token enables the supplied exact fixture check.')],
  [reset('change-password', 'Test 2a - Change Password With Valid Reset Token', '{{_pr_token}}', '{{new_password}}', 'Use the fresh token generated by Test 1. Requires HTTP 200 and a password-change success message.'), login('confirm-login', 'Test 2b - Log In With New Password', 'Fresh login without cookies. Test 9 is enabled only after this request proves successful authentication.')],
  [reset('invalid-token', 'Test 3 - Change Password With Invalid Reset Token', 'invalid-reset-token', '{{new_password}}', 'Requires exact configured rejection status and invalid-token error. MANUAL: compare the password hash before and after this request.')],
  [reset('expired-token', 'Test 4 - Change Password With Expired Reset Token', '{{expired_reset_token}}', '{{new_password}}', 'Requires a known expired, unconsumed database fixture and exact configured status. MANUAL: compare password hashes; record expiry evidence.')],
  [forgot('empty-email', 'Test 5 - Forgot Password With Empty Email', { email: '' }, 'Includes an empty email value. Requires HTTP 400 and missing-email error.')],
  [forgot('missing-email', 'Test 6 - Forgot Password Without Email Parameter', {}, 'Omits email entirely. Requires HTTP 400 and missing-email error.')],
  [forgot('invalid-email', 'Test 7 - Forgot Password With Invalid Email Format', { email: 'janedoegmail.com' }, 'Requires HTTP 400 and invalid-email error.')],
  [forgot('unknown-email', 'Test 8 - Forgot Password With Unknown Email', { email: 'unknownaccount123@gmail.com' }, 'Requires the configured application status/message and no disclosed reset token. MANUAL: check that other accounts are unaffected.')],
  [reset('replay-token', 'Test 9a - Reuse Password Reset Token', '{{_pr_token}}', '{{rejected_password}}', 'Replay the token consumed by Test 2 after confirming the new password works. Requires exact configured rejection status.'), login('unchanged-login', 'Test 9b - Original New Password Still Logs In', 'After replay rejection, NewPassword123! must still authenticate.'), login('rejected-login', 'Test 9c - Rejected Replacement Password Cannot Log In', 'AnotherPassword123! must fail a fresh login with the configured failure status and an error message.')],
  [forgot('injection', 'Test 10 - Forgot Password With SQL Injection Input', { email: "' OR '1'='1" }, 'Preserves the exact input as form data. Requires HTTP 400 and invalid-email error. MANUAL: inspect database/audit evidence to prove no SQL execution or other-account changes.')],
]
const collection = {
  info: {
    _postman_id: 'f015b3d8-ad8e-4ac8-b014-760e4a43b9ee',
    name: 'Learnify - Password Reset (10 Scenarios)',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    description: 'Run all ten folders in order, one iteration. This collection uses run-local token state: Test 1 generates a token, Test 2 consumes it and confirms login, and Test 9 replays that exact token. Configure endpoint URLs, exact rejection statuses and JSON response fields first. Missing configuration produces a failed assertion and prevents the request. See PASSWORD_RESET.md for setup, fixtures and manual database checks. Generated tokens are not saved to collection/environment variables. No live API results are claimed. MANUAL assertions remain skipped until verified externally.',
  },
  auth: { type: 'noauth' },
  variable: Object.entries(config).map(([key, value]) => ({ key, value, type: 'string' })),
  event: [{ listen: 'test', script: { type: 'text/javascript', exec: post.split('\n') } }],
  item: items.map((item, i) => ({ name: `Test ${i + 1} - ${['Valid Email', 'Valid Token and Login', 'Invalid Token', 'Expired Token', 'Empty Email', 'Missing Email', 'Invalid Email Format', 'Unknown Email', 'Token Reuse and Login', 'SQL Injection Input'][i]}`, item })),
}
const output = (name, data) => writeFileSync(new URL('../postman/' + name, import.meta.url), JSON.stringify(data, null, 2) + '\n')
output('learnify-password-reset.postman_collection.json', collection)
const values = Object.entries(config).map(([key, value]) => ({ key, value, enabled: true, type: /password$|token$/.test(key) ? 'secret' : 'default' }))
output('learnify-password-reset.postman_environment.json', { id: '04cfa5e7-a44b-4a68-b17f-d26f508e96b7', name: 'Learnify Password Reset - Configure API', values, _postman_variable_scope: 'environment' })
const environmentPath = new URL('../postman/learnify-password-reset.local.postman_environment.json', import.meta.url)
const previous = existsSync(environmentPath) ? JSON.parse(readFileSync(environmentPath, 'utf8')) : null
const existing = new Map((previous?.values || []).map(variable => [variable.key, variable]))
const fixtures = {
  expired_reset_token: 'b7e1a146da745e383d0128fced4d0c5999347f5056c374cb203cc45963bffc63',
  expected_reset_token: '',
}
output('learnify-password-reset.local.postman_environment.json', {
  id: previous?.id || 'd7ef0350-c8cb-49b2-8639-7c1a066e38e1',
  name: previous?.name || 'Learnify Password Reset - Local Fixtures',
  values: values.map(variable => existing.get(variable.key) || { ...variable, value: fixtures[variable.key] ?? variable.value }),
  _postman_variable_scope: 'environment',
})
