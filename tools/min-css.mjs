// Whitespace-only CSS minification. Do not shorten selectors, declarations,
// calc separators, quoted text, numeric spellings, custom-property values,
// escape sequences, or arbitrary in-line CSS comments.
export function compactCss(source) {
 const out = [];
 let quote='', space=false, previous='', pg=0, br=0;
 const special = c => c==='{'||c==='}'||c===';'||c===',';
 for (let i=0;i<source.length;i++) {
  const c=source[i];
  if (quote) {
   out.push(c);
   if (c==='\\') out.push(source[++i]);
   else if(c===quote) quote='';
   continue;
  }
  if (c==='/'&&source[i+1]==='*') {
   const stop=source.indexOf('*/',i+2);
   if(stop<0)throw Error('Unterminated CSS comment');
   const note=source.slice(i,stop+2),line=source.slice(source.lastIndexOf('\n',i)+1,i);
   if(!line.trim()&&/^[ \t]*(?:\r?\n|$)/.test(source.slice(stop+2))&&
      !/^\/\*!|@license|@preserve|copyright/i.test(note)) {i=stop+1;continue}
   if(space)out.push(' ');
   out.push(note);
   i=stop+1;previous='*';space=false;continue;
  }
  if (/[\t\r\n\f ]/.test(c)) {space=true;continue}
  if (space&&previous&&!(pg===0&&br===0&&(special(previous)||special(c)))) out.push(' ');
  space=false;
  out.push(c);
  if(c==='\\') {out.push(source[++i]); previous=source[i];continue}
  if(c==='"'||c==="'")quote=c;
  else if(c==='(')pg++;
  else if(c===')')pg--;
  else if(c==='[')br++;
  else if(c===']')br--;
  previous=c;
 }
 if (quote||pg||br)throw Error('Unbalanced CSS tokens');
 return out.join('')+'\n';
}
