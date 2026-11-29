export const foodReviewedAt = '2026-10-23';
export const foodPaperSource = '使用者提供的紙本「亞東科大美食地圖」辨識文字（未直接核對原圖）';
export const foodCategories = ['早餐／早午餐', '午餐／晚餐', '飲料／咖啡', '義式／簡餐', '小吃／其他'] as const;
export const foodLocations = ['前門', '後門', '位置待確認'] as const;
type Source = { label: string; url: string };
export interface FoodShop {
  id: string;
  name: string;
  originalName: string;
  originalSection: string;
  category: typeof foodCategories[number];
  location: typeof foodLocations[number];
  locationNote: string;
  address: string;
  verification: string;
  feature?: string;
  price?: string;
  hours?: string;
  sources: Source[];
}
export function foodSearchText(shop: FoodShop): string {
  // Only already recorded fields participate; pending leads remain separate.
  return [shop.name, shop.originalName, shop.category, shop.location, shop.address, shop.feature].filter(Boolean).join(' ');
}
export function matchesFood(text: string, category: string, location: string, filters: { keyword: string; category: string; location: string }): boolean {
  const normalize = (value: string) => value.normalize('NFKC').toLocaleLowerCase('zh-TW');
  const searchable = normalize(text).replace(/\s+/g, '');
  const terms = normalize(filters.keyword).trim().split(/\s+/).filter(Boolean);
  return terms.every(term => searchable.includes(term))
    && (!filters.category || filters.category === category)
    && (!filters.location || filters.location === location);
}
// Confirmed means name and address matched public sources, not live opening status.
// Only these records are eligible for cards and random recommendations.
export const foodShops: FoodShop[] = [
  {
    id: 'comebuy-aeust', name: 'COMEBUY 亞東科大店', originalName: 'COMEBUY 亞東科大店', originalSection: 'C. 飲料／咖啡',
    category: '飲料／咖啡', location: '位置待確認', locationNote: '公開來源提供地址，未確認前門／後門分區。',
    address: '新北市板橋區四川路二段47巷1弄2號', verification: '官方門市清單已核對店名與地址；即時營業狀態待確認。',
    sources: [{ label: 'COMEBUY 官方門市清單（店名、地址）', url: 'https://www.comebuy2002.com.tw/store/Taiwan/New-Taipei/' }],
  },
  {
    id: '50lan-yadong', name: '50嵐 亞東店', originalName: '50嵐 亞東店', originalSection: 'C. 飲料／咖啡',
    category: '飲料／咖啡', location: '位置待確認', locationNote: '公開來源提供地址，未確認前門／後門分區。',
    address: '新北市板橋區四川路二段41號', verification: '公開門市目錄交叉核對店名與地址；非官方營業公告，營業狀態待確認。',
    sources: [
      { label: 'FonFood 門市目錄（店名、地址）', url: 'https://www.fonfood.com/store/348965/branch' },
      { label: '四方通行店家資料（店名、地址）', url: 'https://guide.easytravel.com.tw/scenic/20522' },
    ],
  },
  {
    id: 'apple203-yadong', name: 'APPLE 203 亞東店', originalName: 'APPLE203 早午餐店', originalSection: 'B. 後門｜早餐',
    category: '早餐／早午餐', location: '後門', locationNote: '後門分區依使用者提供的紙本辨識文字；地址另以公開店家頁核對。',
    address: '新北市板橋區南雅南路二段144巷16號', verification: '外送平台店家頁已核對店名與地址；平台供應時段不等於現場營業狀態。',
    feature: '平台菜單列有蛋餅、漢堡與鐵板麵套餐。', hours: '平台列示 07:00–14:00；現場時間與公休日待確認。',
    sources: [{ label: 'Uber Eats 店家頁（店名、地址、菜單、平台時段）', url: 'https://www.ubereats.com/tw/store/apple-203-%E4%BA%9E%E6%9D%B1%E5%BA%97/GUIS0eocQuek3uj3IwpRgQ' }],
  },
  {
    id: 'nu-pasta-yadong', name: 'NU PASTA 板橋亞東店', originalName: 'NU PASTA（分店待確認）', originalSection: 'D. 義式／簡餐',
    category: '義式／簡餐', location: '後門', locationNote: '2023 年在地食記記載位於亞東科大後門對面巷口。',
    address: '新北市板橋區南雅南路二段144巷2號', verification: '公開門市資料及食記核對店名、地址與分區；營業狀態待確認。',
    sources: [
      { label: '公開門市資料（店名、地址）', url: 'https://twcoupon.com/brandshop-21823-NU_pasta-%E6%96%B0%E5%8C%97%E5%B8%82-%E6%9D%BF%E6%A9%8B%E4%BA%9E%E6%9D%B1%E5%BA%97.html' },
      { label: '2023 年食記（後門位置；不作現況證據）', url: 'https://www.walkerland.com.tw/article/view/372942' },
    ],
  },
];

