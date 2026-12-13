// Class lists from CSV files, iSAMS and OneRoster (server/roster/sources.js): what is read, what is skipped, and the
// connections' errors – with made-up schools only (1.33.0).
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromCsv, fromIsamsBatch, fromOneRoster, fetchIsams, fetchOneRoster, isamsToken, pick, arr } from '../server/roster/sources.js';

test('1.33.0: roster – CSV: pupils, parents (deduplicated), staff, classes; incomplete rows skipped', () => {
  const pupilsCsv = [
    'first_name,last_name,class,year_group,pupil_id,parent1_name,parent1_email,parent2_name,parent2_email,parent_lang',
    'Ana,Silva,2B,P2,S1,Rui Silva,RUI@example.org,Marta Silva,marta@example.org,pt',
    'Ben,Weber,2B,P2,,Rui Silva,rui@example.org,,not-an-email,xx',
    ',Nobody,2B,P2,S3,,,,,',
    'Cleo,Muller,,P3,S4,,,,,',
  ].join('\n');
  const staffCsv = ['first_name,last_name,email,role,classes', 'Tom,Teacher,TOM@example.org,admin,2B;3A|', 'Sam,Support,sam@example.org,janitor,', 'NoMail,X,,teacher,2B'].join('\n');
  const r = fromCsv({ pupilsCsv, staffCsv });
  assert.deepEqual(r.classes.map((c) => [c.key, c.name, c.yearGroup]), [['2b', '2B', 'P2'], ['3a', '3A', '']]);
  assert.deepEqual(r.pupils.map((p) => [p.key, p.firstName, p.classKeys]), [['S1', 'Ana', ['2b']], ['ben|weber|2b', 'Ben', ['2b']], ['S4', 'Cleo', []]]);
  const rui = r.contacts.find((c) => c.email === 'rui@example.org');
  assert.deepEqual([rui.firstName, rui.lastName, rui.lang, rui.pupilKeys], ['Rui', 'Silva', 'pt', ['S1', 'ben|weber|2b']], 'one contact for two children');
  assert.equal(r.contacts.length, 2, 'the bad address is skipped');
  assert.deepEqual(r.staff.map((s) => [s.email, s.role, s.classKeys]), [['tom@example.org', 'admin', ['2b', '3a']], ['sam@example.org', 'teacher', []]]);
  const empty = fromCsv({});
  assert.deepEqual(empty, { classes: [], pupils: [], staff: [], contacts: [] });
  const noName = fromCsv({ pupilsCsv: 'first_name,last_name,class,parent1_email\nZoe,Roth,1A,zoe.parent@example.org' });
  assert.equal(noName.contacts[0].firstName, 'zoe.parent', 'no parent name: the start of the address');
});

test('1.33.0: roster – iSAMS helpers read XML-shaped JSON', () => {
  assert.equal(pick({ '@Id': { '#text': '7' } }, 'id'), '7');
  assert.equal(pick({ Name: 'x' }, 'Missing', 'name'), 'x');
  assert.equal(pick(null, 'x'), undefined);
  assert.equal(pick('text', 'x'), undefined);
  assert.deepEqual(arr(undefined), []); assert.deepEqual(arr(''), []); assert.deepEqual(arr(5), [5]); assert.deepEqual(arr([1]), [1]);
});

