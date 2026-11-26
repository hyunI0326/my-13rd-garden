// data/*.json을 한 번만 불러와 색인을 붙여 둔다.
let cache = null;

// 파일 하나로 묶은 버전(dist/*.html)은 데이터를 페이지 안에 넣어 두므로 fetch 없이 읽는다.
const EMBEDDED = globalThis.__OLPARK_FILES__ || null;

/** 내려받기 링크 주소. 묶음 버전에서는 페이지 안의 데이터로 blob 주소를 만든다. */
const blobUrls = {};
export function dataHref(file) {
  if (!EMBEDDED || !(file in EMBEDDED)) return `data/${file}`;
  if (!blobUrls[file]) {
    const type = file.endsWith('.csv') ? 'text/csv;charset=utf-8' : 'application/json';
    blobUrls[file] = URL.createObjectURL(new Blob([EMBEDDED[file]], { type }));
  }
  return blobUrls[file];
}

async function getJson(name) {
  if (EMBEDDED?.[`${name}.json`]) return JSON.parse(EMBEDDED[`${name}.json`]);
  const res = await fetch(`data/${name}.json`);
  if (!res.ok) throw new Error(`data/${name}.json을 불러오지 못했어요 (${res.status})`);
  return res.json();
}

export const loadPhotoReferences = () => getJson('photo-references');
export const loadPhotoClassifier = () => getJson('photo-classifier');

export async function loadData() {
  if (cache) return cache;
  const [varieties, gardens, quality] = await Promise.all(
    ['varieties', 'gardens', 'quality'].map(getJson),
  );
  cache = {
    varieties,
    gardens,
    quality,
    byId: new Map(varieties.map((v) => [v.id, v])),
    gardenByCode: new Map(gardens.map((g) => [g.code, g])),
    countries: Object.keys(quality.countryDist),
  };
  return cache;
}
