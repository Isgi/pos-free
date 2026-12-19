// Account usage from Cloudflare's GraphQL Analytics API, for /sistem and the daily summary.
// Needs two Worker secrets: CF_ACCOUNT_ID and CF_API_TOKEN (a token with only
// "Account → Account Analytics → Read"). Without them this returns null.
// Docs: developers.cloudflare.com/analytics/graphql-api, …/d1/observability/metrics-analytics,
// …/r2/platform/metrics-analytics. Numbers lag a few minutes behind.

// Workers Free plan limits (developers.cloudflare.com/workers/platform/limits, d1/platform/limits,
// d1/platform/pricing, r2/pricing). Requests and D1 rows are per ACCOUNT and reset 00:00 UTC;
// R2 operations are per month.
export const FREE_LIMITS = {
  requestsPerDay: 100_000,
  cpuMsPerRequest: 10,
  d1RowsReadPerDay: 5_000_000,
  d1RowsWrittenPerDay: 100_000,
  d1BytesPerDatabase: 500_000_000,
  r2Bytes: 10_000_000_000,
  r2ClassAPerMonth: 1_000_000,
  r2ClassBPerMonth: 10_000_000,
};

// r2/pricing: which operations are Class A (writes, lists) and Class B (reads). Others are free.
const CLASS_A = new Set(['ListBuckets', 'PutBucket', 'ListObjects', 'PutObject', 'CopyObject', 'CompleteMultipartUpload', 'CreateMultipartUpload', 'LifecycleStorageTierTransition', 'ListMultipartUploads', 'UploadPart', 'UploadPartCopy', 'ListParts', 'PutBucketEncryption', 'PutBucketCors', 'PutBucketLifecycleConfiguration']);
const CLASS_B = new Set(['HeadBucket', 'HeadObject', 'GetObject', 'UsageSummary', 'GetBucketEncryption', 'GetBucketLocation', 'GetBucketCors', 'GetBucketLifecycleConfiguration']);

// One request (= one subrequest) with every dataset; a failing dataset leaves the others.
const QUERY = `query Usage($account: string!, $dayStart: Time!, $now: Time!, $day: Date!, $monthStart: Time!) {
  viewer { accounts(filter: { accountTag: $account }) {
    workers: workersInvocationsAdaptive(limit: 1, filter: { datetime_geq: $dayStart, datetime_leq: $now }) {
      sum { requests errors } quantiles { cpuTimeP50 cpuTimeP99 }
    }
    d1: d1AnalyticsAdaptiveGroups(limit: 1, filter: { date_geq: $day, date_leq: $day }) {
      sum { rowsRead rowsWritten }
    }
    r2: r2OperationsAdaptiveGroups(limit: 100, filter: { datetime_geq: $monthStart, datetime_leq: $now }) {
      sum { requests } dimensions { actionType }
    }
  } }
}`;

export async function fetchUsage(env, nowMs = Date.now()) {
  if (!env.CF_ACCOUNT_ID || !env.CF_API_TOKEN) return null;
  const now = new Date(nowMs);
  const day = now.toISOString().slice(0, 10);
  const variables = {
    account: env.CF_ACCOUNT_ID,
    dayStart: `${day}T00:00:00Z`,
    now: now.toISOString().replace(/\.\d+Z$/, 'Z'),
    day,
    monthStart: `${day.slice(0, 7)}-01T00:00:00Z`,
  };
  let body;
  try {
    const res = await fetch('https://api.cloudflare.com/client/v4/graphql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.CF_API_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: QUERY, variables }),
    });
    body = await res.json().catch(() => null);
    if (!res.ok && !body?.data) return { error: `HTTP ${res.status}` };
  } catch (e) {
    return { error: e.message };
  }
  const account = body?.data?.viewer?.accounts?.[0];
  if (!account) return { error: body?.errors?.[0]?.message ?? 'no data (check CF_ACCOUNT_ID and the token permission)' };
  const w = account.workers?.[0];
  const d = account.d1?.[0];
  let classA = 0, classB = 0;
  for (const g of account.r2 ?? []) {
    if (CLASS_A.has(g.dimensions?.actionType)) classA += g.sum.requests;
    else if (CLASS_B.has(g.dimensions?.actionType)) classB += g.sum.requests;
  }
  return {
    // cpuTime quantiles are in microseconds.
    requests: w ? w.sum.requests : account.workers ? 0 : null,
    errors: w ? w.sum.errors : account.workers ? 0 : null,
    cpuP50Ms: w ? w.quantiles.cpuTimeP50 / 1000 : null,
    cpuP99Ms: w ? w.quantiles.cpuTimeP99 / 1000 : null,
    rowsRead: d ? d.sum.rowsRead : account.d1 ? 0 : null,
    rowsWritten: d ? d.sum.rowsWritten : account.d1 ? 0 : null,
    r2ClassA: account.r2 ? classA : null,
    r2ClassB: account.r2 ? classB : null,
    error: body.errors?.length ? body.errors[0].message : null,
  };
}
