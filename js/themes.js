// The 10 worlds: from a bright morning (world 1) to the dark, magical void (world 10).
// Each world sets CSS custom properties on <body>.

const W = (o) => o;
export const WORLDS = [
  W({ name: 'Sonnenaufgang', fx: 'motes', dark: false, color: '#6cc3ff',
    ui: ['rgba(255,255,255,.88)', 'rgba(240,248,255,.92)', '#7fb4e6', '#1d3557', '#4f6d8f', '#1d3557', '#1d3557', '#ff8a3d'],
    btn: ['linear-gradient(180deg,#ffffff,#e3f1ff)', '#2b5c99'], prim: ['linear-gradient(180deg,#ffd45c,#ffab2e)', '#5a3000'],
    back: ['linear-gradient(160deg,#5aa9f0,#2f74c9)', '#ffffff', 'radial-gradient(circle at 50% 50%,rgba(255,255,255,.25) 0 18%,transparent 19%) 0 0/14px 14px', '☀', '#ffe27a'],
    tower: ['#e9eef5', '#ffffff', '#cfd8e6', '#7fb4e6'], seg: ['linear-gradient(90deg,#ffb347,#ff7a3d)', '#ffb347', 'rgba(29,53,87,.15)'] }),
  W({ name: 'Blütental', fx: 'petals', dark: false, color: '#ffb0cc',
    ui: ['rgba(255,250,252,.9)', 'rgba(255,240,246,.94)', '#f09bbd', '#5a2a43', '#8a5a73', '#b0306a', '#5a2a43', '#e0457b'],
    btn: ['linear-gradient(180deg,#ffffff,#ffe6f0)', '#b0306a'], prim: ['linear-gradient(180deg,#ff9ec4,#e85a92)', '#ffffff'],
    back: ['linear-gradient(160deg,#f48fb6,#d0558a)', '#ffffff', 'radial-gradient(circle,rgba(255,255,255,.3) 20%,transparent 22%) 0 0/12px 12px', '✿', '#ffffff'],
    tower: ['#f7efe6', '#fffaf3', '#e6d9c9', '#f09bbd'], seg: ['linear-gradient(90deg,#ff9ec4,#ffd36b)', '#ff9ec4', 'rgba(90,42,67,.14)'] }),
  W({ name: 'Goldene Dünen', fx: 'dust', dark: false, color: '#ffb347',
    ui: ['rgba(255,246,226,.9)', 'rgba(255,240,210,.94)', '#d9a050', '#4a2c0e', '#8a6232', '#a0521a', '#4a2c0e', '#139c94'],
    btn: ['linear-gradient(180deg,#fff7e6,#f3dcb0)', '#8a4a14'], prim: ['linear-gradient(180deg,#3fd0c9,#139c94)', '#ffffff'],
    back: ['linear-gradient(160deg,#1fb3aa,#0d7a74)', '#f3cf7a', 'repeating-linear-gradient(45deg,transparent 0 6px,rgba(243,207,122,.3) 6px 8px)', '◈', '#f3cf7a'],
    tower: ['#c98d45', '#f0c47c', '#b07433', '#ffe7b0'], seg: ['linear-gradient(90deg,#3fd0c9,#ffd45c)', '#3fd0c9', 'rgba(74,44,14,.14)'] }),
  W({ name: 'Kristallsee', fx: 'motes', dark: false, color: '#5cc6cf',
    ui: ['rgba(240,255,255,.82)', 'rgba(225,250,252,.9)', '#5cc6cf', '#0d3b45', '#3d7480', '#0d6c7a', '#0d3b45', '#e0408a'],
    btn: ['linear-gradient(180deg,#ffffff,#d6f6f8)', '#0d6c7a'], prim: ['linear-gradient(180deg,#5ad7e0,#1d93a6)', '#ffffff'],
    back: ['linear-gradient(150deg,#bff3f8,#5cc0d6)', '#ffffff', 'conic-gradient(from 45deg,#7fd3e6,#e2fbff,#7fd3e6,#e2fbff,#7fd3e6)', '❖', '#ffffff'],
    tower: ['#9fe6f0', '#e8ffff', '#6bc9da', '#ffffff'], seg: ['linear-gradient(90deg,#5ad7e0,#ffffff)', '#5ad7e0', 'rgba(13,59,69,.15)'] }),
  W({ name: 'Abendrot', fx: 'leaves', dark: true, color: '#ff9a5c',
    ui: ['linear-gradient(180deg,rgba(74,30,58,.9),rgba(42,16,38,.92))', '#2a1026', '#ff9a5c', '#ffe8d6', '#f0b49a', '#ffb070', '#fff1e4', '#ffcf5a'],
    btn: ['linear-gradient(180deg,#6b2e4f,#3d1a36)', '#ffc48a'], prim: ['linear-gradient(180deg,#ffc070,#ff7a45)', '#3d1a36'],
    back: ['linear-gradient(160deg,#c2453f,#7a2140)', '#ffc48a', 'repeating-linear-gradient(135deg,transparent 0 7px,rgba(255,196,138,.25) 7px 9px)', '❦', '#ffd9a8'],
    tower: ['#3d1a36', '#5a2a4a', '#2a1026', '#ffb347'], seg: ['linear-gradient(90deg,#ffc070,#ff5a5a)', '#ff9a5c', 'rgba(255,255,255,.14)'] }),
  W({ name: 'Glutschmiede', fx: 'embers', dark: true, color: '#ff7a1a',
    ui: ['linear-gradient(180deg,#24100b,#120604)', '#140705', '#ff7a1a', '#ffe6c7', '#e89a6a', '#ffb347', '#fff0d6', '#ffdd55'],
    btn: ['linear-gradient(180deg,#3a1a10,#160805)', '#ffb347'], prim: ['linear-gradient(180deg,#ffb347,#ff6a00)', '#1a0503'],
    back: ['radial-gradient(circle at 50% 45%,#8a2008,#2a0804 72%)', '#ff7a1a', 'none', '᛭', '#ffb347'],
    tower: ['#0d0605', '#2b1612', '#080303', '#ff5a00'], seg: ['linear-gradient(90deg,#ff3d00,#ffcc00)', '#ff6a00', '#2a0f08'] }),
  W({ name: 'Sturmküste', fx: 'rain', dark: true, color: '#4c6a85',
    ui: ['linear-gradient(180deg,rgba(28,42,62,.92),rgba(14,22,36,.94))', '#0e1624', '#7fd0ff', '#e3f2ff', '#9fb8d0', '#cfe9ff', '#ffffff', '#7fd0ff'],
    btn: ['linear-gradient(180deg,#2c3e57,#141f30)', '#bfe4ff'], prim: ['linear-gradient(180deg,#8fdcff,#3a9be0)', '#0a1524'],
    back: ['linear-gradient(160deg,#2c4a6e,#13233a)', '#7fd0ff', 'repeating-radial-gradient(circle at 50% 120%,transparent 0 8px,rgba(127,208,255,.25) 8px 10px)', '≋', '#cfe9ff'],
    tower: ['#141f30', '#2c3e57', '#0e1624', '#cfe9ff'], seg: ['linear-gradient(90deg,#7fd0ff,#ffffff)', '#7fd0ff', 'rgba(255,255,255,.12)'] }),
  W({ name: 'Arkane Nacht', fx: 'sparkle', dark: true, color: '#7b3fd1',
    ui: ['linear-gradient(180deg,rgba(40,20,80,.88),rgba(20,10,45,.92))', '#150a30', '#c9a457', '#f4e9c8', '#c9b6e8', '#f5d98a', '#fff3cf', '#ffcf5a'],
    btn: ['radial-gradient(circle at 50% 30%,#5a2fa0,#26104f)', '#f5d98a'], prim: ['linear-gradient(180deg,#ffd978,#e0a43a)', '#2a1250'],
    back: ['linear-gradient(160deg,#3a1f6e,#1b0d3a)', '#d4b26a', 'repeating-linear-gradient(45deg,#2d1760 0 5px,#3a1f7a 5px 10px)', '✦', '#f5d98a'],
    tower: ['#1a1330', '#2c2148', '#140f26', '#ffcf6b'], seg: ['linear-gradient(90deg,#ffcf5a,#ff9d3a)', '#ffb347', 'rgba(255,255,255,.13)'] }),
  W({ name: 'Nebelmoor', fx: 'wisps', dark: true, color: '#2dff7a',
    ui: ['linear-gradient(180deg,rgba(12,28,22,.92),rgba(5,12,9,.95))', '#050c09', '#4fcf8a', '#d8f5e4', '#8fbfa6', '#9dffc4', '#e8fff1', '#6dffa8'],
    btn: ['linear-gradient(180deg,#16302a,#08130f)', '#9dffc4'], prim: ['linear-gradient(180deg,#8dffbc,#2fbf6e)', '#04140c'],
    back: ['linear-gradient(160deg,#16302a,#050c09)', '#4fcf8a', 'radial-gradient(circle at 50% 50%,rgba(109,255,168,.18),transparent 60%)', 'ᛟ', '#9dffc4'],
    tower: ['#08130f', '#1c3029', '#050a08', '#6dffa8'], seg: ['linear-gradient(90deg,#2fbf6e,#c8ffd8)', '#6dffa8', 'rgba(255,255,255,.1)'] }),
  W({ name: 'Schattenthron', fx: 'void', dark: true, color: '#9b4dff',
    ui: ['linear-gradient(180deg,rgba(18,8,32,.92),rgba(4,1,8,.96))', '#040108', '#9b4dff', '#eadcff', '#a58cc9', '#d9b8ff', '#ffffff', '#7ff6ff'],
    btn: ['linear-gradient(180deg,#24113d,#0b0414)', '#d9b8ff'], prim: ['linear-gradient(180deg,#c08bff,#7a2fe0)', '#ffffff'],
    back: ['radial-gradient(circle at 50% 40%,#2a1250,#07020f 70%)', '#9b4dff', 'repeating-conic-gradient(from 0deg at 50% 50%,transparent 0 10deg,rgba(155,77,255,.18) 10deg 12deg)', '◉', '#7ff6ff'],
    tower: ['#07020f', '#24113d', '#030006', '#9b4dff'], seg: ['linear-gradient(90deg,#9b4dff,#7ff6ff)', '#9b4dff', 'rgba(255,255,255,.1)'] }),
];

