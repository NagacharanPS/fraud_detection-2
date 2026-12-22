import { gunzipSync } from "node:zlib";
import { DatabaseSync } from "node:sqlite";
import path from "path";
import fs from "fs";

export interface AccountMetadata {
  account_id: string;
  account_name: string | null;
  upi_id: string | null;
  account_type: string;
  trust_score: number | string;
  current_balance: number | string;
  account_status: string;
  is_verified_identity: boolean;
}

export interface RiskFactorDetail {
  factor_name: string;
  feature_value: string;
  condition_triggered: string;
  score_contribution: number;
  explanation: string;
}

let dbInstance: any = null;


function getDb(): any {
  if (dbInstance) return dbInstance;
  const dbPaths = [
    path.resolve(process.cwd(), "backend/database/fraud_detection.db"),
    path.resolve(process.cwd(), "dataset/fraud_detection.db"),
  ];

  for (const p of dbPaths) {
    if (fs.existsSync(p)) {
      try {
        const db = new DatabaseSync(p, {readOnly: true});
        dbInstance = db;

        return db;
      } catch (err) {
        console.warn(`[graphService] Failed opening db at ${p}:`, err);
      }
    }
  }
  return null;
}

// Verified accounts directory (strictly exact ID match from `accounts` table)
let verifiedAccounts: Map<string, AccountMetadata> = new Map();
let verifiedLoaded = false;

function loadVerifiedAccounts() {
  if (verifiedLoaded) return;
  const db = getDb();
  if (!db) return;
  try {
    const accRows: any[] = db.prepare("SELECT * FROM accounts").all();
    for (const r of accRows) {
      verifiedAccounts.set(String(r.account_id).trim().toUpperCase(), {
        account_id: r.account_id,
        account_name: r.account_name || r.account_id,
        upi_id: r.upi_id || `${String(r.account_id).toLowerCase()}@payguard`,
        account_type: r.account_type || r.relationship_type || "SAVINGS",
        trust_score: Number(r.trust_score) || 75,
        current_balance: Number(r.current_balance) || 50000,
        account_status: r.account_status || "Active",
        is_verified_identity: true,
      });
    }
    verifiedLoaded = true;
  } catch (err) {
    console.warn("[graphService] Notice loading verified accounts:", err);
  }
}

export function resolveAccountMetadata(accountId: string, fallbackType?: string): AccountMetadata {
  loadVerifiedAccounts();
  const cleanId = (accountId || "").trim().toUpperCase();
  if (verifiedAccounts.has(cleanId)) {
    return verifiedAccounts.get(cleanId)!;
  }
  return {
    account_id: cleanId,
    account_name: null,
    upi_id: null,
    account_type: fallbackType || "Unknown",
    trust_score: "Unknown",
    current_balance: "Unknown",
    account_status: "Active",
    is_verified_identity: false,
  };
}

export function setGraphAccounts(accounts: Map<string, any>) {
  const modified = fs.statSync(scoreFile).mtimeMs;
  if (modified !== loadedAt) {
    snapshot = JSON.parse(gunzipSync(fs.readFileSync(scoreFile)).toString("utf8"));
    loadedAt = modified;
  }
  loadVerifiedAccounts();
  for (const [id, a] of accounts) {
    const {account_name, upi_id, account_type, trust_score, current_balance, account_status} = a;
    verifiedAccounts.set(id, {account_id:id, account_name, upi_id, account_type,
      trust_score, current_balance, account_status, is_verified_identity:true});
  }
}

const scoreFile = path.resolve(process.cwd(), "backend/ml/models/graph_scores.json.gz");
let snapshot: Record<string, [number,string,string[][]]> = {};
let loadedAt = 0;

function modelRisk(row: any) {
  const live = row.ai_analysis ?? (row.is_live ? row : null);
  const saved = live ? undefined : snapshot[row.transaction_id];
  const score = live?.risk_score ?? saved?.[0] ?? null;
  const level = live?.risk_level ?? saved?.[1] ?? "UNKNOWN";
  const factors = live?.structured_reasons?.map((r:any) => [r.rule_name,r.reason_text]) ?? saved?.[2] ?? [];
  return {
    risk_score:score, raw_score:score, risk_level:level,
    risk_factors: factors.map(([factor_name, explanation]:string[]) =>
      ({factor_name, explanation, score_contribution:0, feature_value:"", condition_triggered:""})),
    reasons: factors.map((pair:string[]) => pair[1]),
    missing_fields: score == null ? ["No model assessment available"] : [],
    risk_conclusion: score == null ? "Unscored" : level + " (" + score + "%)",
  };
}

const RISK_RANK: Record<string, number> = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4,
};

function parseEpochSeconds(ts: string | undefined | null): number {
  if (!ts) return 0;
  const iso = ts.includes("T") ? ts : ts.replace(" ", "T");
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : 0;
}

interface PatternWindowRecord {
  account_id: string;
  distinct_counterparties: number;
  tx_count: number;
  total_amt: number;
  fraud_count: number;
  start_time: string;
  window_hours: number;
  sample_supporting_txs: string[];
}

interface PatternCache {
  signature: string;
  fanInAccounts: Map<string, PatternWindowRecord>;
  fanOutAccounts: Map<string, PatternWindowRecord>;
  circularTxIds: Set<string>;
  circularAccounts: Set<string>;
  circularCycles: any[];
  rapidAccounts: Set<string>;
  rapidTxIds: Set<string>;
  multiHopAccounts: Set<string>;
  multiHopTxIds: Set<string>;
  sharedDeviceMap: Map<string, Set<string>>; // device_id -> set of sender_accounts
  sharedDeviceAccounts: Set<string>;
  sharedDeviceTxIds: Set<string>;
  newDeviceTxIds: Set<string>;
  dbSummary: {
    total_dataset_accounts: number;
    total_dataset_transactions: number;
    total_dataset_suspicious: number;
    total_new_device_txs: number;
    min_timestamp: string | null;
    max_timestamp: string | null;
  };
}

let cachedPatterns: PatternCache | null = null;

function buildLiveSignature(liveTransactions?: any[]): string {
  if (!liveTransactions || liveTransactions.length === 0) return "0";
  const last = liveTransactions[liveTransactions.length - 1];
  return `${liveTransactions.length}:${last?.transaction_id || ""}:${last?.timestamp || ""}`;
}

/**
 * Dynamically detects all 5 graph patterns + shared-device correlations from the SQLite ledger
 * combined with any live in-memory transactions. Recomputes cleanly whenever live data changes.
 */
