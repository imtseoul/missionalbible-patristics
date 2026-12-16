export function normalizedCatalogueText(text) {
  return String(text||'').normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('ko').replace(/\s+/g,' ').trim();
}

export function catalogueMatch(words,languages,query,language='') {
  const text=normalizedCatalogueText(words),compact=text.replace(/\s/g,'');
  const terms=normalizedCatalogueText(query).split(' ').filter(Boolean);
  // Preserve the collection and its number as one citation, including letters
  // signed by a council rather than by Ambrose alone.
  const citation=String(query).normalize('NFC').match(/(?:^|\s)(CSEL(?:\s*82\/[123])?(?:\s*(?:별집|아퀼레이아|Aquileia|extra(?:\s*collectionem)?))?|PL(?:\s*16(?=\s+서신))?|Faller|Beyenka|베옌카|구판|마우리스트|미뉴판|팔러판|별집|아퀼레이아\s*(?:문서|서신))\s*(?:서신\s*)?(\d+a?)(?:번)?(?=\s|$)/iu);
  if(citation){
    const key=normalizedCatalogueText(citation[1]).replace(/\s/g,'');
    const pair=new RegExp(key+'(?:'+normalizedCatalogueText('서신')+')?'+citation[2].toLowerCase()+'(?![0-9a])','u');
    if(!pair.test(compact))return false;
  }
  return terms.every(term=>text.includes(term)||compact.includes(term))
    && (!language || language==='mixed'&&languages.length>1 || languages.includes(language));
}
