export const itemCategories = [
  { id: 'books', name: '二手書籍', symbol: '▤', intro: '讀過的篇章，留給下一個好奇的人。' },
  { id: 'clothes', name: '衣服褲子', symbol: '✳', intro: '換一個衣櫃，繼續走進新的日常。' },
] as const;
export const itemStatuses = ['待確認', '整理中', '可交換', '已交換'] as const;
export interface CirculationItem {
  id: string;
  category: typeof itemCategories[number]['id'];
  name: string;
  description?: string;
  condition?: string;
  status?: typeof itemStatuses[number];
}
// Publish only verified item information. Do not add demo inventory, personal
// stories, owner/contact fields, or payment links. Exchanges are not open yet.
export const circulationItems: readonly CirculationItem[] = [];

export function matchesItem(text: string, category: string, filters: { keyword: string; category: string }): boolean {
  const normalize = (value: string) => value.normalize('NFKC').toLocaleLowerCase('zh-TW');
  const terms = normalize(filters.keyword).trim().split(/\s+/).filter(Boolean);
  const searchable = normalize(text);
  return (!filters.category || filters.category === category) && terms.every(term => searchable.includes(term));
}
export function itemPresentation(item: CirculationItem) {
  return {
    name: item.name.trim() || '物品名稱待確認',
    description: item.description?.trim() || '物品簡介待補充',
    condition: item.condition?.trim() || '品況待確認',
    status: item.status && itemStatuses.includes(item.status) ? item.status : '待確認',
  };
}