function getPatterns(liveTransactions?: any[]): PatternCache {
  const sig = buildLiveSignature(liveTransactions);
  if (cachedPatterns && cachedPatterns.signature === sig) {
    return cachedPatterns;
  }

  const db = getDb();
  const cache: PatternCache = {
    signature: sig,
    fanInAccounts: new Map(),
    fanOutAccounts: new Map(),
    circularTxIds: new Set(),
    circularAccounts: new Set(),
    circularCycles: [],
    rapidAccounts: new Set(),
    rapidTxIds: new Set(),
    multiHopAccounts: new Set(),
    multiHopTxIds: new Set(),
    sharedDeviceMap: new Map(),
    sharedDeviceAccounts: new Set(),
    sharedDeviceTxIds: new Set(),
    newDeviceTxIds: new Set(),
    dbSummary: {
      total_dataset_accounts: 0,
      total_dataset_transactions: 0,
      total_dataset_suspicious: 0,
      total_new_device_txs: 0,
      min_timestamp: null,
      max_timestamp: null,
    },
  };

  if (!db) return cache;

  try {
    // Load base rows once for fast in-memory pattern extraction
    const dbRows: any[] = db
      .prepare(
        "SELECT transaction_id, sender_account, receiver_account, amount, timestamp, device_id, sender_primary_device, is_fraud FROM transactions"
      )
      .all();

    // Summary directly from authoritative DB
    const uniqueAccounts = new Set<string>();
    let fraudCountDb = 0;
    let newDevCountDb = 0;
    let minTs: string | null = null;
    let maxTs: string | null = null;

    const allTxs: Array<{
      transaction_id: string;
      sender_account: string;
      receiver_account: string;
      amount: number;
      timestamp: string;
      epoch: number;
      device_id: string | null;
      sender_primary_device: string | null;
      is_fraud: number | null;
    }> = [];

    for (const r of dbRows) {
      const s = String(r.sender_account || "").trim().toUpperCase();
      const rec = String(r.receiver_account || "").trim().toUpperCase();
      if (s) uniqueAccounts.add(s);
      if (rec) uniqueAccounts.add(rec);
      if (r.is_fraud === 1) fraudCountDb++;
      const ts = r.timestamp || "";
      if (ts) {
        if (!minTs || ts < minTs) minTs = ts;
        if (!maxTs || ts > maxTs) maxTs = ts;
      }
      const isNewDev =
        r.device_id && r.sender_primary_device && r.device_id !== r.sender_primary_device;
      if (isNewDev) {
        newDevCountDb++;
        cache.newDeviceTxIds.add(r.transaction_id);
      }

      allTxs.push({
        transaction_id: r.transaction_id,
        sender_account: s,
        receiver_account: rec,
        amount: Number(r.amount) || 0,
        timestamp: ts,
        epoch: parseEpochSeconds(ts),
        device_id: r.device_id || null,
        sender_primary_device: r.sender_primary_device || null,
        is_fraud: r.is_fraud,
      });
    }

    cache.dbSummary = {
      total_dataset_accounts: uniqueAccounts.size,
      total_dataset_transactions: dbRows.length,
      total_dataset_suspicious: fraudCountDb,
      total_new_device_txs: newDevCountDb,
      min_timestamp: minTs,
      max_timestamp: maxTs,
    };

    // Merge live transactions into pattern detection corpus
    if (liveTransactions && liveTransactions.length > 0) {
      for (const lt of liveTransactions) {
        const s = String(lt.sender_account || "").trim().toUpperCase();
        const rec = String(lt.receiver_account || "").trim().toUpperCase();
        const ts = lt.timestamp || lt.created_at || new Date().toISOString();
        const dev = lt.device_id || lt.ai_analysis?.device_id || null;
        const primaryDev = lt.sender_primary_device || null;
        if (dev && primaryDev && dev !== primaryDev) {
          cache.newDeviceTxIds.add(lt.transaction_id);
        }
        allTxs.push({
          transaction_id: lt.transaction_id,
          sender_account: s,
          receiver_account: rec,
          amount: Number(lt.amount) || 0,
          timestamp: ts,
          epoch: parseEpochSeconds(ts),
          device_id: dev,
          sender_primary_device: primaryDev,
          is_fraud: null,
        });
      }
    }

    // Group by receiver, sender, and device
    const byReceiver = new Map<string, typeof allTxs>();
    const bySender = new Map<string, typeof allTxs>();
    const deviceSenders = new Map<string, Set<string>>();

    for (const t of allTxs) {
      if (t.device_id) {
        if (!deviceSenders.has(t.device_id)) deviceSenders.set(t.device_id, new Set());
        if (t.sender_account) deviceSenders.get(t.device_id)!.add(t.sender_account);
      }
      if (!t.sender_account || !t.receiver_account || t.sender_account === t.receiver_account) continue;

      if (!byReceiver.has(t.receiver_account)) byReceiver.set(t.receiver_account, []);
      byReceiver.get(t.receiver_account)!.push(t);

      if (!bySender.has(t.sender_account)) bySender.set(t.sender_account, []);
      bySender.get(t.sender_account)!.push(t);
    }

    // 0. Shared Devices (same device_id used by >= 2 distinct senders)
    for (const [devId, senders] of deviceSenders.entries()) {
      if (senders.size >= 2) {
        cache.sharedDeviceMap.set(devId, senders);
        for (const s of senders) cache.sharedDeviceAccounts.add(s);
      }
    }
    for (const t of allTxs) {
      if (t.device_id && cache.sharedDeviceMap.has(t.device_id)) {
        cache.sharedDeviceTxIds.add(t.transaction_id);
      }
    }

    // 1. Fan-In Hub: >= 10 distinct senders within rolling 72h window (sliding two-pointer O(n))
    for (const [rec, txList] of byReceiver.entries()) {
      txList.sort((a, b) => a.epoch - b.epoch);
      let left = 0;
      const senderCounts = new Map<string, number>();
      let maxDistinct = 0;
      let bestStart = 0;
      let bestEnd = 0;

      for (let right = 0; right < txList.length; right++) {
        const sR = txList[right].sender_account;
        senderCounts.set(sR, (senderCounts.get(sR) || 0) + 1);
        while (txList[right].epoch - txList[left].epoch > 259200) {
          const sL = txList[left].sender_account;
          const cnt = (senderCounts.get(sL) || 1) - 1;
          if (cnt <= 0) senderCounts.delete(sL);
          else senderCounts.set(sL, cnt);
          left++;
        }
        if (senderCounts.size > maxDistinct) {
          maxDistinct = senderCounts.size;
          bestStart = left;
          bestEnd = right;
        }
      }

      if (maxDistinct >= 10) {
        const windowTxs = txList.slice(bestStart, bestEnd + 1);
        cache.fanInAccounts.set(rec, {
          account_id: rec,
          distinct_counterparties: maxDistinct,
          tx_count: windowTxs.length,
          total_amt: Math.round(windowTxs.reduce((acc, x) => acc + x.amount, 0)),
          fraud_count: windowTxs.filter((x) => x.is_fraud === 1).length,
          start_time: windowTxs[0]?.timestamp || "",
          window_hours: 72,
          sample_supporting_txs: windowTxs.slice(0, 10).map((x) => x.transaction_id),
        });
      }
    }

    // 2. Fan-Out Hub: >= 10 distinct receivers within rolling 72h window (sliding two-pointer O(n))
    for (const [sender, txList] of bySender.entries()) {
      txList.sort((a, b) => a.epoch - b.epoch);
      let left = 0;
      const recCounts = new Map<string, number>();
      let maxDistinct = 0;
      let bestStart = 0;
      let bestEnd = 0;

      for (let right = 0; right < txList.length; right++) {
        const rR = txList[right].receiver_account;
        recCounts.set(rR, (recCounts.get(rR) || 0) + 1);
        while (txList[right].epoch - txList[left].epoch > 259200) {
          const rL = txList[left].receiver_account;
          const cnt = (recCounts.get(rL) || 1) - 1;
          if (cnt <= 0) recCounts.delete(rL);
          else recCounts.set(rL, cnt);
          left++;
        }
        if (recCounts.size > maxDistinct) {
          maxDistinct = recCounts.size;
          bestStart = left;
          bestEnd = right;
        }
      }

      if (maxDistinct >= 10) {
        const windowTxs = txList.slice(bestStart, bestEnd + 1);
        cache.fanOutAccounts.set(sender, {
          account_id: sender,
          distinct_counterparties: maxDistinct,
          tx_count: windowTxs.length,
          total_amt: Math.round(windowTxs.reduce((acc, x) => acc + x.amount, 0)),
          fraud_count: windowTxs.filter((x) => x.is_fraud === 1).length,
          start_time: windowTxs[0]?.timestamp || "",
          window_hours: 72,
          sample_supporting_txs: windowTxs.slice(0, 10).map((x) => x.transaction_id),
        });
      }

      // 3. Rapid Velocity: >= 5 transfers within 10 minutes (600s) from same sender
      let rLeft = 0;
      for (let rRight = 0; rRight < txList.length; rRight++) {
        while (txList[rRight].epoch - txList[rLeft].epoch > 600) {
          rLeft++;
        }
        if (rRight - rLeft + 1 >= 5) {
          cache.rapidAccounts.add(sender);
          for (let k = rLeft; k <= rRight; k++) {
            cache.rapidTxIds.add(txList[k].transaction_id);
          }
        }
      }
    }

    // 4. Circular Reciprocal Cycles: A -> B at t1, B -> A at t2 > t1 within 7 days (604800s)
    const pairIndex = new Map<string, typeof allTxs>();
    for (const t of allTxs) {
      if (!t.sender_account || !t.receiver_account || t.sender_account === t.receiver_account) continue;
      const k = `${t.sender_account}->${t.receiver_account}`;
      if (!pairIndex.has(k)) pairIndex.set(k, []);
      pairIndex.get(k)!.push(t);
    }

    const seenCycles = new Set<string>();
    for (const t1 of allTxs) {
      if (!t1.sender_account || !t1.receiver_account || t1.sender_account === t1.receiver_account) continue;
      const revList = pairIndex.get(`${t1.receiver_account}->${t1.sender_account}`);
      if (!revList) continue;
      for (const t2 of revList) {
        const diff = t2.epoch - t1.epoch;
        if (diff > 0 && diff <= 604800) {
          const cycleKey = `${t1.transaction_id}|${t2.transaction_id}`;
          if (!seenCycles.has(cycleKey)) {
            seenCycles.add(cycleKey);
            cache.circularTxIds.add(t1.transaction_id);
            cache.circularTxIds.add(t2.transaction_id);
            cache.circularAccounts.add(t1.sender_account);
            cache.circularAccounts.add(t1.receiver_account);
            cache.circularCycles.push({
              cycle_type: "2-hop reciprocal loop",
              account_a: t1.sender_account,
              account_b: t1.receiver_account,
              tx1: t1.transaction_id,
              tx2: t2.transaction_id,
              time1: t1.timestamp,
              time2: t2.timestamp,
              is_fraud: t1.is_fraud === 1 || t2.is_fraud === 1 ? 1 : 0,
            });
          }
        }
      }
    }

    // 5. Multi-Hop Layering: A -> B at t1, B -> C at t2 > t1 within 12h (43200s), amount ±25%
    for (const [, outList] of bySender.entries()) {
      outList.sort((a, b) => a.epoch - b.epoch);
    }

    for (const t1 of allTxs) {
      if (!t1.sender_account || !t1.receiver_account || t1.sender_account === t1.receiver_account) continue;
      const onward = bySender.get(t1.receiver_account);
      if (!onward) continue;
      const minAmt = t1.amount * 0.75;
      const maxAmt = t1.amount * 1.25;
      for (const t2 of onward) {
        const diff = t2.epoch - t1.epoch;
        if (diff <= 0) continue;
        if (diff > 43200) break; // sorted by epoch
        if (t2.receiver_account === t1.sender_account) continue;
        if (t2.amount >= minAmt && t2.amount <= maxAmt) {
          cache.multiHopAccounts.add(t1.sender_account);
          cache.multiHopAccounts.add(t1.receiver_account);
          cache.multiHopAccounts.add(t2.receiver_account); // Fix: include destination account C
          cache.multiHopTxIds.add(t1.transaction_id);
          cache.multiHopTxIds.add(t2.transaction_id);
        }
      }
    }

    cachedPatterns = cache;
  } catch (err) {
    console.error("[graphService] Error extracting patterns from transactions:", err);
  }

  return cache;
}

