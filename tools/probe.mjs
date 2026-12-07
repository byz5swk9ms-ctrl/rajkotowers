import { solve, easiness } from '../js/engine.js';
let t=Date.now(), s=0, n=0;
for (let seed=1; seed<=60; seed++){ const r=solve(seed); n++; if(r.solvable) s++; if(seed<=12) console.log(seed, r, r.solvable?easiness(seed,200):'-'); }
console.log('solvable', s, '/', n, 'ms', Date.now()-t);
