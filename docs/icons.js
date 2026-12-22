const glyphs={
 play:'<path fill="currentColor" d="M6 3L21 12 6 21Z"/>',
 pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
 next:'<path d="M4 12h15M13 5l7 7-7 7"/>',
 left:'<path d="M20 12H5m6-7-7 7 7 7"/>',
 chevron:'<path d="M9 5l7 7-7 7"/>',
 close:'<path d="M5 5l14 14M19 5L5 19"/>',
 restart:'<path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/>',
 menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 home:'<path d="M2 11l10-8 10 8M5 9v12h5v-7h4v7h5V9"/>',
 chart:'<path d="M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15m6-12v15"/>',
 book:'<path d="M2 5q6-3 10 1 4-4 10-1v15q-5-3-10-1-5-2-10 1ZM12 6v13"/>',
 audio:'<path fill="currentColor" d="M2 9h4l5-5v16l-5-5H2Z"/><path d="M15 8q4 4 0 8M18 4q8 8 0 16"/>',
 mute:'<path fill="currentColor" d="M2 9h4l5-5v16l-5-5H2Z"/><path d="M15 9l6 6m0-6-6 6"/>',
 options:'<path d="M3 6h4m5 0h9M3 12h10m5 0h3M3 18h3m5 0h10"/><g fill="currentColor"><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/></g>',
 bell:'<path d="M10 4a2 2 0 0 1 4 0M3 18c5-3 0-14 9-14s4 11 9 14H3ZM10 21q2 2 4 0M2 6l2-2m16 0 2 2"/>',
 star:'<path d="M12 1l3.1 7 7.6 1-5.6 5.2 1.4 7.6-6.5-3.9-6.5 3.9 1.4-7.6L1.3 9l7.6-1Z" fill="currentColor" stroke-width="1"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
 heart:'<path d="M12 21C9 19 1 13 1 8s6-8 11-3c5-5 11-2 11 3s-8 11-11 13Z" fill="#ff765e" stroke="#fb9172" stroke-width="1.4"/><path d="M5 9q0-3 3-3" stroke="#ffe2b3" stroke-width="2.5"/>',
 shell:'<path d="M8 20C6 18 1 15 1 11Q0 8 3 7Q3 4 7 4Q8 2 12 2Q16 2 17 4Q21 4 21 7Q24 8 23 11C23 15 18 18 16 20L17 22H7Z" fill="#ffcd56" stroke="#f1a638" stroke-width="1.25"/><path d="M5 9l5 8M9 6l2 10M15 6l-2 10M19 9l-5 8M9 20h6" stroke="#b86525" stroke-width="1.45"/>',
 wave:'<path d="M2 8q3 3 6 0t6 0 8 0M2 14q3 3 6 0t6 0 8 0M2 20q3 3 6 0t6 0 8 0"/>',
 check:'<path d="M3 12l6 6L21 5" stroke-width="3"/>',
 wifi:'<path d="M3 12q2 1 3 3l5-6m4-1 4-4m-2 10a5 5 0 0 1 0 6H8"/>',
 install:'<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M12 6v8m-3-3 3 3 3-3M11 19h2"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M11 11h1v6m-2 0h4M12 7v.2"/>',
 arrow:'<path d="M12 20V4m-7 7 7-7 7 7M5 17v3m14-3v3"/>',
 sell:'<path d="M4 8h16v11H4zM2 5h20v3H2zm7 7h6"/>',
 aim:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>',
 fast:'<path d="M3 5l8 7-8 7Zm10 0 8 7-8 7Z" fill="currentColor" stroke-width="1.5"/>',
 add:'<path d="M4 12h16M12 4v16" stroke-width="3"/>',
 flag:'<path d="M5 21V4q3-3 7 0t8 0v10q-4 3-8 0t-7 0"/>'
};
export const icon=(name,cls='')=>`<svg aria-hidden="true" focusable="false" class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]||''}</svg>`;
export const number=n=>String(n).padStart(2,'0');
export const ratingStars=n=>`<span class="stars" role="img" aria-label="${n} of 3 stars">${[0,1,2].map(i=>icon('star',i<n?'lit':'')).join('')}</span>`;
export const coin=n=>`<span class="coins">${icon('shell')}${n}</span>`;
export const statusAmount=(glyph,value,unit)=>`<span role="img" aria-label="${value} ${unit}">${icon(glyph)}${value}</span>`;
export const sprite=(key,grade=0)=>`<canvas class="sprite" width="160" height="160" data-sprite="${key}" data-grade="${grade}" aria-hidden="true"></canvas>`;
export const emblem=()=>`<div class="emblem" aria-hidden="true"><i></i>${icon('bell')}<i></i></div>`;