const isams = {
  iSAMS: {
    HRManager: { CurrentStaff: { StaffMember: [
      { '@Id': '10', UserCode: 'TT', PreferredName: 'Tina', Surname: 'Tutor', SchoolEmailAddress: 'TINA@school.example' },
      { '@Id': '11', UserCode: 'AA', Forename: 'Alex', Surname: 'Assist', EmailAddress: 'alex@school.example' },
      { '@Id': '12', Forename: 'No', Surname: 'Mail' },
    ] } },
    SchoolManager: { Forms: { Form: [
      { '@Id': 'F1', Form: '2B', NationalCurriculumYear: '2', Tutor: 'TT', AssistantFormTutor: '11' },
      { '@Id': 'F2', Form: '5C', NationalCurriculumYear: '5', Tutor: 'nobody' },
      { '@Id': '' },
    ] } },
    TeachingManager: {
      Sets: { Set: [
        { '@Id': 'S1', Name: 'Maths 2', NCYear: '2', Teachers: { Teacher: [{ StaffId: '10' }, 'AA'] } },
        { '@Id': '', Name: 'no id' },
      ] },
      SetLists: { SetList: [{ SetId: 'S1', SchoolId: 'P1' }, { SetId: 'S9', SchoolId: 'P1' }, { SetId: 'S1' }] },
    },
    PupilManager: {
      CurrentPupils: { Pupil: [
        { SchoolId: 'P1', Preferredname: 'Pia', Forename: 'Philippa', Surname: 'One', NCYear: '2', Form: '2B' },
        { SchoolId: 'P2', Forename: 'Paul', Surname: 'Two', NCYear: '2', Form: 'NEW' },
        { SchoolId: 'P3', Forename: 'Pat', Surname: 'Five', NCYear: '5', Form: '5C' },
        { Forename: 'No', Surname: 'Id' },
      ] },
      Contacts: { Contact: [
        { '@Id': 'C1', Forename: 'Carla', Surname: 'One', EmailAddress: 'carla@example.org', SchoolId: 'P1', Correspondence: 'Yes' },
        { '@Id': 'C2', Title: 'Mr', Surname: 'Two', Email: 'mr.two@example.org', Pupils: { Pupil: [{ SchoolId: 'P2' }, 'P1'] } },
        { '@Id': 'C3', Forename: 'No', Surname: 'Post', EmailAddress: 'nopost@example.org', SchoolId: 'P1', Correspondence: 'No' },
        { '@Id': 'C4', Forename: 'Bad', EmailAddress: 'not-an-address', SchoolId: 'P1' },
        { '@Id': 'C5', Forename: 'Gone', EmailAddress: 'gone@example.org', SchoolId: 'P999' },
      ] },
    },
  },
};

test('1.33.0: roster – iSAMS forms: tutors, assistants, new forms, contacts who get post', () => {
  const r = fromIsamsBatch(isams);
  assert.deepEqual(r.classes.map((c) => c.key), ['form:2B', 'form:5C', 'form:NEW']);
  const tina = r.staff.find((s) => s.firstName === 'Tina');
  assert.equal(tina.email, 'tina@school.example');
  assert.deepEqual(tina.classKeys, ['form:2B']);
  assert.deepEqual(r.staff.find((s) => s.firstName === 'Alex').classKeys, ['form:2B'], 'the assistant tutor too');
  assert.equal(r.staff.length, 2, 'staff without an address are skipped');
  assert.deepEqual(r.pupils.map((p) => [p.key, p.firstName, p.classKeys]), [['P1', 'Pia', ['form:2B']], ['P2', 'Paul', ['form:NEW']], ['P3', 'Pat', ['form:5C']]]);
  assert.deepEqual(r.contacts.map((c) => [c.key, c.firstName, c.pupilKeys]), [['C1', 'Carla', ['P1']], ['C2', 'Mr', ['P2', 'P1']]]);
  const all = fromIsamsBatch(isams, { correspondenceOnly: false });
  assert.ok(all.contacts.some((c) => c.key === 'C3'), 'everyone, when the school asks for it');
});

test('1.33.0: roster – iSAMS sets, both, and year groups', () => {
  const sets = fromIsamsBatch(isams.iSAMS, { classSource: 'sets', staffRole: 'specialist' });
  assert.deepEqual(sets.classes.map((c) => [c.key, c.name]), [['set:S1', 'Maths 2']]);
  assert.deepEqual(sets.pupils.find((p) => p.key === 'P1').classKeys, ['set:S1']);
  assert.deepEqual(sets.staff.find((s) => s.firstName === 'Tina').classKeys, ['set:S1']);
  assert.equal(sets.staff[0].role, 'specialist');
  const both = fromIsamsBatch(isams, { classSource: 'both' });
  assert.deepEqual(both.pupils.find((p) => p.key === 'P1').classKeys, ['form:2B', 'set:S1']);
  const year2 = fromIsamsBatch(isams, { yearGroups: [2] });
  assert.deepEqual(year2.pupils.map((p) => p.key), ['P1', 'P2']);
  assert.deepEqual(year2.classes.map((c) => c.key), ['form:2B'], 'a form outside the years is not created');
  assert.deepEqual(fromIsamsBatch({}), { classes: [], pupils: [], staff: [], contacts: [] });
});

