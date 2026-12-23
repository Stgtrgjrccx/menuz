import assert from 'assert';
import {
  normalizeIndianPhone, isValidBirthday, istDate, daysUntilBirthday, fillBirthdayMessage,
  whatsappLink, formatBirthday, validateSignupExtra, DEFAULT_BIRTHDAY_MESSAGE,
} from '../utils/birthday';
import { nextToSend, BirthdayItem } from '../apps/restaurant/useCustomers';

export function runBirthdayTests(): { passed: number; failed: number } {
  let passed = 0, failed = 0;
  const check = (desc: string, fn: () => void) => {
    try { fn(); passed++; console.log(`  [PASS]: ${desc}`); }
    catch (e: any) { failed++; console.error(`❌ [FAIL]: ${desc}`, e.message); }
  };

  check('phone formats normalise', () => {
    for (const x of ['+91 98765 43210', '098765-43210', '9876543210', '919876543210'])
      assert.strictEqual(normalizeIndianPhone(x), '919876543210');
  });
  check('bad phones rejected', () => {
    for (const x of ['98765 4321', 'abcdefghij', '5876543210', ''])
      assert.strictEqual(normalizeIndianPhone(x), null);
  });
  check('birthday validity', () => {
    assert.ok(isValidBirthday(29, 2)); assert.ok(isValidBirthday(31, 12));
    assert.ok(!isValidBirthday(30, 2)); assert.ok(!isValidBirthday(31, 4));
    assert.ok(!isValidBirthday(0, 1)); assert.ok(!isValidBirthday(1, 13));
  });
  check('days until birthday', () => {
    assert.strictEqual(daysUntilBirthday(15, 6, { y: 2026, m: 6, d: 15 }), 0);
    assert.strictEqual(daysUntilBirthday(16, 6, { y: 2026, m: 6, d: 15 }), 1);
    assert.strictEqual(daysUntilBirthday(14, 6, { y: 2026, m: 6, d: 15 }), 364);
  });
  check('29 Feb counts as 28 Feb in non-leap years', () => {
    assert.strictEqual(daysUntilBirthday(29, 2, { y: 2027, m: 2, d: 27 }), 1);
    assert.strictEqual(daysUntilBirthday(29, 2, { y: 2028, m: 2, d: 28 }), 1);
  });
  check('message fills first name', () => {
    assert.strictEqual(fillBirthdayMessage('Happy birthday {name}! {name}!', 'Tom Hardy'), 'Happy birthday Tom! Tom!');
    assert.strictEqual(fillBirthdayMessage('', 'Tom Hardy'), DEFAULT_BIRTHDAY_MESSAGE.replace('{name}', 'Tom'));
    assert.strictEqual(fillBirthdayMessage('Hi {name}', '   '), 'Hi there');
  });
  check('whatsapp link encodes text', () => {
    assert.strictEqual(whatsappLink('919876543210', 'Hi & bye 🎂'), 'https://wa.me/919876543210?text=Hi%20%26%20bye%20%F0%9F%8E%82');
  });
  check('IST date rolls over before UTC', () => {
    assert.deepStrictEqual(istDate(new Date('2026-12-31T20:00:00Z')), { y: 2027, m: 1, d: 1 });
  });
  check('formatBirthday', () => {
    assert.strictEqual(formatBirthday(15, 6), '15 Jun');
    assert.strictEqual(formatBirthday(null, null), '');
    assert.strictEqual(formatBirthday(29, 2), '29 Feb');
  });
  check('signup extras validation', () => {
    assert.strictEqual(validateSignupExtra({ phone: '' }), 'Enter your mobile number.');
    assert.strictEqual(validateSignupExtra({ phone: '123' }), 'Enter a valid 10-digit mobile number.');
    assert.strictEqual(validateSignupExtra({ phone: '9876543210', birthDay: 5 }), 'Pick both the day and the month, or leave birthday blank.');
    assert.strictEqual(validateSignupExtra({ phone: '9876543210', birthDay: 30, birthMonth: 2 }), 'That date does not exist.');
    assert.strictEqual(validateSignupExtra({ phone: '9876543210' }), null);
    assert.strictEqual(validateSignupExtra({ phone: '9876543210', birthDay: 29, birthMonth: 2 }), null);
  });
  check('nextToSend picks the first unsent guest', () => {
    const it = (id: string, sent: boolean): BirthdayItem => ({ guest_id: id, name: id, phone: '919876543210', birth_day: 1, birth_month: 1, days: 0, sent });
    assert.strictEqual(nextToSend([]), null);
    assert.strictEqual(nextToSend([it('a', true), it('b', true)]), null);
    assert.strictEqual(nextToSend([it('a', true), it('b', false), it('c', false)])?.guest_id, 'b');
  });
  return { passed, failed };
}

if (typeof process !== 'undefined' && process.argv && process.argv[1]?.includes('birthday.test')) {
  const r = runBirthdayTests();
  console.log(`\nBirthday tests: ${r.passed + r.failed} | Passed: ${r.passed} | Failed: ${r.failed}`);
  if (r.failed > 0) process.exit(1);
}
