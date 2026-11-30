import assert from 'node:assert/strict';
import { warrantTroopNumber, compareWarrants } from '../lib/warrants.ts';
for (const [text, expected] of [['筲箕灣區',0],['港島第五十旅',50],['港島第八十一旅',81],['港島第一零一旅',101],['港島第一一二七旅',1127],['港島第101旅',101],['港島第一百零一旅',101]]) {
  assert.equal(warrantTroopNumber(text),expected);
}
const rows = ['港島第一零一旅','港島第五十旅','筲箕灣區'].map((troop,i)=>({troop,name:'測試',expiryDate:['2030-11-30','2027-09-30',''][i]}));
assert.deepEqual([...rows].sort((a,b)=>compareWarrants(a,b,'troop')).map(r=>r.troop),['筲箕灣區','港島第五十旅','港島第一零一旅']);
assert.deepEqual([...rows].sort((a,b)=>compareWarrants(a,b,'expiry')).map(r=>r.expiryDate),['2027-09-30','2030-11-30','']);
console.log('9 sorting tests passed');