export interface GraphQueryOptions {
  limit?: number;
  accountId?: string;
  search?: string;
  transactionId?: string;
  isolatedTxn?: boolean;
  riskLevel?: string; // 'ALL' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  suspiciousOnly?: boolean; // Ground-truth is_fraud = 1 only
  minAmount?: number;
  maxAmount?: number;
  startDate?: string;
  endDate?: string;
  sortBy?: string; // 'default' | 'recent' | 'amount_desc' | 'risk_desc' | 'fraud_first'
  newDeviceOnly?: boolean;
  sharedDeviceOnly?: boolean;
  aggregate?: boolean;
  pattern?: string; // 'all' | 'fan_out' | 'fan_in' | 'circular' | 'rapid' | 'multi_hop'
  liveTransactions?: any[];
}

/**
 * Normalizes any factor array (including legacy `structured_reasons`) into the
 * consistent UI schema so blank rows or missing `pts` can never render.
 */
function normalizeRiskFactors(rawFactors: any, fallbackFactors: RiskFactorDetail[]): RiskFactorDetail[] {
  if (!Array.isArray(rawFactors) || rawFactors.length === 0) return fallbackFactors;
  const converted: RiskFactorDetail[] = [];
  for (const f of rawFactors) {
    if (!f || typeof f !== "object") continue;
    // Skip any device-related rules completely
    const code = String(f.rule_code || "").toUpperCase();
    const name = String(f.factor_name || f.rule_name || "").trim();
    if (code.includes("DEVICE") || /device/i.test(name)) continue;

    // Already in RiskFactorDetail shape with valid score contribution
    if (typeof f.factor_name === "string" && f.factor_name.trim() && typeof f.score_contribution === "number") {
      converted.push(f as RiskFactorDetail);
      continue;
    }
  }
  // If rawFactors were from legacy structured_reasons (no numeric points), use the exact rule-based breakdown
  return converted.length > 0 ? converted : fallbackFactors;
}

function buildTxObjectFromDbRow(r: any) {
  const isSelf = Boolean(r.sender_account && r.receiver_account && r.sender_account === r.receiver_account);
  const hasMissingQuality = r.is_fraud === null || r.sender_trust_score === null || r.receiver_trust_score === null;

  const evaluated = modelRisk(r);

  return {
    transaction_id: r.transaction_id,
    sender_account: String(r.sender_account || "").trim().toUpperCase(),
    receiver_account: String(r.receiver_account || "").trim().toUpperCase(),
    amount: Number(r.amount) || 0,
    timestamp: r.timestamp || "",
    device_id: r.device_id,
    sender_primary_device: r.sender_primary_device,
    is_new_device: Boolean(r.device_id && r.sender_primary_device && r.device_id !== r.sender_primary_device),
    is_shared_device: cachedPatterns?.sharedDeviceMap.has(r.device_id) ?? false,
    shared_device_sender_count: cachedPatterns?.sharedDeviceMap.get(r.device_id)?.size ?? 0,
    is_fraud: r.is_fraud,
    ground_truth_status:
      r.is_fraud === 1 ? "CONFIRMED_FRAUD" : r.is_fraud === 0 ? "LEGITIMATE" : "UNLABELED",
    risk_score: evaluated.risk_score,
    raw_score: evaluated.raw_score,
    risk_level: evaluated.risk_level,
    risk_factors: evaluated.risk_factors,
    missing_fields: evaluated.missing_fields,
    risk_reasons: evaluated.reasons,
    risk_conclusion: evaluated.risk_conclusion,
    sender_trust_score: r.sender_trust_score,
    receiver_trust_score: r.receiver_trust_score,
    sender_account_type: r.sender_account_type,
    is_live: false,
    is_self_transfer: isSelf,
    has_data_quality_issue: hasMissingQuality,
    data_quality_note: hasMissingQuality
      ? "Some fields (label or trust scores) are missing in this record."
      : isSelf
      ? "Money was sent from an account back to itself."
      : undefined,
  };
}

function buildTxObjectFromLive(lt: any) {
  const amt = Number(lt.amount) || 0;
  const sAcc = String(lt.sender_account || "").trim().toUpperCase();
  const rAcc = String(lt.receiver_account || "").trim().toUpperCase();
  const evaluated = modelRisk(lt);

  const storedFactors = normalizeRiskFactors(lt.risk_factors, evaluated.risk_factors);
  const storedReasons = (Array.isArray(lt.reasons) ? lt.reasons : Array.isArray(lt.ai_analysis?.reasons) ? lt.ai_analysis.reasons : evaluated.reasons)
    .filter((r: any) => typeof r === "string" && !/device/i.test(r));

  return {
    transaction_id: lt.transaction_id,
    device_id: lt.device_id ?? null,
    is_new_device: lt.ai_analysis?.features?.is_new_device === 1,
    is_shared_device: cachedPatterns?.sharedDeviceMap.has(lt.device_id) ?? false,
    sender_account: sAcc,
    receiver_account: rAcc,
    amount: amt,
    timestamp: lt.timestamp || lt.created_at || "",
    is_fraud: null,
    ground_truth_status: "NOT_LABELLED_LIVE",
    risk_score: evaluated.risk_score,
    raw_score: evaluated.raw_score,
    risk_level: evaluated.risk_level,
    risk_factors: storedFactors,
    missing_fields: evaluated.missing_fields,
    risk_reasons: storedReasons.length > 0 ? storedReasons : evaluated.reasons,
    risk_conclusion: evaluated.risk_conclusion,
    sender_trust_score: lt.ai_analysis?.features?.sender_trust_score ?? lt.sender_trust_score,
    receiver_trust_score: lt.ai_analysis?.features?.receiver_trust_score ?? lt.receiver_trust_score,
    is_live: true,
    is_live_demo_account: true,
    has_data_quality_issue: false,
    is_self_transfer: sAcc === rAcc,
  };
}

function txMatchesPattern(t: any, patternFilter: string, patterns: PatternCache): boolean {
  if (patternFilter === "all") return true;
  if (patternFilter === "fan_in") return patterns.fanInAccounts.has(t.receiver_account);
  if (patternFilter === "fan_out") return patterns.fanOutAccounts.has(t.sender_account);
  if (patternFilter === "circular") return patterns.circularTxIds.has(t.transaction_id);
  if (patternFilter === "rapid") return patterns.rapidTxIds.has(t.transaction_id);
  if (patternFilter === "multi_hop") return patterns.multiHopTxIds.has(t.transaction_id);
  return true;
}

