import test from 'node:test';
import assert from 'node:assert/strict';
import { needsStaff } from './dietarySafety.js';

const STAFF = [
  'Is the paneer free of nuts?', 'im alergic to penuts', 'mujhe nuts se problem hai', 'gluten free options',
  'does this contain egg', 'is it jain', 'is the chicken halal', 'I am lactose intolerant', 'my son is coeliac',
  'safe during pregnancy?', 'any shellfish in this?', 'I have an allergy', 'I can’t eat dairy', 'cashew hai kya isme',
  'no onion no garlic please', 'does it have nuts', 'I cannot have milk', 'do you use egg in this', 'dairy free dessert', 'is there any egg in the tiramisu', 'I am diabetic', 'which ones are vegan',
];
const FINE = [
  "What's popular?", 'something not spicy', 'vegetarian options', 'which dessert is best', 'add a flat white',
  'I would love the almond croissant', 'tell me about the goat cheese tartine', 'garlic naan please', 'what goes with this?', 'can I get the bill',
];
for (const m of STAFF) test(`goes to staff: ${m}`, () => assert.equal(needsStaff(m), true));
for (const m of FINE) test(`Sara may answer: ${m}`, () => assert.equal(needsStaff(m), false));
