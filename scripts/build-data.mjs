// 预处理脚本：从 ECDICT 抽取离线词表 + 词根数据
// 用法：node scripts/build-data.mjs
// 输出：
//   public/data/vocab.json      考纲词条（CET4/CET6/考研 等）
//   public/data/roots.json      词根 -> { meaning, family }

import { createReadStream, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const ECDICT = resolve(ROOT, '..', 'ECDICT-master');
const OUT_DIR = resolve(ROOT, 'public', 'data');

// 匹配的标签（命中其中之一即收录）
const TAG_INCLUDE = ['cet4', 'cet6', 'ky', 'gk', 'toefl', 'ielts'];
const TAG_RE = new RegExp(TAG_INCLUDE.join('|'), 'i');

mkdirSync(OUT_DIR, { recursive: true });

// --- CSV 解析（按行流式读取，逐行用状态机切分字段） ---
function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else { inQuotes = false; }
      } else {
        cur += ch;
      }
    } else {
      if (ch === ',') { out.push(cur); cur = ''; }
      else if (ch === '"') { inQuotes = true; }
      else { cur += ch; }
    }
  }
  out.push(cur);
  return out;
}

async function buildVocab() {
  const csvPath = resolve(ECDICT, 'stardict.csv');
  if (!existsSync(csvPath)) {
    console.error(`✗ 找不到 ${csvPath}`);
    process.exit(1);
  }

  const stream = createReadStream(csvPath, { encoding: 'utf8' });
  // 词条可能含 \n（translation 字段被引号包住）。这里改用按文件全读再状态机切分会简单些，
  // 但 65MB 全读耗内存，仍流式。stardict.csv 经过观察每条记录是单行（\n 在引号外），可按行读。
  const rl = createInterface({ input: stream, crlfDelay: Infinity });

  let header = null;
  const idx = {};
  const out = [];
  let total = 0;
  let kept = 0;

  for await (const rawLine of rl) {
    if (!header) {
      header = parseCsvLine(rawLine);
      header.forEach((h, i) => { idx[h] = i; });
      const required = ['word', 'phonetic', 'translation', 'pos', 'collins', 'tag'];
      for (const r of required) {
        if (!(r in idx)) {
          console.error(`✗ CSV 缺少列: ${r}`);
          process.exit(1);
        }
      }
      continue;
    }
    total++;
    // 快速预过滤：tag 列在固定位置，但行可能含跨字段引号换行。
    // 这里先简单按 parseCsvLine 解析整行；若字段数不够说明记录跨行（罕见），跳过。
    const cols = parseCsvLine(rawLine);
    if (cols.length < header.length) continue;

    const tag = cols[idx.tag] || '';
    if (!TAG_RE.test(tag)) continue;

    const word = (cols[idx.word] || '').trim();
    if (!word) continue;

    out.push({
      word,
      phonetic: cols[idx.phonetic] || '',
      translation: (cols[idx.translation] || '').replace(/\\r\\n|\\n|\\r/g, '\n'),
      pos: cols[idx.pos] || '',
      collins: cols[idx.collins] || '',
      tag,
    });
    kept++;
  }

  // 排序：按 word 字典序，便于二分定位
  out.sort((a, b) => a.word.toLowerCase() < b.word.toLowerCase() ? -1 : 1);

  const outPath = resolve(OUT_DIR, 'vocab.json');
  writeFileSync(outPath, JSON.stringify(out));
  const size = (Buffer.byteLength(JSON.stringify(out)) / 1024 / 1024).toFixed(2);
  console.log(`✓ vocab.json  ${kept}/${total} 条  ${size} MB`);
}

function buildRoots() {
  const rootPath = resolve(ECDICT, 'wordroot.txt');
  if (!existsSync(rootPath)) {
    console.error(`✗ 找不到 ${rootPath}`);
    process.exit(1);
  }
  const raw = JSON.parse(readFileSync(rootPath, 'utf8'));
  const out = [];
  for (const [key, entry] of Object.entries(raw)) {
    const root = entry.root || key;
    const meaning = entry.meaning || '';
    const family = Array.isArray(entry.example) ? entry.example.join(',') : '';
    if (!root || !meaning) continue;
    out.push({ root, meaning, family });
  }
  out.sort((a, b) => a.root.localeCompare(b.root));
  writeFileSync(resolve(OUT_DIR, 'roots.json'), JSON.stringify(out));
  const size = (Buffer.byteLength(JSON.stringify(out)) / 1024).toFixed(1);
  console.log(`✓ roots.json  ${out.length} 条  ${size} KB`);
}

await buildVocab();
buildRoots();
console.log('完成。');