export function fetchNetworkGraphData(options: GraphQueryOptions = {}) {
  const db = getDb();
  const patterns = getPatterns(options.liveTransactions);

  const limit = Math.min(Math.max(Number(options.limit) || 100, 10), 1000);
  const accountIdFilter = options.accountId?.trim().toUpperCase();
  const searchQuery = options.search?.trim().toLowerCase();
  const targetTxnId = options.transactionId?.trim() || "";
  const isolatedTxn = options.isolatedTxn === true || options.isolatedTxn === ("true" as any);
  const riskLevelFilter = options.riskLevel?.toUpperCase() || "ALL";
  const suspiciousOnly = options.suspiciousOnly === true || options.suspiciousOnly === ("true" as any);
  const minAmount = Number(options.minAmount) || 0;
  const maxAmount = Number(options.maxAmount) || 0;
  const startDate = options.startDate?.trim() || "";
  const endDate = options.endDate?.trim() || "";
  const sortBy = options.sortBy?.toLowerCase() || "default";
  const newDeviceOnly = options.newDeviceOnly === true || options.newDeviceOnly === ("true" as any);
  const sharedDeviceOnly = options.sharedDeviceOnly === true || options.sharedDeviceOnly === ("true" as any);
  const aggregate = options.aggregate === true || options.aggregate === ("true" as any);
  const patternFilter = options.pattern?.toLowerCase() || "all";

  let txList: any[] = [];

  // 1. Live simulated transactions
  if (options.liveTransactions && options.liveTransactions.length > 0) {
    for (const lt of options.liveTransactions) {
      const txObj = buildTxObjectFromLive(lt);

      if (targetTxnId && isolatedTxn && txObj.transaction_id.toLowerCase() !== targetTxnId.toLowerCase()) continue;
      if (minAmount > 0 && txObj.amount < minAmount) continue;
      if (maxAmount > 0 && txObj.amount > maxAmount) continue;
      if (startDate && txObj.timestamp && txObj.timestamp.slice(0, 10) < startDate) continue;
      if (endDate && txObj.timestamp && txObj.timestamp.slice(0, 10) > endDate) continue;
      if (accountIdFilter && txObj.sender_account !== accountIdFilter && txObj.receiver_account !== accountIdFilter) continue;
      if (searchQuery) {
        const hit =
          txObj.transaction_id.toLowerCase().includes(searchQuery) ||
          txObj.sender_account.toLowerCase().includes(searchQuery) ||
          txObj.receiver_account.toLowerCase().includes(searchQuery) ||
          (txObj.device_id || "").toLowerCase().includes(searchQuery);
        if (!hit) continue;
      }
      if (riskLevelFilter !== "ALL" && txObj.risk_level !== riskLevelFilter) continue;
      if (suspiciousOnly) continue; // Live payments are NOT ground-truth labelled fraud
      if (newDeviceOnly && !txObj.is_new_device) continue;
      if (sharedDeviceOnly && !txObj.is_shared_device) continue;
      if (!txMatchesPattern(txObj, patternFilter, patterns)) continue;

      txList.push(txObj);
    }
  }

  // 2. Authoritative SQLite transactions
  if (db) {
    try {
      let query =
        "SELECT transaction_id, sender_account, receiver_account, amount, timestamp, device_id, sender_account_type, sender_trust_score, sender_primary_device, receiver_trust_score, is_fraud FROM transactions WHERE 1=1";
      const params: any[] = [];

      if (targetTxnId && isolatedTxn) {
        query += " AND transaction_id = ?";
        params.push(targetTxnId);
      }
      if (minAmount > 0) {
        query += " AND amount >= ?";
        params.push(minAmount);
      }
      if (maxAmount > 0) {
        query += " AND amount <= ?";
        params.push(maxAmount);
      }
      if (startDate) {
        query += " AND timestamp >= ?";
        params.push(`${startDate} 00:00:00`);
      }
      if (endDate) {
        query += " AND timestamp <= ?";
        params.push(`${endDate} 23:59:59`);
      }
      if (suspiciousOnly) {
        query += " AND is_fraud = 1";
      }
      if (newDeviceOnly) {
        query += " AND device_id IS NOT NULL AND sender_primary_device IS NOT NULL AND device_id != sender_primary_device";
      }
      if (accountIdFilter) {
        query += " AND (sender_account = ? OR receiver_account = ?)";
        params.push(accountIdFilter, accountIdFilter);
      }
      if (searchQuery) {
        const cleanSearch = searchQuery.trim().toUpperCase();
        if (/^(ACC_\d+|A\d+)$/i.test(cleanSearch)) {
          query += " AND (sender_account = ? OR receiver_account = ?)";
          params.push(cleanSearch, cleanSearch);
        } else if (/^TXN_/i.test(cleanSearch)) {
          query += " AND transaction_id = ?";
          params.push(cleanSearch);
        } else if (/^DEV_/i.test(cleanSearch)) {
          query += " AND device_id = ?";
          params.push(cleanSearch);
        } else {
          query += " AND (sender_account LIKE ? OR receiver_account LIKE ? OR transaction_id LIKE ? OR device_id LIKE ?)";
          const term = `%${searchQuery}%`;
          params.push(term, term, term, term);
        }
      }

      // Pattern filtering
      if (patternFilter === "fan_in") {
        if (patterns.fanInAccounts.size === 0) query += " AND 1=0";
        else {
          const arr = Array.from(patterns.fanInAccounts.keys());
          query += ` AND receiver_account IN (${arr.map(() => "?").join(",")})`;
          params.push(...arr);
        }
      } else if (patternFilter === "fan_out") {
        if (patterns.fanOutAccounts.size === 0) query += " AND 1=0";
        else {
          const arr = Array.from(patterns.fanOutAccounts.keys());
          query += ` AND sender_account IN (${arr.map(() => "?").join(",")})`;
          params.push(...arr);
        }
      } else if (patternFilter === "circular") {
        if (patterns.circularTxIds.size === 0) query += " AND 1=0";
        else {
          const arr = Array.from(patterns.circularTxIds);
          query += ` AND transaction_id IN (${arr.map(() => "?").join(",")})`;
          params.push(...arr);
        }
      } else if (patternFilter === "rapid") {
        if (patterns.rapidTxIds.size === 0) query += " AND 1=0";
        else {
          const arr = Array.from(patterns.rapidTxIds);
          query += ` AND transaction_id IN (${arr.map(() => "?").join(",")})`;
          params.push(...arr);
        }
      } else if (patternFilter === "multi_hop") {
        if (patterns.multiHopTxIds.size === 0) query += " AND 1=0";
        else {
          const arr = Array.from(patterns.multiHopTxIds);
          query += ` AND transaction_id IN (${arr.map(() => "?").join(",")})`;
          params.push(...arr);
        }
      }

      // SQL ordering for fast indexed queries
      if (sortBy === "recent") query += " ORDER BY timestamp DESC";
      else if (sortBy === "amount_desc") query += " ORDER BY amount DESC";
      else if (sortBy === "fraud_first") query += " ORDER BY (CASE WHEN is_fraud = 1 THEN 0 ELSE 1 END), timestamp DESC";
      else query += " ORDER BY transaction_id ASC";

      const rows: any[] = db.prepare(query).all(...params);
      for (const r of rows) {
        const txObj = buildTxObjectFromDbRow(r);
        if (riskLevelFilter !== "ALL" && txObj.risk_level !== riskLevelFilter) continue;
        if (sharedDeviceOnly && !txObj.is_shared_device) continue;
        txList.push(txObj);
      }
    } catch (err) {
      console.error("[graphService] Error executing network graph query:", err);
    }
  }

  // Secondary in-memory sort for risk_desc or live+db merged order
  if (sortBy === "risk_desc") {
    txList.sort((a, b) => b.risk_score - a.risk_score || b.amount - a.amount);
  } else if (sortBy === "recent") {
    txList.sort((a, b) => String(b.timestamp || "").localeCompare(String(a.timestamp || "")));
  } else if (sortBy === "amount_desc") {
    txList.sort((a, b) => b.amount - a.amount);
  } else if (sortBy === "fraud_first") {
    txList.sort((a, b) => (b.is_fraud === 1 ? 1 : 0) - (a.is_fraud === 1 ? 1 : 0) || b.risk_score - a.risk_score);
  }

  const totalMatchingCount = txList.length;
  const selectedTransactions = txList.slice(0, limit);

  // Guarantee target transaction is included when NOT isolated
  if (targetTxnId && !isolatedTxn) {
    const alreadySelected = selectedTransactions.some(
      (t) => String(t.transaction_id || "").toLowerCase() === targetTxnId.toLowerCase()
    );
    if (!alreadySelected) {
      let foundTarget = txList.find(
        (t) => String(t.transaction_id || "").toLowerCase() === targetTxnId.toLowerCase()
      );
      if (!foundTarget && db) {
        try {
          const row: any = db
            .prepare(
              "SELECT transaction_id, sender_account, receiver_account, amount, timestamp, device_id, sender_account_type, sender_trust_score, sender_primary_device, receiver_trust_score, is_fraud FROM transactions WHERE transaction_id = ?"
            )
            .get(targetTxnId);
          if (row) foundTarget = buildTxObjectFromDbRow(row);
        } catch (e) {
          console.warn("[graphService] Notice querying targeted transaction:", e);
        }
      }
      if (!foundTarget && options.liveTransactions) {
        const liveTarget = options.liveTransactions.find(
          (t) => String(t.transaction_id || "").toLowerCase() === targetTxnId.toLowerCase()
        );
        if (liveTarget) foundTarget = buildTxObjectFromLive(liveTarget);
      }
      if (foundTarget) selectedTransactions.unshift(foundTarget);
    }
  }

  // Build unique nodes
  const nodeMap = new Map<string, any>();
  for (const t of selectedTransactions) {
    for (const accId of [t.sender_account, t.receiver_account]) {
      if (!accId || nodeMap.has(accId)) continue;
      const meta = resolveAccountMetadata(accId, t.sender_account === accId ? t.sender_account_type : undefined);
      const nodePatterns: string[] = [];
      if (patterns.fanInAccounts.has(accId)) {
        const p = patterns.fanInAccounts.get(accId)!;
        nodePatterns.push(`Fan-In Hub (${p.distinct_counterparties} senders in 72h)`);
      }
      if (patterns.fanOutAccounts.has(accId)) {
        const p = patterns.fanOutAccounts.get(accId)!;
        nodePatterns.push(`Fan-Out Hub (${p.distinct_counterparties} receivers in 72h)`);
      }
      if (patterns.circularAccounts.has(accId)) nodePatterns.push("Circular Cycle (7-day reciprocal loop)");
      if (patterns.multiHopAccounts.has(accId)) nodePatterns.push("Multi-Hop Layering (12-hour chain)");
      if (patterns.rapidAccounts.has(accId)) nodePatterns.push("Rapid Velocity (≥5 transfers in 10m)");

      nodeMap.set(accId, {
        data: {
          id: accId,
          label: accId,
          account_id: accId,
          account_name: meta.is_verified_identity ? meta.account_name : null,
          upi_id: meta.is_verified_identity ? meta.upi_id : null,
          account_type: meta.account_type,
          trust_score: meta.trust_score,
          _trust_samples: [],
          current_balance: meta.current_balance,
          account_status: meta.account_status,
          is_verified_identity: meta.is_verified_identity,
          in_degree: 0,
          out_degree: 0,
          total_received: 0,
          total_sent: 0,
          total_volume: 0,
          connected_accounts: new Set<string>(),
          devices_used: new Set<string>(),
          is_suspicious: false,
          is_confirmed_fraud_node: false,
          is_predicted_high_risk_node: false,
          confirmed_fraud_tx_count: 0,
          suspicious_tx_count: 0,
          has_shared_device: patterns.sharedDeviceAccounts.has(accId),
          patterns: nodePatterns,
        },
      });
    }
  }

  let displayedConfirmedFraud = 0;
  let displayedNewDevice = 0;
  let displayedSharedDevice = 0;
  const displayedRiskCounts = { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };

  const rawEdges: any[] = [];
  for (const t of selectedTransactions) {
    const isGroundTruthFraud = t.is_fraud === 1;
    const isHighRisk = t.risk_level === "HIGH" || t.risk_level === "CRITICAL";
    const isSuspicious = isGroundTruthFraud || isHighRisk;

    if (isGroundTruthFraud) displayedConfirmedFraud++;
    if (t.is_new_device) displayedNewDevice++;
    if (t.is_shared_device) displayedSharedDevice++;
    if (t.risk_level in displayedRiskCounts) {
      displayedRiskCounts[t.risk_level as keyof typeof displayedRiskCounts]++;
    }

    const senderNode = nodeMap.get(t.sender_account);
    const receiverNode = nodeMap.get(t.receiver_account);
    if (senderNode) {
      senderNode.data.out_degree += 1;
      senderNode.data.total_sent += t.amount;
      senderNode.data.total_volume += t.amount;
      senderNode.data.connected_accounts.add(t.receiver_account);
      if (t.device_id) senderNode.data.devices_used.add(t.device_id);
      if (t.sender_trust_score != null && Number.isFinite(Number(t.sender_trust_score))) {
        senderNode.data._trust_samples.push(Number(t.sender_trust_score));
      }
      if (isGroundTruthFraud) {
        senderNode.data.is_confirmed_fraud_node = true;
        senderNode.data.confirmed_fraud_tx_count += 1;
      }
      if (isHighRisk) senderNode.data.is_predicted_high_risk_node = true;
      if (isSuspicious) {
        senderNode.data.is_suspicious = true;
        senderNode.data.suspicious_tx_count += 1;
      }
    }
    if (receiverNode) {
      receiverNode.data.in_degree += 1;
      receiverNode.data.total_received += t.amount;
      receiverNode.data.total_volume += t.amount;
      receiverNode.data.connected_accounts.add(t.sender_account);
      if (t.receiver_trust_score != null && Number.isFinite(Number(t.receiver_trust_score))) {
        receiverNode.data._trust_samples.push(Number(t.receiver_trust_score));
      }
      if (isGroundTruthFraud) {
        receiverNode.data.is_confirmed_fraud_node = true;
        receiverNode.data.confirmed_fraud_tx_count += 1;
      }
      if (isHighRisk) receiverNode.data.is_predicted_high_risk_node = true;
      if (isSuspicious) {
        receiverNode.data.is_suspicious = true;
        receiverNode.data.suspicious_tx_count += 1;
      }
    }

    const senderMeta = resolveAccountMetadata(t.sender_account);
    const receiverMeta = resolveAccountMetadata(t.receiver_account);
    const edgePatterns: string[] = [];
    if (patterns.fanInAccounts.has(t.receiver_account)) edgePatterns.push("Fan-In");
    if (patterns.fanOutAccounts.has(t.sender_account)) edgePatterns.push("Fan-Out");
    if (patterns.circularTxIds.has(t.transaction_id)) edgePatterns.push("Circular");
    if (patterns.rapidTxIds.has(t.transaction_id)) edgePatterns.push("Rapid");
    if (patterns.multiHopTxIds.has(t.transaction_id)) edgePatterns.push("Multi-Hop");

    rawEdges.push({
      data: {
        id: t.transaction_id,
        source: t.sender_account,
        target: t.receiver_account,
        amount: t.amount,
        formatted_amount: `₹${t.amount.toLocaleString("en-IN")}`,
        timestamp: t.timestamp,
        device_id: t.device_id,
        sender_primary_device: t.sender_primary_device,
        is_new_device: Boolean(t.is_new_device),
        is_shared_device: Boolean(t.is_shared_device),
        shared_device_sender_count: t.shared_device_sender_count || 0,
        is_fraud: t.is_fraud,
        ground_truth_status: t.ground_truth_status,
        risk_score: t.risk_score,
        risk_level: t.risk_level,
        risk_factors: t.risk_factors || [],
        missing_fields: t.missing_fields || [],
        risk_reasons: t.risk_reasons || [],
        sender_id: t.sender_account,
        receiver_id: t.receiver_account,
        sender_name: senderMeta.is_verified_identity ? senderMeta.account_name : null,
        receiver_name: receiverMeta.is_verified_identity ? receiverMeta.account_name : null,
        sender_is_verified: senderMeta.is_verified_identity,
        receiver_is_verified: receiverMeta.is_verified_identity,
        risk_conclusion: t.risk_conclusion,
        conclusion_note: t.risk_conclusion,
        label: `₹${t.amount.toLocaleString("en-IN")}`,
        is_live: Boolean(t.is_live),
        has_data_quality_issue: Boolean(t.has_data_quality_issue),
        data_quality_note: t.data_quality_note,
        patterns: edgePatterns,
        is_aggregated: false,
        tx_count: 1,
      },
    });
  }

  // Optional Edge Aggregation (sender -> receiver collapsed into 1 weighted edge)
  let edges = rawEdges;
  if (aggregate) {
    const aggMap = new Map<string, any>();
    for (const e of rawEdges) {
      const d = e.data;
      const key = `${d.source}__${d.target}`;
      if (!aggMap.has(key)) {
        aggMap.set(key, {
          data: {
            ...d,
            id: `AGG_${d.source}_${d.target}`,
            is_aggregated: true,
            tx_count: 1,
            total_amount: d.amount,
            fraud_count: d.is_fraud === 1 ? 1 : 0,
            new_device_count: d.is_new_device ? 1 : 0,
            shared_device_count: d.is_shared_device ? 1 : 0,
            underlying_txs: [d],
          },
        });
      } else {
        const cur = aggMap.get(key).data;
        cur.tx_count += 1;
        cur.total_amount += d.amount;
        cur.amount = cur.total_amount;
        cur.formatted_amount = `₹${Math.round(cur.total_amount).toLocaleString("en-IN")}`;
        cur.label = `${cur.tx_count}× · ${cur.formatted_amount}`;
        if (d.is_fraud === 1) {
          cur.fraud_count += 1;
          cur.is_fraud = 1;
          cur.ground_truth_status = "CONFIRMED_FRAUD";
        }
        if (d.is_new_device) {
          cur.new_device_count += 1;
          cur.is_new_device = true;
        }
        if (d.is_shared_device) {
          cur.shared_device_count += 1;
          cur.is_shared_device = true;
        }
        if (d.is_live) cur.is_live = true;
        if ((RISK_RANK[d.risk_level] || 0) > (RISK_RANK[cur.risk_level] || 0)) {
          cur.risk_level = d.risk_level;
          cur.risk_score = Math.max(cur.risk_score, d.risk_score);
          cur.risk_factors = d.risk_factors;
          cur.risk_conclusion = d.risk_conclusion;
        }
        if (d.timestamp && (!cur.timestamp || d.timestamp > cur.timestamp)) {
          cur.timestamp = d.timestamp;
        }
        cur.underlying_txs.push(d);
      }
    }
    edges = Array.from(aggMap.values()).map((e) => {
      if (e.data.tx_count === 1) {
        return { data: { ...e.data.underlying_txs[0], is_aggregated: false, tx_count: 1 } };
      }
      return e;
    });
  }

  const nodes = Array.from(nodeMap.values()).map((n) => {
    const { _trust_samples, ...rest } = n.data;
    const observedTrust =
      rest.trust_score !== "Unknown" && rest.trust_score != null
        ? rest.trust_score
        : _trust_samples && _trust_samples.length > 0
          ? Math.round(_trust_samples.reduce((a: number, b: number) => a + b, 0) / _trust_samples.length)
          : "Unknown";
    return {
      data: {
        ...rest,
        trust_score: observedTrust,
        connected_count: rest.connected_accounts.size,
        connected_accounts: Array.from(rest.connected_accounts),
        devices_used: Array.from(rest.devices_used),
        device_count: rest.devices_used.size,
      },
    };
  });

  const liveCount = options.liveTransactions?.length || 0;
  const totalDbTransactions = patterns.dbSummary.total_dataset_transactions + liveCount;

  return {
    summary: {
      total_dataset_accounts: patterns.dbSummary.total_dataset_accounts,
      total_dataset_transactions: totalDbTransactions,
      total_dataset_suspicious: patterns.dbSummary.total_dataset_suspicious,
      total_new_device_transactions: patterns.dbSummary.total_new_device_txs,
      total_shared_devices: patterns.sharedDeviceMap.size,
      date_range: {
        min: patterns.dbSummary.min_timestamp,
        max: patterns.dbSummary.max_timestamp,
      },
      total_matching_transactions: totalMatchingCount,
      displayed_accounts: nodes.length,
      displayed_transactions: selectedTransactions.length,
      displayed_edges: edges.length,
      displayed_suspicious: displayedConfirmedFraud,
      displayed_new_device: displayedNewDevice,
      displayed_shared_device: displayedSharedDevice,
      displayed_risk_counts: displayedRiskCounts,
      is_aggregated: aggregate,
      sort_by: sortBy,
      classification_source: "Independent Behavioral Risk Engine & Ground-Truth Dataset (is_fraud)",
      subset_label: `Displaying ${selectedTransactions.length} of ${totalMatchingCount.toLocaleString()} matching transactions (${totalDbTransactions.toLocaleString()} in ledger)`,
    },
    patterns: {
      fan_in_count: patterns.fanInAccounts.size,
      fan_out_count: patterns.fanOutAccounts.size,
      circular_count: patterns.circularTxIds.size,
      circular_cycles_count: patterns.circularCycles.length,
      rapid_count: patterns.rapidTxIds.size,
      multi_hop_count: patterns.multiHopTxIds.size,
      shared_device_count: patterns.sharedDeviceMap.size,
      new_device_count: patterns.dbSummary.total_new_device_txs,
    },
    pattern_rules: {
      fan_in: `Fan-In Hub: At least 10 distinct senders within a rolling 72-hour window (${patterns.fanInAccounts.size} accounts)`,
      fan_out: `Fan-Out Hub: At least 10 distinct receivers within a rolling 72-hour window (${patterns.fanOutAccounts.size} accounts)`,
      circular: `Circular Reciprocal Cycle: Directed 2-hop loop within 7 days (${patterns.circularTxIds.size} transactions across ${patterns.circularCycles.length} loops)`,
      rapid: `Rapid Velocity: At least 5 transfers within 10 minutes from same sender (${patterns.rapidTxIds.size} transactions detected)`,
      multi_hop: `Multi-Hop Layering: Chained flow A -> B -> C within 12 hours with similar amount (±25%) (${patterns.multiHopTxIds.size} transactions)`,
    },
    target_transaction_id: targetTxnId || null,
    target_transaction_found: Boolean(
      targetTxnId &&
        selectedTransactions.some(
          (t) => String(t.transaction_id || "").toLowerCase() === targetTxnId.toLowerCase()
        )
    ),
    nodes,
    edges,
  };
}

