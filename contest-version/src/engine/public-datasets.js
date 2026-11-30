export async function loadVenueAssetRegistry(url='/public/data/source/olympic_venue_assets.csv') {
  const response=await fetch(url);
  if(!response.ok) throw new Error(`공공데이터 CSV를 불러오지 못했습니다 (${response.status}).`);
  const bytes=await response.arrayBuffer();
  // The portal's original CSV is CP949 encoded; euc-kr also decodes its Korean labels.
  const text=new TextDecoder('euc-kr').decode(bytes).replace(/^\uFEFF/,'').trim();
  const lines=text.split(/\r?\n/).filter(Boolean);
  const headers=lines.shift()?.split(',').map(v=>v.trim())||[];
  const expected=['순번','구분','장소','확장자','파일명','홈페이지주소'];
  if(headers.length!==expected.length||expected.some((v,i)=>headers[i]!==v)) throw new Error('공공데이터 CSV 열 구조가 예상과 다릅니다.');
  const rows=lines.map(line=>{
    const cells=line.split(',');
    if(cells.length!==headers.length) return null;
    return Object.fromEntries(headers.map((key,i)=>[key,cells[i].trim()]));
  }).filter(Boolean);
  return rows;
}

export function getVenueAssets(rows, venue) {
  return rows.filter(row=>row['장소']===venue);
}