// Preserve each paper entry separately until branch identity is known. Same-name
// front/back entries are unresolved leads, never two confirmed stores.
export const foodPendingGroups = [
  { section: 'A. 前門｜早餐／早午餐', entries: [
    { name: '食月午日 BRUNCH & CAFE（名稱待確認）', reason: '查到板橋與三重同名資料，紙本分店對應及現況仍待核實。' },
    { name: '河岸相關早餐店（完整名稱待確認）', reason: '名稱不完整。' },
    { name: '拉亞漢堡（分店待確認）', reason: '缺少分店與地址，無法唯一對應。' },
    { name: '麥味登（分店待確認）', reason: '缺少分店與地址，無法唯一對應。' },
    { name: '十光七號（完整名稱待確認）', reason: '完整名稱及位置待核實。' },
    { name: '18度C（完整店名待確認）', reason: '完整名稱及位置待核實。' },
    { name: '上海小吃（店名待確認）', reason: '名稱不足以唯一識別店家。' },
    { name: '亞東早餐店（名稱待確認）', reason: '與後門同名線索是否同店待確認，不重複上架。' },
  ] },
  { section: 'B. 後門｜早餐', entries: [
    { name: '亞東早餐店（分店待確認）', reason: '與前門同名線索是否同店待確認，不重複上架。' },
    { name: 'DECO 相關早午餐店（完整名稱待確認）', reason: '名稱不完整。' },
    { name: '三媽相關早餐店（名稱待確認）', reason: '無法確認店名與餐飲類型，不以其他品牌代替。' },
    { name: '吐司伯爵（待確認）', reason: '店名與位置尚未建立可靠對應。' },
    { name: '南北相關早餐店（名稱待確認）', reason: '名稱不完整。' },
  ] },
  { section: 'C. 飲料／咖啡', entries: [
    { name: '麻古茶坊（分店待確認）', reason: '缺少分店與地址，無法唯一對應。' },
    { name: '三國茶（名稱待確認）', reason: '完整名稱及位置待核實。' },
    { name: 'DCTET COFFEE SELECTION', reason: '未建立可靠店名與位置對應，保留原拼字，不猜測更正。' },
    { name: 'LOUISA COFFEE 路易莎咖啡（分店待確認）', reason: '周邊有不同門市線索，尚無法確認紙本所指分店。' },
  ] },
  { section: 'D. 義式／簡餐', entries: [
    { name: "D'LA（完整店名待確認）", reason: '名稱不完整。' },
    { name: '其他義式餐廳（名稱待確認）', reason: '未具名資料項目，不代表一間已識別店家。' },
  ] },
  { section: 'E. 午餐／正餐', entries: [
    { name: '三商巧福', reason: '紙本未提供分店，無法唯一對應。' },
    { name: '北方牛肉麵', reason: '同名店家辨識與地址待確認。' },
    { name: '一三七相關餐飲店（完整名稱待確認）', reason: '名稱不完整。' },
    { name: '其他紙本名單中的便當、麵食、小吃店，名稱待確認', reason: '未具名集合，不代表一間已識別店家。' },
  ] },
];
export const foodPendingCount = foodPendingGroups.reduce((count, group) => count + group.entries.length, 0);
export function foodMapUrl(shop: Pick<FoodShop, 'name' | 'address'>): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${shop.name} ${shop.address} 亞東科技大學周邊 新北市板橋區`)}`;
}