function fakeFetch(routes) {
  const calls = [];
  const f = async (url, opts = {}) => {
    calls.push({ url: String(url), opts });
    for (const [re, answer] of routes) if (re.test(String(url))) return typeof answer === 'function' ? answer(url, opts) : answer;
    return new Response('{}', { status: 404 });
  };
  return { f, calls };
}
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

test('1.33.0: roster – iSAMS connection: HTTPS only, the client secret, a cached token, clear errors', async () => {
  await assert.rejects(fetchIsams({ fetch: async () => json({}) }, { url: 'http://isams.example', apiKey: 'k' }), /isams_url_must_be_https/);
  const old = fakeFetch([[/json\.ashx/, () => json({}, 401)]]);
  await assert.rejects(fetchIsams({ fetch: old.f }, { url: 'https://a.example/', apiKey: 'k' }), /isams_secret_needed/);
  const ok = fakeFetch([[/connect\/token/, () => json({ access_token: 'T1', expires_in: 3600 })], [/json\.ashx/, () => json({ iSAMS: {} })]]);
  assert.deepEqual(await fetchIsams({ fetch: ok.f }, { url: 'https://b.example', apiKey: 'key 1', clientSecret: 's' }), { iSAMS: {} });
  assert.match(ok.calls[1].url, /apiKey=key%201/);
  assert.equal(ok.calls[1].opts.headers.Authorization, 'Bearer T1');
  await fetchIsams({ fetch: ok.f }, { url: 'https://b.example', apiKey: 'key 1', clientSecret: 's' });
  assert.equal(ok.calls.filter((c) => /token/.test(c.url)).length, 1, 'the token is kept until it expires');
  const refused = fakeFetch([[/connect\/token/, () => json({}, 400)]]);
  await assert.rejects(isamsToken(refused.f, 'https://c.example', 'k', 's'), /isams_secret_refused/);
  const down = fakeFetch([[/connect\/token/, () => json({}, 503)]]);
  await assert.rejects(isamsToken(down.f, 'https://d.example', 'k', 's'), /isams_token_http_503/);
  const empty = fakeFetch([[/connect\/token/, () => json({})]]);
  await assert.rejects(isamsToken(empty.f, 'https://e.example', 'k', 's'), /isams_token_failed/);
  const expired = fakeFetch([[/connect\/token/, () => json({ access_token: 'T2' })], [/json\.ashx/, () => json({}, 401)]]);
  await assert.rejects(fetchIsams({ fetch: expired.f }, { url: 'https://f.example', apiKey: 'k', clientSecret: 's' }), /isams_http_401/);
  await assert.rejects(fetchIsams({ fetch: expired.f }, { url: 'https://f.example', apiKey: 'k', clientSecret: 's' }), /isams_http_401/);
  assert.equal(expired.calls.filter((c) => /token/.test(c.url)).length, 2, 'a refused token is forgotten');
});

