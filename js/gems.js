// The medal for multiplayer wins: an emerald beside the name, a new colour from 1, 10, 25, 50 and 100 wins on.
export const TIERS = [
  { from: 1, name: 'Gelber Smaragd', c: ['#fff6b8', '#ffd83d', '#eeb010', '#b87900'] },
  { from: 10, name: 'Grüner Smaragd', c: ['#c4ffd6', '#35dd7c', '#12ab58', '#056b36'] },
  { from: 25, name: 'Blauer Smaragd', c: ['#c8ecff', '#3fa9ff', '#1673e6', '#0a3f9c'] },
  { from: 50, name: 'Roter Smaragd', c: ['#ffd0cc', '#ff4a50', '#d81633', '#850a22'] },
  { from: 100, name: 'Lila Smaragd', c: ['#f6d4ff', '#c65cff', '#8f22ea', '#4a0a96'] },
];
export const tierOf = (wins) => TIERS.reduce((a, t, i) => ((+wins || 0) >= t.from ? i : a), -1);
export const winsText = (n) => `${n} ${n === 1 ? 'Sieg' : 'Siege'}`;

// tier: 0..4; the highest one sits in a gold setting and sparkles
export function gemSVG(tier, cls = '') {
  const t = TIERS[tier]; if (!t) return '';
  const [hi, a, b, lo] = t.c, top = tier === 4;
  return `<svg class="gem g${tier + 1} ${cls}" viewBox="0 0 24 24" role="img" aria-label="${t.name}">${top ? '<path d="M7.6.4h8.8l5.4 5.4v12.4l-5.4 5.4H7.6l-5.4-5.4V5.8z" fill="#ffd257" stroke="#a86a08" stroke-width=".7"/>' : ''}
    <g${top ? ' transform="translate(2.1 2.1) scale(.825)"' : ''}><path d="M8 1.2h8l5.2 5.2v11.2L16 22.8H8l-5.2-5.2V6.4z" fill="${b}"/>
    <path d="M8 1.2h8L14.4 6H9.6z" fill="${hi}"/><path d="M8 1.2 9.6 6 7.4 8.2 2.8 6.4z" fill="${a}"/><path d="M2.8 6.4l4.6 1.8v7.6l-4.6 1.8z" fill="${hi}" opacity=".75"/>
    <path d="M16 22.8H8L9.6 18h4.8z" fill="${lo}"/><path d="M21.2 17.6 16 22.8 14.4 18l2.2-2.2z" fill="${lo}" opacity=".8"/><path d="M9.6 6h4.8l2.2 2.2v7.6L14.4 18H9.6l-2.2-2.2V8.2z" fill="${a}"/>
    <path d="M9.6 6h4.8L7.4 14.6V8.2z" fill="#fff" opacity=".6"/><path d="M8 1.2h8l5.2 5.2v11.2L16 22.8H8l-5.2-5.2V6.4z" fill="none" stroke="${lo}" stroke-width="1.1" stroke-linejoin="round"/></g>
    ${top ? '<path class="spark" d="M19 .2l1 2.8 2.8 1-2.8 1-1 2.8-1-2.8-2.8-1 2.8-1z" fill="#fff"/><path class="spark s2" d="M4.6 15.8l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" fill="#fff"/>' : ''}</svg>`;
}
export const gemFor = (wins, cls) => gemSVG(tierOf(wins), cls);
