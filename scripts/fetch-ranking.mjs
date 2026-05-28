#!/usr/bin/env node
/**
 * 楽天市場ランキングAPI クライアント
 *
 * 使い方:
 *   node scripts/fetch-ranking.mjs [genreId] [hits]
 *
 * 引数:
 *   genreId  ジャンルID（省略時: 総合ランキング）
 *   hits     取得件数 1〜30（省略時: 5）
 *
 * 出力: JSON（標準出力）
 *
 * 必要な環境変数（.envファイルに記載）:
 *   RAKUTEN_APP_ID       楽天ウェブサービス アプリID
 *   RAKUTEN_AFFILIATE_ID 楽天アフィリエイト アフィリエイトID
 */

import { readFileSync, existsSync } from 'fs';

loadDotEnv();

const APP_ID       = process.env.RAKUTEN_APP_ID;
const AFFILIATE_ID = process.env.RAKUTEN_AFFILIATE_ID;

if (!APP_ID || !AFFILIATE_ID) {
  console.error('[エラー] .env ファイルに以下の2つを設定してください:');
  console.error('  RAKUTEN_APP_ID=あなたのアプリID');
  console.error('  RAKUTEN_AFFILIATE_ID=あなたのアフィリエイトID');
  console.error('');
  console.error('  .env.example をコピーして .env を作成してください:');
  console.error('  cp .env.example .env');
  process.exit(1);
}

const genreId = process.argv[2] ?? '';
const hits    = Math.min(parseInt(process.argv[3] ?? '5', 10) || 5, 30);

const url = new URL('https://app.rakuten.co.jp/services/api/IchibaItem/Ranking/20220601');
url.searchParams.set('applicationId', APP_ID);
url.searchParams.set('affiliateId',   AFFILIATE_ID);
url.searchParams.set('format',        'json');
url.searchParams.set('hits',          String(hits));
if (genreId) url.searchParams.set('genreId', genreId);

let data;
try {
  const res = await fetch(url.toString());
  if (!res.ok) {
    console.error(`[エラー] HTTP ${res.status}: ${res.statusText}`);
    process.exit(1);
  }
  data = await res.json();
} catch (err) {
  console.error('[エラー] API呼び出し失敗:', err.message);
  process.exit(1);
}

if (data.error) {
  console.error('[エラー] 楽天APIエラー:', data.error);
  console.error('詳細:', data.error_description ?? '（詳細なし）');
  if (data.error === 'wrong_parameter') {
    console.error('→ アプリID または アフィリエイトIDが正しくない可能性があります');
  }
  process.exit(1);
}

const items = (data.Items ?? []).map(({ Item }) => ({
  rank:          Item.rank,
  itemName:      Item.itemName,
  itemPrice:     Item.itemPrice,
  reviewAverage: Item.reviewAverage,
  reviewCount:   Item.reviewCount,
  catchcopy:     Item.catchcopy ?? '',
  itemUrl:       Item.itemUrl,
  affiliateUrl:  Item.affiliateUrl
                   || `${Item.itemUrl}?scid=af_pc_etc&sc2id=${AFFILIATE_ID}`,
}));

console.log(JSON.stringify(items, null, 2));
console.error(`[OK] ${items.length}件取得しました（ジャンルID: ${genreId || '総合'}）`);

// ─────────────────────────────────────────
// ユーティリティ
// ─────────────────────────────────────────

function loadDotEnv() {
  if (!existsSync('.env')) return;
  try {
    const lines = readFileSync('.env', 'utf-8').split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
      if (key && !(key in process.env)) process.env[key] = val;
    }
  } catch {
    // .env が読めなくても続行（環境変数で渡されている場合もある）
  }
}
