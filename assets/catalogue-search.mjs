export function normalizedCatalogueText(text) {
  return String(text||'').normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('ko').replace(/\s+/g,' ').trim();
}

export function catalogueMatch(words,languages,query,language='') {
  const text=normalizedCatalogueText(words),compact=text.replace(/\s/g,'');
  const terms=normalizedCatalogueText(query).split(' ').filter(Boolean);
  // An edition and letter number must occur as a pair in the Ambrose aliases.
  // Otherwise the PL number and CSEL label of two different letters can match.
  if(text.includes('ambrosius mediolanensis')) {
    const citation=String(query).normalize('NFC').match(/(?:^|\s)(CSEL(?:\s*82\/1)?|PL(?:\s*16(?=\s+서신))?|Faller|Beyenka|베옌카|구판|마우리스트|미뉴판|팔러판)\s*(?:서신\s*)?(\d+)(?:번)?(?=\s|$)/iu);
    if(citation){
      const key=normalizedCatalogueText(citation[1]).replace(/\s/g,'');
      const number=citation[2];
      const pair=new RegExp(key+'(?:'+normalizedCatalogueText('서신')+')?'+number+'(?!\\d)','u');
      if(!pair.test(compact))return false;
    }
  }
  return terms.every(term=>text.includes(term)||compact.includes(term))
    && (!language || language==='mixed'&&languages.length>1 || languages.includes(language));
}
