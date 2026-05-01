// 离线词表与词根数据加载器
// 数据由 scripts/build-data.mjs 从 ECDICT 预处理生成，部署在 /data/ 下
//
// 设计：单例懒加载，首次访问 fetch 一次，后续命中内存缓存。
// 词表 ~1.7MB（gzip 后约 600KB），加载完成后所有查询纯本地进行，零网络开销。

const VOCAB_URL = 'data/vocab.json';
const ROOTS_URL = 'data/roots.json';

let vocabPromise = null;
let rootsPromise = null;

export function loadVocab() {
  if (!vocabPromise) {
    vocabPromise = fetch(VOCAB_URL)
      .then((r) => {
        if (!r.ok) throw new Error(`vocab.json HTTP ${r.status}`);
        return r.json();
      })
      .catch((e) => {
        vocabPromise = null; // 失败后允许重试
        throw e;
      });
  }
  return vocabPromise;
}

export function loadRoots() {
  if (!rootsPromise) {
    rootsPromise = fetch(ROOTS_URL)
      .then((r) => {
        if (!r.ok) throw new Error(`roots.json HTTP ${r.status}`);
        return r.json();
      })
      .catch((e) => {
        rootsPromise = null;
        throw e;
      });
  }
  return rootsPromise;
}

// 搜索：返回 { exact, contains }
//   exact   = 精确匹配（最多 1 条）
//   contains = 模糊匹配（不含 exact），按 word 顺序，最多 limit 条
export async function searchWords(query, { limit = 200 } = {}) {
  const q = query.trim().toLowerCase();
  if (!q) return { exact: [], contains: [] };
  const all = await loadVocab();

  const exact = [];
  const contains = [];
  for (const item of all) {
    const w = item.word.toLowerCase();
    if (w === q) {
      exact.push(item);
    } else if (w.includes(q)) {
      if (contains.length < limit) contains.push(item);
    }
  }
  return { exact, contains };
}

// 按 tag 关键字筛选，用于生词本初始化（cet4/cet6/ky 等）
export async function filterByTag(tagKeyword) {
  const kw = tagKeyword.toLowerCase();
  const all = await loadVocab();
  return all.filter((w) => (w.tag || '').toLowerCase().includes(kw));
}
