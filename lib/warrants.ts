/** 旅號用數值排序，避免 101 排在 50 前；區職位先。 */
export function warrantTroopNumber(text: string): number {
  const match = /第([^旅]+)旅/.exec(text);
  if (!match) return 0;
  const value = match[1].trim();
  if (/^\d+$/.test(value)) return Number(value);
  const digits: Record<string, number> = { 零: 0, 〇: 0, '○': 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  if (!/[十百千]/.test(value)) return [...value].reduce((n, c) => n * 10 + (digits[c] || 0), 0);
  let total = 0, digit = 0;
  for (const c of value) {
    const unit = ({ 十: 10, 百: 100, 千: 1000 } as Record<string, number>)[c];
    if (unit) { total += (digit || 1) * unit; digit = 0; }
    else digit = digits[c] || 0;
  }
  return total + digit;
}
export function compareWarrants(a: {troop: string; name: string; expiryDate: string}, b: {troop: string; name: string; expiryDate: string}, sort: string): number {
  if (sort === 'expiry') {
    const diff = (a.expiryDate || '9999-12-31').localeCompare(b.expiryDate || '9999-12-31');
    if (diff) return diff;
  }
  return warrantTroopNumber(a.troop || '') - warrantTroopNumber(b.troop || '') ||
    (a.troop || '').localeCompare(b.troop || '', 'zh-HK') || a.name.localeCompare(b.name, 'zh-HK');
}
