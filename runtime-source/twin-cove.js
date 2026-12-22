// Registration points in the approved Twin Inlets painting (420 by 532 world units).
// Only the lower-cove map uses this layout ID; it is separate from score edition.
export const twinId=3,twinCove="twin-cove-v2";
const A=[0,48,114,51,136,67,148,88,147,128,158,143,182,149,210,152];
const B=[420,48,306,51,283,65,275,86,274,128,262,143,238,148,210,152];
const shared=[211,193,211,231,199,250,179,256,152,258,136,267,125,283,123,310,118,334,
 107,354,87,374,78,391,87,412,106,430,154,452,221,463,274,468,313,464];
export const coveHeight=532,covePainting='assets/boards/twin-inlets-cove.webp';
export const covePads=[90,104,209,77,326,105,142,209,275,210,73,319,185,317,231,405];
export const coveRoutes=[[...A,...shared],[...B,...shared]];
// The Sea Chart can disambiguate when both courses still have saves.
export const courseNameFor=layout=>layout===twinCove?'Extended cove':'Original route';
export const courseButton=layout=>'data-course="'+(layout===twinCove?'cove':'original')+'"';
export const courseFromButton=value=>value==='cove'?twinCove:value==='original'?null:undefined;