/**
 * Directed BFS shortest-path fund-flow tracer between any two accounts across the full ledger + live txs.
 */
export function traceFundFlowPath(
  sourceId: string,
  targetId: string,
  liveTransactions: any[] = [],
  maxDepth: number = 6
) {
  const db = getDb();
  const patterns = getPatterns(liveTransactions);
  const src = (sourceId || "").trim().toUpperCase();
  const dst = (targetId || "").trim().toUpperCase();

  if (!src || !dst) {
    return { found: false, error: "Both source and target account IDs are required." };
  }
  if (src === dst) {
    return { found: false, error: "Source and target accounts must be different." };
  }

  // Build adjacency list over full ledger + live
  const adj = new Map<string, any[]>();
  const addEdge = (tx: any) => {
    if (!tx.sender_account || !tx.receiver_account || tx.sender_account === tx.receiver_account) return;
    if (!adj.has(tx.sender_account)) adj.set(tx.sender_account, []);
    adj.get(tx.sender_account)!.push(tx);
  };

  if (db) {
    const rows: any[] = db
      .prepare(
        "SELECT transaction_id, sender_account, receiver_account, amount, timestamp, device_id, sender_account_type, sender_trust_score, sender_primary_device, receiver_trust_score, is_fraud FROM transactions"
      )
      .all();
    for (const r of rows) addEdge(buildTxObjectFromDbRow(r));
  }
  for (const lt of liveTransactions) addEdge(buildTxObjectFromLive(lt));

  // BFS
  const queue: Array<{ account: string; pathEdges: any[] }> = [{ account: src, pathEdges: [] }];
  const visited = new Set<string>([src]);
  let foundPath: any[] | null = null;

  while (queue.length > 0) {
    const { account, pathEdges } = queue.shift()!;
    if (pathEdges.length >= maxDepth) continue;
    const outgoing = adj.get(account) || [];
    for (const tx of outgoing) {
      if (tx.receiver_account === dst) {
        foundPath = [...pathEdges, tx];
        break;
      }
      if (!visited.has(tx.receiver_account)) {
        visited.add(tx.receiver_account);
        queue.push({ account: tx.receiver_account, pathEdges: [...pathEdges, tx] });
      }
    }
    if (foundPath) break;
  }

  if (!foundPath) {
    return {
      found: false,
      source: src,
      target: dst,
      max_depth: maxDepth,
      message: `No directed fund-flow path found from ${src} to ${dst} within ${maxDepth} hops.`,
    };
  }

  const nodeIds = Array.from(
    new Set([src, ...foundPath.map((e) => e.receiver_account)])
  );
  const nodes = nodeIds.map((accId) => {
    const meta = resolveAccountMetadata(accId);
    return {
      data: {
        id: accId,
        label: accId,
        account_id: accId,
        account_name: meta.is_verified_identity ? meta.account_name : null,
        upi_id: meta.is_verified_identity ? meta.upi_id : null,
        account_type: meta.account_type,
        trust_score: meta.trust_score,
        is_verified_identity: meta.is_verified_identity,
        in_degree: 0,
        out_degree: 0,
        total_received: 0,
        total_sent: 0,
        total_volume: 0,
        connected_count: 0,
        connected_accounts: [],
        is_suspicious: false,
        is_confirmed_fraud_node: false,
        is_predicted_high_risk_node: false,
        has_shared_device: patterns.sharedDeviceAccounts.has(accId),
        patterns: [],
      },
    };
  });

  const edges = foundPath.map((t) => ({
    data: {
      ...t,
      id: t.transaction_id,
      source: t.sender_account,
      target: t.receiver_account,
      formatted_amount: `₹${t.amount.toLocaleString("en-IN")}`,
      label: `₹${t.amount.toLocaleString("en-IN")}`,
      conclusion_note: t.risk_conclusion,
    },
  }));

  return {
    found: true,
    source: src,
    target: dst,
    hops: foundPath.length,
    path_accounts: nodeIds,
    total_volume: Math.round(foundPath.reduce((s, e) => s + e.amount, 0)),
    contains_confirmed_fraud: foundPath.some((e) => e.is_fraud === 1),
    nodes,
    edges,
  };
}

