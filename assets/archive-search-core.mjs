export const PAGE_SIZE=25;
export const useLabels={quotation:'직접 인용',paraphrase:'의역',exposition:'해설',possible_allusion:'가능한 암시',reference:'참조'};
export const originLabels={body_reference:'본문 근거',editorial_reference:'편집자 참조',translation_note_reference:'번역 주석 참조'};
export const speakerLabels={author:'저자의 논의',reported_view:'보고된 상대 견해',quoted_witness:'인용된 증언'};
export const compositionLabels={adapted:'표현 조정',composite:'복합 인용',interrupted:'인용 사이에 해설'};
const modes=['ko','grc','lat','notes','scripture'];
const uses=Object.keys(useLabels);
const cut=value=>Array.from(String(value||'')).slice(0,200).join('');

export function searchState(value) {
  const url=new URL(value);const params=url.searchParams;
  const page=Number(params.get('page'));
  return {query:cut(params.get('text')),work:params.get('work')||'',mode:modes.includes(params.get('mode'))?params.get('mode'):'ko',
    exact:params.get('exact')==='1',page:Number.isSafeInteger(page)&&page>0&&page<100000?page:1,
    relation:uses.includes(params.get('relation'))?params.get('relation'):'',numbering:params.get('numbering')==='conventional'?'conventional':'edition',
    match:params.get('match')==='any'?'any':'all',exclude:cut(params.get('exclude'))};
}

export const SEARCH_PARAMS=['text','work','mode','exact','page','relation','numbering','match','exclude'];

export function searchURL(base,state) {
  const url=new URL('/search.html',new URL(base));
  const values={text:cut(state.query).trim(),work:state.work||'',mode:state.mode!=='ko'?state.mode:'',exact:state.exact?'1':'',
    page:state.page>1?String(state.page):'',relation:state.relation||'',numbering:state.numbering==='conventional'?'conventional':'',
    match:state.match==='any'?'any':'',exclude:cut(state.exclude).trim()};
  for(const [key,value] of Object.entries(values))if(value)url.searchParams.set(key,value);
  return url;
}

// Earlier search addresses lived on the library page as /index.html?text=...#body-search.
export function legacySearchURL(current) {
  const url=new URL(current);
  if(!['/','/index.html'].includes(url.pathname))return null;
  if(url.hash!=='#body-search'&&!SEARCH_PARAMS.some(key=>url.searchParams.has(key)))return null;
  return searchURL(url.href,searchState(url.href));
}

// The clicked result travels with the return address, so the page number and the result anchor stay together.
export function searchReaderURL(path,base,state,result='') {
  const reader=new URL(path,base),back=searchURL(base,state);
  if(reader.origin!==back.origin||!/^\/works\/[a-z0-9-]+\/(?:(?:index|book-\d+)\.html)?$/.test(reader.pathname))throw new Error('본문 주소를 확인해 주세요.');
  reader.pathname=reader.pathname.replace(/\/index\.html$/, '/');
  if(result)back.hash='result-'+result;
  reader.searchParams.set('search',back.pathname+back.search+back.hash);return reader;
}

