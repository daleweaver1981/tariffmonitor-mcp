// Proposed Section 301 "structural excess capacity" duties: USTR notices published 3 Dec 2026, one per economy.
// Proposals only: never added to a total. Each figure is the notice's own wording ("up to N percent, net of ...").
// alt = the higher rate the notice names if USTR finds consultations or commitments unsatisfactory (none printed for VN, SG, IN).
const MFN = 'net of the MFN rate and existing Section 301 duties', S301 = 'net of existing Section 301 duties';
const P = {
  MY: ['Malaysia', '2026-24542', 18, S301, 25], EU: ['the European Union', '2026-24543', 15, MFN, 20], ID: ['Indonesia', '2026-24544', 18, S301, 25],
  VN: ['Vietnam', '2026-24545', 35, S301], SG: ['Singapore', '2026-24546', 20, S301], CH: ['Switzerland', '2026-24547', 15, MFN, 20],
  BD: ['Bangladesh', '2026-24548', 18, S301, 20], CN: ['China', '2026-24549', 20, 'net of the Section 301 forced-labor duty', 40],
  IN: ['India', '2026-24550', 25, S301], JP: ['Japan', '2026-24551', 15, MFN, 20], TH: ['Thailand', '2026-24554', 18, S301, 25],
  KR: ['Korea', '2026-24555', 15, MFN, 25], TW: ['Taiwan', '2026-24558', 15, MFN, 25], KH: ['Cambodia', '2026-24559', 18, S301, 25],
};
const EU = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' '));
export const proposedFor = (iso2) => P[EU.has(iso2) ? 'EU' : iso2] || null;
export function proposedNote(iso2, today = new Date().toISOString().slice(0, 10)) {
  const p = proposedFor(String(iso2 || '').toUpperCase());
  if (!p) return '';
  const [name, doc, rate, net, alt] = p;
  return `Proposed, not included in the total above: on 3 Dec 2026 USTR proposed considering an additional Section 301 duty (structural excess capacity) of up to ${rate}% on goods of ${name}, ${net}`
    + (alt ? `, or up to ${alt}% if it finds talks or commitments unsatisfactory` : '') + (iso2 === 'CN' ? '; up to 10% on goods in its Annex A' : '') + `, with listed exemptions (FR Doc. ${doc}). `
    + (today < '2027-01-26' ? 'Written comments are due 5 Jan 2027 and hearings begin 25 Jan 2027. ' : 'Comments were due 5 Jan 2027 and hearings were set to begin 25 Jan 2027, so this may have changed since. ')
    + 'Check for a final notice before relying on either outcome.';
}