/**
 * Fetch shared-device cluster details for a specific device or top shared devices.
 */
export function fetchSharedDevicesSummary(liveTransactions: any[] = [], limit: number = 30) {
  const patterns = getPatterns(liveTransactions);
  const clusters = Array.from(patterns.sharedDeviceMap.entries())
    .map(([device_id, senders]) => ({
      device_id,
      account_count: senders.size,
      accounts: Array.from(senders),
    }))
    .sort((a, b) => b.account_count - a.account_count)
    .slice(0, limit);

  return {
    total_shared_devices: patterns.sharedDeviceMap.size,
    clusters,
  };
}

export function fetchAccountHistoryGraph(
  accountId: string,
  limit: number = 60,
  liveTransactions: any[] = []
) {
  const db = getDb();
  const patterns = getPatterns(liveTransactions);
  const cleanId = (accountId || "").trim().toUpperCase();
  const meta = resolveAccountMetadata(cleanId);

  const liveMatches = (liveTransactions || []).filter(
    (t) =>
      String(t.sender_account || "").toUpperCase() === cleanId ||
      String(t.receiver_account || "").toUpperCase() === cleanId
  );

  let rawTransactions: any[] = [];
  if (db) {
    try {
      rawTransactions = db
        .prepare(
          "SELECT transaction_id, sender_account, receiver_account, amount, timestamp, device_id, sender_account_type, sender_trust_score, sender_primary_device, receiver_trust_score, is_fraud FROM transactions WHERE sender_account = ? OR receiver_account = ? ORDER BY timestamp DESC"
        )
        .all(cleanId, cleanId);
    } catch (e) {
      console.warn("[graphService] Notice querying account history graph:", e);
    }
  }

  if (rawTransactions.length === 0 && liveMatches.length === 0 && !meta.is_verified_identity) {
    return {
      found: false,
      error: "Account not found",
      account_id: cleanId,
      total_transactions: 0,
      total_incoming: 0,
      total_outgoing: 0,
      nodes: [],
      edges: [],
    };
  }

  const combinedHistory = [
    ...liveMatches.map((lt) => buildTxObjectFromLive(lt)),
    ...rawTransactions.map((r) => buildTxObjectFromDbRow(r)),
  ];

  const incomingAll = combinedHistory.filter((t) => t.receiver_account === cleanId);
  const outgoingAll = combinedHistory.filter((t) => t.sender_account === cleanId);
  const selectedHistory = combinedHistory.slice(0, limit);
  const isLiveDemoOnly = rawTransactions.length === 0 && liveMatches.length > 0;

  const nodeMap = new Map<string, any>();
  const ensureNode = (acc: string) => {
    if (nodeMap.has(acc)) return;
    const aMeta = resolveAccountMetadata(acc);
    nodeMap.set(acc, {
      data: {
        id: acc,
        label: acc,
        account_id: acc,
        account_name: aMeta.is_verified_identity ? aMeta.account_name : null,
        upi_id: aMeta.is_verified_identity ? aMeta.upi_id : null,
        account_type: aMeta.account_type,
        trust_score: aMeta.trust_score,
        _trust_samples: [],
        current_balance: aMeta.current_balance,
        account_status: aMeta.account_status,
        is_verified_identity: aMeta.is_verified_identity,
        in_degree: 0,
        out_degree: 0,
        total_received: 0,
        total_sent: 0,
        total_volume: 0,
        connected_accounts: new Set<string>(),
        is_suspicious: false,
        is_confirmed_fraud_node: false,
        is_predicted_high_risk_node: false,
        has_shared_device: patterns.sharedDeviceAccounts.has(acc),
        patterns: [],
        is_live_demo_account: acc === cleanId ? isLiveDemoOnly : false,
      },
    });
  };

  ensureNode(cleanId);
  const edges: any[] = [];

  for (const t of selectedHistory) {
    ensureNode(t.sender_account);
    ensureNode(t.receiver_account);

    const sNode = nodeMap.get(t.sender_account).data;
    const rNode = nodeMap.get(t.receiver_account).data;
    sNode.out_degree += 1;
    sNode.total_sent += t.amount;
    sNode.total_volume += t.amount;
    sNode.connected_accounts.add(t.receiver_account);
    rNode.in_degree += 1;
    rNode.total_received += t.amount;
    rNode.total_volume += t.amount;
    rNode.connected_accounts.add(t.sender_account);
    if (t.sender_trust_score != null && Number.isFinite(Number(t.sender_trust_score))) {
      sNode._trust_samples.push(Number(t.sender_trust_score));
    }
    if (t.receiver_trust_score != null && Number.isFinite(Number(t.receiver_trust_score))) {
      rNode._trust_samples.push(Number(t.receiver_trust_score));
    }

    const isFraud = t.is_fraud === 1;
    const isHigh = t.risk_level === "HIGH" || t.risk_level === "CRITICAL";
    if (isFraud) {
      sNode.is_confirmed_fraud_node = true;
      rNode.is_confirmed_fraud_node = true;
    }
    if (isHigh) {
      sNode.is_predicted_high_risk_node = true;
      rNode.is_predicted_high_risk_node = true;
    }
    if (isFraud || isHigh) {
      sNode.is_suspicious = true;
      rNode.is_suspicious = true;
    }

    const sMeta = resolveAccountMetadata(t.sender_account);
    const rMeta = resolveAccountMetadata(t.receiver_account);
    edges.push({
      data: {
        ...t,
        id: t.transaction_id,
        source: t.sender_account,
        target: t.receiver_account,
        formatted_amount: `₹${t.amount.toLocaleString("en-IN")}`,
        sender_id: t.sender_account,
        receiver_id: t.receiver_account,
        sender_name: sMeta.is_verified_identity ? sMeta.account_name : null,
        receiver_name: rMeta.is_verified_identity ? rMeta.account_name : null,
        sender_is_verified: sMeta.is_verified_identity,
        receiver_is_verified: rMeta.is_verified_identity,
        conclusion_note: t.risk_conclusion,
        label: `₹${t.amount.toLocaleString("en-IN")}`,
        is_historical: !t.is_live,
      },
    });
  }

  const nodes = Array.from(nodeMap.values()).map((n) => {
    const { _trust_samples, ...rest } = n.data;
    const observedTrust =
      rest.trust_score !== "Unknown" && rest.trust_score != null
        ? rest.trust_score
        : _trust_samples && _trust_samples.length > 0
          ? Math.round(_trust_samples.reduce((a: number, b: number) => a + b, 0) / _trust_samples.length)
          : "Unknown";
    return {
      data: {
        ...rest,
        trust_score: observedTrust,
        connected_count: rest.connected_accounts.size,
        connected_accounts: Array.from(rest.connected_accounts),
      },
    };
  });

  return {
    found: true,
    account_id: cleanId,
    account_name: meta.is_verified_identity ? meta.account_name : null,
    total_transactions: combinedHistory.length,
    total_incoming: incomingAll.length,
    total_outgoing: outgoingAll.length,
    total_received: incomingAll.reduce((s, t) => s + t.amount, 0),
    total_sent: outgoingAll.reduce((s, t) => s + t.amount, 0),
    is_live_demo_account: isLiveDemoOnly,
    live_demo_note: isLiveDemoOnly ? "Live demo account - no historical ledger records" : null,
    displayed_count: selectedHistory.length,
    has_more: combinedHistory.length > limit,
    remaining_count: Math.max(0, combinedHistory.length - limit),
    incoming_transactions: incomingAll.slice(0, 30),
    outgoing_transactions: outgoingAll.slice(0, 30),
    nodes,
    edges,
  };
}

