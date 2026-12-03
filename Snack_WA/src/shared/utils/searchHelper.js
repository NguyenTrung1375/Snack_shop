// Utility for Vietnamese accent removal, fuzzy matching, and semantic search

export const removeVietnameseTones = (str) => {
  if (!str) return '';
  let res = str.toString();
  res = res.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  res = res.replace(/[đĐ]/g, (m) => (m === 'đ' ? 'd' : 'D'));
  return res.toLowerCase().trim();
};

export const tokenize = (str) => {
  if (!str) return [];
  const normalized = removeVietnameseTones(str);
  return normalized
    .split(/[\s,._\-+/]+/)
    .filter((w) => w.length > 0);
};

export const POPULAR_SEARCH_KEYWORDS = [
  'Bánh tráng',
  'Khô gà lá chanh',
  'Cơm cháy đáy nồi',
  'Khô bò sốt me',
  'Bim bim khoai tây',
  'Mực cán cay',
];

export const semanticSearchProducts = (products = [], query = '', categories = []) => {
  if (!query || !query.trim()) {
    return products;
  }

  const rawQuery = query.trim().toLowerCase();
  const cleanQuery = removeVietnameseTones(rawQuery);
  const compactQuery = cleanQuery.replace(/\s+/g, '');
  const tokens = tokenize(rawQuery);

  if (tokens.length === 0) return products;

  const catMap = new Map();
  if (Array.isArray(categories)) {
    categories.forEach((cat) => {
      const name = cat.tenLoaiSanPham || cat.tenLoai || '';
      catMap.set(cat.maLoaiSanPham, removeVietnameseTones(name));
      if (cat.loaiCons) {
        cat.loaiCons.forEach((child) => {
          const childName = child.tenLoaiSanPham || child.tenLoai || '';
          catMap.set(child.maLoaiSanPham, removeVietnameseTones(childName));
        });
      }
    });
  }

  const scoredList = [];

  for (const p of products) {
    let score = 0;
    const title = (p.tenSanPham || '').toLowerCase();
    const cleanTitle = removeVietnameseTones(title);
    const compactTitle = cleanTitle.replace(/\s+/g, '');
    const desc = removeVietnameseTones(p.moTa || '');
    const catName = p.maLoaiSanPham ? (catMap.get(p.maLoaiSanPham) || '') : '';

    if (cleanTitle === cleanQuery) {
      score += 120;
    } else if (cleanTitle.startsWith(cleanQuery)) {
      score += 90;
    } else if (cleanTitle.includes(cleanQuery)) {
      score += 70;
    } else if (compactTitle.includes(compactQuery) || compactQuery.includes(compactTitle)) {
      score += 60;
    }

    let tokenMatches = 0;
    for (const token of tokens) {
      if (cleanTitle.includes(token)) {
        tokenMatches += 1;
        score += 25;
      } else if (desc.includes(token)) {
        score += 8;
      } else if (catName.includes(token)) {
        score += 15;
      }
    }

    if (tokens.length > 1 && tokenMatches === tokens.length) {
      score += 35;
    }

    if (catName && (catName.includes(cleanQuery) || cleanQuery.includes(catName))) {
      score += 30;
    }

    if (score > 0) {
      const salesBonus = Math.min(10, (p.daBan || 0) * 0.1);
      scoredList.push({
        product: p,
        score: score + salesBonus,
      });
    }
  }

  scoredList.sort((a, b) => b.score - a.score);
  return scoredList.map((item) => item.product);
};