test('1.33.0: roster – OneRoster: paging, active records, roles, parents found either way', async () => {
  const users = [
    { sourcedId: 'u1', role: 'student', givenName: 'Lina', preferredFirstName: 'Li', familyName: 'Kim', grades: ['3'], agents: [{ sourcedId: 'p1' }] },
    { sourcedId: 'u2', role: 'student', givenName: 'Omar', familyName: 'Ali', grades: '3' },
    { sourcedId: 'u3', role: 'student', givenName: 'NoClass', familyName: 'X' },
    { sourcedId: 'u4', role: 'student', givenName: 'Old', familyName: 'Y', status: 'tobedeleted' },
    { sourcedId: 't1', role: 'teacher', givenName: 'Tara', familyName: 'T', email: 'TARA@school.example' },
    { sourcedId: 't2', role: 'aide', givenName: 'Abe', familyName: 'A', email: 'abe@school.example' },
    { sourcedId: 't3', role: 'teacher', givenName: 'No', familyName: 'Mail' },
    { sourcedId: 'p1', role: 'parent', givenName: 'Pam', familyName: 'Kim', email: 'pam@example.org' },
    { sourcedId: 'p2', role: 'guardian', givenName: 'Gus', familyName: 'Ali', email: 'gus@example.org', agents: [{ sourcedId: 'u2' }] },
    { sourcedId: 'p3', role: 'relative', givenName: 'Nobody', familyName: 'Z', email: 'z@example.org' },
    { sourcedId: 'p4', role: 'parent', givenName: 'NoMail' },
  ];
  const classes = [{ sourcedId: 'c1', title: 'Class 3A', grades: ['3'] }, { sourcedId: 'c2', classCode: '4B', grades: ['4'] }, { sourcedId: 'c3', status: 'tobedeleted' }];
  const enrollments = [
    { user: { sourcedId: 'u1' }, class: { sourcedId: 'c1' } }, { user: { sourcedId: 'u2' }, class: { sourcedId: 'c2' } },
    { user: { sourcedId: 't1' }, class: { sourcedId: 'c1' } }, { user: { sourcedId: 'u3' }, class: { sourcedId: 'c9' } }, { class: { sourcedId: 'c1' } },
  ];
  users[0].agents = [{ sourcedId: 'p1' }];
  const r = fromOneRoster({ users, classes, enrollments });
  assert.deepEqual(r.classes.map((c) => [c.key, c.name]), [['c1', 'Class 3A'], ['c2', '4B']]);
  assert.deepEqual(r.pupils.map((p) => [p.key, p.firstName, p.yearGroup]), [['u1', 'Li', '3'], ['u2', 'Omar', '3']]);
  assert.deepEqual(r.staff.map((s) => [s.email, s.role, s.classKeys]), [['tara@school.example', 'teacher', ['c1']], ['abe@school.example', 'support', []]]);
  assert.deepEqual(r.contacts.map((c) => [c.key, c.pupilKeys]), [['p1', ['u1']], ['p2', ['u2']]]);
  const y3 = fromOneRoster({ users, classes, enrollments }, { yearGroups: ['3'] });
  assert.deepEqual(y3.pupils.map((p) => p.key), ['u1']);

  const page = (n, from = 0) => Array.from({ length: n }, (_, i) => ({ sourcedId: 'x' + (from + i), role: 'student' }));
  const api = fakeFetch([
    [/token/, () => json({ access_token: 'OR' })],
    [/users\?limit=1000&offset=0/, () => json({ users: page(1000) })],
    [/users\?limit=1000&offset=1000/, () => json({ users: page(3, 1000) })],
    [/classes/, () => json({ classes })],
    [/enrollments/, () => json({})],
  ]);
  const data = await fetchOneRoster({ fetch: api.f }, { url: 'https://or.example/', tokenUrl: 'https://or.example/token', clientId: 'id', clientSecret: 'sec' });
  assert.equal(data.users.length, 1003, 'every page');
  assert.deepEqual(data.enrollments, []);
  assert.match(api.calls[0].opts.headers.Authorization, /^Basic /);
  await assert.rejects(fetchOneRoster({ fetch: api.f }, { url: 'http://or.example' }), /oneroster_url_must_be_https/);
  const noTok = fakeFetch([[/token/, () => json({})]]);
  await assert.rejects(fetchOneRoster({ fetch: noTok.f }, { url: 'https://or.example', tokenUrl: 'https://or.example/token' }), /oneroster_token_failed/);
  const fail = fakeFetch([[/token/, () => json({ access_token: 'OR' })], [/users/, () => json({}, 500)]]);
  await assert.rejects(fetchOneRoster({ fetch: fail.f }, { url: 'https://or.example', tokenUrl: 'https://or.example/token' }), /oneroster_http_500/);
});