export function fetchAccountDeepAudit(accountId: string, liveTransactions: any[] = []) {
  const db = getDb();
  const cleanId = (accountId || "").trim().toUpperCase();
  const meta = resolveAccountMetadata(cleanId);
  const patterns = getPatterns(liveTransactions);

  const liveMatches = (liveTransactions || []).filter(
    (t) =>
      String(t.sender_account || "").toUpperCase() === cleanId ||
      String(t.receiver_account || "").toUpperCase() === cleanId
  );

  let transactions: any[] = [];
  if (db) {
    try {
      transactions = db
        .prepare(
          "SELECT transaction_id, sender_account, receiver_account, amount, timestamp, device_id, sender_primary_device, is_fraud, sender_trust_score, receiver_trust_score FROM transactions WHERE sender_account = ? OR receiver_account = ? ORDER BY timestamp DESC"
        )
        .all(cleanId, cleanId);
    } catch (e) {
      console.warn("[graphService] Notice querying account history:", e);
    }
  }

  if (transactions.length === 0 && liveMatches.length === 0 && !meta.is_verified_identity) {
    return { found: false, error: "Account not found", account_id: cleanId };
  }

  const isLiveDemoOnly = transactions.length === 0 && liveMatches.length > 0;
  transactions = [...liveMatches.map(buildTxObjectFromLive), ...transactions];

  const incomingTxs = transactions.filter((t) => t.receiver_account === cleanId);
  const outgoingTxs = transactions.filter((t) => t.sender_account === cleanId);
  const suspiciousTxs = transactions.filter((t) => t.is_fraud === 1);

  const counterparties = new Set<string>();
  const devices = new Set<string>();
  const allScores: number[] = [];

  for (const t of transactions) {
    if (t.sender_account === cleanId) {
      counterparties.add(t.receiver_account);
      if (t.sender_trust_score != null) allScores.push(Number(t.sender_trust_score));
      if (t.device_id) devices.add(t.device_id);
    }
    if (t.receiver_account === cleanId) {
      counterparties.add(t.sender_account);
      if (t.receiver_trust_score != null) allScores.push(Number(t.receiver_trust_score));
    }
  }

  const avgObservedTrust =
    allScores.length > 0
      ? Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length)
      : "Unknown";

  const totalSent = outgoingTxs.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const totalReceived = incomingTxs.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

  const accountPatterns: string[] = [];
  const patternDetails: Record<string, any> = {};

  if (patterns.fanInAccounts.has(cleanId)) {
    const p = patterns.fanInAccounts.get(cleanId)!;
    accountPatterns.push(`Fan-In Hub (${p.distinct_counterparties} distinct senders in 72h)`);
    patternDetails.fan_in = p;
  }
  if (patterns.fanOutAccounts.has(cleanId)) {
    const p = patterns.fanOutAccounts.get(cleanId)!;
    accountPatterns.push(`Fan-Out Hub (${p.distinct_counterparties} distinct receivers in 72h)`);
    patternDetails.fan_out = p;
  }
  if (patterns.circularAccounts.has(cleanId)) {
    accountPatterns.push("Circular Reciprocal Cycle (7-day window)");
    patternDetails.circular = {
      note: "Participates in directed 2-hop reciprocal transaction cycles within 7 days.",
    };
  }
  if (patterns.rapidAccounts.has(cleanId)) {
    accountPatterns.push("Rapid Velocity (≥5 transfers in 10 minutes)");
  }
  if (patterns.multiHopAccounts.has(cleanId)) {
    accountPatterns.push("Multi-Hop Transit Account (12-hour chained flow)"); // Fixed: 12h matches SQL/code
  }

  const sharedDevicesUsed = Array.from(devices)
    .filter((d) => patterns.sharedDeviceMap.has(d))
    .map((d) => ({
      device_id: d,
      shared_with: Array.from(patterns.sharedDeviceMap.get(d)!).filter((a) => a !== cleanId),
    }));

  const enrichedRecentTxs = transactions.slice(0, 15).map((t) => {
    const evaluated = modelRisk(t);
    const sMeta = resolveAccountMetadata(t.sender_account);
    const rMeta = resolveAccountMetadata(t.receiver_account);
    const relatedPatterns: string[] = [];
    if (patterns.fanInAccounts.has(t.receiver_account)) {
      const p = patterns.fanInAccounts.get(t.receiver_account)!;
      relatedPatterns.push(`Receiver is Fan-In Hub (${p.distinct_counterparties} senders in 72h)`);
    }
    if (patterns.fanOutAccounts.has(t.sender_account)) {
      const p = patterns.fanOutAccounts.get(t.sender_account)!;
      relatedPatterns.push(`Sender is Fan-Out Hub (${p.distinct_counterparties} receivers in 72h)`);
    }
    if (patterns.circularTxIds.has(t.transaction_id)) relatedPatterns.push("Participates in directed circular cycle");
    if (patterns.rapidTxIds.has(t.transaction_id)) relatedPatterns.push("Rapid velocity burst (≥5 in 10m)");
    if (patterns.multiHopTxIds.has(t.transaction_id)) relatedPatterns.push("Multi-hop layering chain (12h)");

    return {
      transaction_id: t.transaction_id,
      sender_account: t.sender_account,
      receiver_account: t.receiver_account,
      amount: Number(t.amount) || 0,
      timestamp: t.timestamp,
      device_id: t.device_id || null,
      is_new_device: Boolean(t.device_id && t.sender_primary_device && t.device_id !== t.sender_primary_device),
      is_fraud: t.is_fraud,
      risk_score: evaluated.risk_score,
      risk_level: evaluated.risk_level,
      risk_factors: evaluated.risk_factors || [],
      risk_reasons: evaluated.reasons || [],
      risk_conclusion: evaluated.risk_conclusion,
      sender_is_verified: sMeta.is_verified_identity,
      sender_name: sMeta.is_verified_identity ? sMeta.account_name : null,
      receiver_is_verified: rMeta.is_verified_identity,
      receiver_name: rMeta.is_verified_identity ? rMeta.account_name : null,
      patterns: relatedPatterns,
    };
  });

  return {
    account_id: cleanId,
    account_name: meta.is_verified_identity ? meta.account_name : null,
    account_holder: meta.is_verified_identity ? meta.account_name : null,
    upi_id: meta.is_verified_identity ? meta.upi_id : null,
    account_type: meta.account_type,
    trust_score: meta.is_verified_identity ? meta.trust_score : avgObservedTrust,
    observed_transaction_trust: avgObservedTrust,
    is_verified_identity: meta.is_verified_identity,
    total_incoming_transactions: incomingTxs.length,
    total_outgoing_transactions: outgoingTxs.length,
    total_amount_received: totalReceived,
    total_amount_sent: totalSent,
    unique_connected_accounts_count: counterparties.size,
    counterparties: Array.from(counterparties),
    devices_used: Array.from(devices),
    shared_devices: sharedDevicesUsed,
    associated_suspicious_transactions: suspiciousTxs.slice(0, 10),
    total_suspicious_transactions_count: suspiciousTxs.length,
    fraud_rate_percentage:
      transactions.length > 0 ? Math.round((suspiciousTxs.length / transactions.length) * 1000) / 10 : 0,
    patterns: accountPatterns,
    pattern_details: patternDetails,
    recent_transactions: enrichedRecentTxs,
    found: true,
    is_live_demo_account: isLiveDemoOnly,
    live_demo_note: isLiveDemoOnly ? "Live demo account - no historical ledger records" : null,
  };
}