export function searchReturnURL(current) {
  const url=new URL(current);const value=url.searchParams.get('search');if(!value)return null;
  let back;try{back=new URL(value,url);}catch{return null;}
  if(back.origin!==url.origin||back.username||back.password||!['/index.html','/search.html'].includes(back.pathname))return null;
  const restored=searchURL(back.href,searchState(back.href));
  if(back.pathname==='/search.html'&&/^#result-[^#\s]+$/.test(back.hash))restored.hash=back.hash;
  return restored;
}

export function foldSearch(text) {
  return String(text).normalize('NFKD').replace(/\p{M}/gu,'').normalize('NFC').toLocaleLowerCase('ko').replace(/ς/g,'σ').replace(/\s+/g,' ').trim();
}

export function passageSearchText(row,mode) {
  if(mode==='ko')return row.ko;
  if(mode==='notes')return row.notes.join('\n');
  if(!row.languages.includes(mode))return '';
  if(!row.language_ranges)return row.original;
  return row.language_ranges.filter(range=>range[0]===mode).map(range=>row.original.slice(range[1],range[2])).join(' … ');
}

export function textMatches(text,query,exact=false,match='all',exclude='') {
  const value=foldSearch(text),needle=foldSearch(query);if(!needle)return false;
  const omitted=foldSearch(exclude).split(' ').filter(Boolean);
  if(omitted.some(term=>value.includes(term)))return false;
  return exact?value.includes(needle):match==='any'?needle.split(' ').some(term=>value.includes(term)):needle.split(' ').every(term=>value.includes(term));
}

export function resultCitation(item) {
  if(typeof item.row.citation!=='string'||!item.row.citation.trim())throw new Error('이 대목의 인용 정보를 불러오지 못했습니다.');
  return item.row.citation;
}

export function resultCSV(found,state,base) {
  const fields=['work_id','author','title','location','search_target','query','match','exclude','reference_type','korean','original','matching_notes','citation','fixed_url','search_url'];
  const cell=value=>{let text=String(value??'');if(/^[\s]*[=+@-]/u.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';};
  const rows=found.rows.map(item=>[item.work.id,item.work.author,item.work.title,item.row.label,state.mode,state.query,found.kind==='text'?(state.exact?'phrase':state.match||'all'):'',found.kind==='text'?state.exclude||'':'',
    (item.references||[]).map(row=>useLabels[row.use]).filter((value,index,array)=>array.indexOf(value)===index).join('; '),item.row.ko,item.row.original,
    (item.noteMatches||[]).map(row=>(row.index+1)+'. '+row.text).join('\n'),resultCitation(item),item.row.fixed_url,searchURL(base,{...state,page:1}).href]);
  return [fields,...rows].map(row=>row.map(cell).join(',')).join('\n')+'\n';
}

// An abbreviation can lose its period, but PL 3.1 must never become PL 31.
const identity=text=>foldSearch(text).replace(/\s/g,'').replace(/(?<!\d)\.|\.(?!\d)/g,'');
export function workReference(works,query,selected='',numbering='edition') {
  const folded=foldSearch(query);
  const scheme=folded.includes('harvey')?'edition':/통상|\banf\b/.test(folded)?'conventional':numbering;
  const input=folded.replace(/통상|harvey|\banf\b/g,'').replace(/제\s*(\d+)\s*권/g,'$1권').trim();
  if(!/\d/.test(input))return null;
  const titles=work=>[work.title,...(work.aliases||[])].filter(Boolean);
  const named=(work,stem,names)=>names.some(name=>{
    const key=identity(name);
    return stem===key||(work.authors||[]).some(author=>stem===identity(author)+key);
  });
  // A number can belong to a title (a volume, oration or year), not to the citation.
  const whole=identity(input);
  if(works.some(w=>named(w,whole,[...titles(w),w.title.replace(/\((\d+)년\)$/,'$1')])))return null;
  const candidates=works.filter(w=>!selected||w.id===selected);
  const suffix=/^(?:§\s*)?\d+(?:\s*(?:[.:]|권|장|절)\s*\d+)*(?:\*\s*절?|\s*절\*|\s*(?:권|장|절)?(?:\s*서두)?)$/;
  // Try the longest registered title first. Never split a multi-digit number.
  for(const {index} of [...input.matchAll(/§|(?<![\d§])\d+/g)].reverse()) {
    const tail=input.slice(index);
    const range=/^(?:§\s*)?(\d+)\s*-\s*(\d+)\s*절?$/.exec(tail);
    if(!range&&!suffix.test(tail))continue;
    const stem=identity(input.slice(0,index));
    const parts=tail.match(/\d+/g).map(Number);
    let matches=candidates.filter(w=>(selected&&!stem)||named(w,stem,[...titles(w),...(w.authors||[])]));
    // Some series have a separate catalogue record for each volume, unlike 교회사.
    if(stem&&/^\d+\s*[.:권]/.test(tail)) {
      const series=works.filter(w=>/\d+권$/.test(w.title)&&named(w,stem,
        titles(w).filter(n=>/\d+권$/.test(n)).map(n=>n.replace(/\d+권$/,''))));
      if(series.length) {
        const volume=parts.shift();
        matches=series.filter(w=>(!selected||w.id===selected)&&Number(w.title.match(/(\d+)권$/)[1])===volume);
        if(!matches.length||!parts.length)return {invalid:true,scheme,works:[],parts};
      }
    }
    if(!matches.length)continue;
    const ids=matches.map(w=>w.id);
    if(parts.some(n=>n<1)||parts.length>3)return {invalid:true,scheme,works:ids,parts};
    if(range){
      if(parts[0]>parts[1]||scheme!=='edition'&&matches.some(w=>w.has_conventional))return {invalid:true,scheme,works:ids,parts};
      return {works:ids,parts:[parts[0]],end:parts[1],preface:false,scheme:'edition'};
    }
    // PL 16 prints a separate 101* after 101 in De officiis III.17.
    if(tail.includes('*'))parts[parts.length-1]+='*';
    const hasAlternative=matches.some(work=>work.has_conventional);
    return {works:ids,parts,preface:tail.includes('서두'),scheme:hasAlternative?scheme:'edition'};
  }
  return null;
}

export function conventionalLabel(reference,query) {
  if(reference.scheme==='ANF_chapter_order')return '통상 '+reference.chapter+'장 (ANF)';
  const numbers=[reference.book,reference.chapter,query.parts[2]].filter(value=>value!==undefined);
  let qualifier='대응 대목';
  if(reference.mapping_status==='beginning_of_conventional_section_only')qualifier='앞부분';
  else if(reference.mapping_status==='ending_of_conventional_section_only')qualifier='뒷부분';
  else if(reference.mapping_status==='edition_section_includes_partial_conventional_section'&&(!query.parts[2]||reference.partial_section===query.parts[2]))qualifier='일부 포함';
  return '통상 '+numbers.join('.')+(query.preface?' 서두':'')+' · '+qualifier;
}

export function referenceMatches(row,query) {
  if(query.invalid)return [];
  if(query.scheme==='edition') {
    if(query.preface)return row.location.startsWith(query.parts[0]+'.praef')||row.id==='athanasius-incarnation:10.0'&&query.parts[0]===10?[{label:row.label}]:[];
    // A printed paragraph can carry two section numbers, as in PL 22.19-20.
    if(query.end!==undefined||row.location?.includes('-')){
      const span=/^(\d+)(?:-(\d+))?$/.exec(row.location);
      const [start]=query.parts;
      if(!span||query.parts.length!==1||!Number.isInteger(start))return [];
      return Number(span[1])<=(query.end??start)&&Number(span[2]??span[1])>=start?[{label:row.label}]:[];
    }
    const parts=row.location?.endsWith('*')?row.location.split('.').map(n=>n.endsWith('*')?n:Number(n)):row.numbers;
    return query.parts.every((number,index)=>parts[index]===number)?[{label:row.label}]:[];
  }
  return (row.conventional||[]).filter(ref=>{
    if(ref.scheme==='ANF_chapter_order')return !query.preface&&query.parts.length===1&&Number(ref.chapter)===query.parts[0];
    if(Number(ref.book)!==query.parts[0])return false;
    if(query.preface)return ref.division==='preface';
    if(query.parts[1]!==undefined&&Number(ref.chapter)!==query.parts[1])return false;
    return query.parts[2]===undefined||(ref.sections||[ref.section]).map(Number).includes(query.parts[2]);
  }).map(reference=>({label:conventionalLabel(reference,query),reference}));
}

export function pageSlice(rows,page,size=PAGE_SIZE) {
  const pages=Math.max(1,Math.ceil(rows.length/size));page=Math.min(pages,Math.max(1,page));
  return {page,pages,total:rows.length,start:(page-1)*size,end:Math.min(rows.length,page*size),rows:rows.slice((page-1)*size,page*size)};
}

export function plainExcerpt(text,preferred='') {
  if(preferred&&text.includes(preferred))return (text.indexOf(preferred)>0?'… ':'')+preferred+(text.indexOf(preferred)+preferred.length<text.length?' …':'');
  const letters=Array.from(text);return letters.length>280?letters.slice(0,280).join('')+'…':text;
}