// Start screen and all menus: always the look of the logo (dark, orange, purple), no matter which level is next.
export const HOME = W({ name: 'Start', fx: 'embers', dark: true, color: '#ff8a3d',
  ui: ['rgba(40,18,52,.82)', 'linear-gradient(180deg,rgba(48,21,60,.97),rgba(26,11,38,.98))', 'rgba(255,164,96,.34)', '#fbeadd', '#c9a9bd', '#ffc58a', '#fff3e6', '#ffa347'],
  btn: ['linear-gradient(180deg,rgba(94,46,104,.92),rgba(62,28,76,.94))', '#ffe3c8'], prim: ['linear-gradient(180deg,#ffbe5c,#f2702a)', '#33100c'],
  back: ['linear-gradient(160deg,#6a2a5c,#2a1036)', '#ffb36b', 'none', '✦', '#ffc58a'],
  tower: ['#1a0c22', '#3a1a40', '#120818', '#ffb347'], seg: ['linear-gradient(90deg,#ffbe5c,#f2702a)', '#ff8a3d', 'rgba(255,255,255,.13)'] });

export function applyWorld(i) {
  const w = i === 'home' ? HOME : WORLDS[i % WORLDS.length];
  const [panel, dlg, line, text, sub, title, num, accent] = w.ui;
  const v = {
    '--text': text, '--title': title, '--sub': sub, '--num': num, '--accent': accent,
    '--pbg': panel, '--dlg': w.dark ? dlg : `linear-gradient(180deg,${dlg},${dlg})`, '--pline': line,
    '--bbg': w.btn[0], '--btext': w.btn[1], '--prim': w.prim[0], '--primt': w.prim[1],
    '--backbase': w.back[0], '--backline': w.back[1], '--back': w.back[2], '--emblem': `'${w.back[3]}'`, '--emcol': w.back[4],
    '--tower': `linear-gradient(90deg,${w.tower[0]},${w.tower[1]} 50%,${w.tower[2]})`, '--window': w.tower[3],
    '--segon': w.seg[0], '--segglow': w.seg[1], '--segoff': w.seg[2],
    '--badge': accent, '--badget': w.dark ? '#120818' : '#ffffff',
    '--hint': w.dark ? '#ffe08a' : '#ff8a3d', '--hintglow': w.dark ? 'rgba(255,210,110,.85)' : 'rgba(255,138,61,.75)',
    '--shadow': w.dark ? 'rgba(0,0,0,.5)' : 'rgba(30,50,90,.22)',
  };
  const b = document.body;
  for (const k in v) b.style.setProperty(k, v[k]);
  b.classList.toggle('light', !w.dark);
  b.dataset.world = i === 'home' ? i : (i % 10) + 1;
  return w;
}
