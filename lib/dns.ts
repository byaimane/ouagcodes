import { resolveCname, resolveTxt } from 'node:dns/promises';
import { CNAME_TARGET } from './env';

// ============================================================================
// Custom-domain DNS verification (Node dns/promises)
//   Required CNAME:  <domain>            -> cname.ouag.codes
//   Required TXT:    _ouag-verify.<domain> -> ouag-verify=<token>
// ============================================================================

export const VERIFY_TXT_PREFIX = 'ouag-verify';
export const TXT_HOST_PREFIX = '_ouag-verify';

export function txtRecordName(domain: string): string {
  return `${TXT_HOST_PREFIX}.${domain}`;
}

export function txtRecordValue(token: string): string {
  return `${VERIFY_TXT_PREFIX}=${token}`;
}

export function verificationInstructions(domain: string, token: string) {
  return {
    cname: { host: domain, type: 'CNAME' as const, value: CNAME_TARGET },
    txt: { host: txtRecordName(domain), type: 'TXT' as const, value: txtRecordValue(token) },
  };
}

async function safeResolveCname(domain: string): Promise<string[]> {
  try {
    const recs = await resolveCname(domain);
    return recs.map((r) => r.replace(/\.$/, '').toLowerCase());
  } catch {
    return [];
  }
}

async function safeResolveTxt(host: string): Promise<string[]> {
  try {
    const recs = await resolveTxt(host);
    return recs.map((parts) => parts.join('').trim());
  } catch {
    return [];
  }
}

export interface DomainCheckResult {
  ok: boolean;
  cnameOk: boolean;
  txtOk: boolean;
  cnameRecords: string[];
  txtRecords: string[];
  expectedCname: string;
  expectedTxt: string;
  txtHost: string;
  reason?: string;
}

export async function checkCustomDomainDns(domain: string, token: string): Promise<DomainCheckResult> {
  const d = domain.trim().toLowerCase().replace(/\.$/, '');
  const expectedCname = CNAME_TARGET.toLowerCase();
  const expectedTxt = txtRecordValue(token);

  const [cnameRecords, txtRecords] = await Promise.all([safeResolveCname(d), safeResolveTxt(txtRecordName(d))]);

  const cnameOk = cnameRecords.some((r) => r === expectedCname || r.endsWith(`.${expectedCname}`));
  const txtOk = txtRecords.includes(expectedTxt);

  return {
    // require BOTH CNAME routing AND ownership proof
    ok: cnameOk && txtOk,
    cnameOk,
    txtOk,
    cnameRecords,
    txtRecords,
    expectedCname,
    expectedTxt,
    txtHost: txtRecordName(d),
    reason: !txtOk ? 'TXT verification record not found' : !cnameOk ? 'CNAME not pointing to ' + expectedCname : undefined,
  };
}
