import { loadPhotoClassifier, loadPhotoReferences } from '../data.js';
import { cultivarVerdict } from '../lib/photo-classifier.js';
import { describePhoto, PHOTO_FEATURES } from '../lib/photo-model.js';
import { photoResult, planVisit } from '../lib/visit.js';
import { getState, setState } from '../state.js';
import { h, pageHeader, colorChip, gardenText } from '../ui.js';
import { pickedVarieties } from './design.js';

export const title = '내가 고른 장미 찾아가기';

function photoCheck(picks, byId, section, experimental) {
  const content = h('div', {}, h('p', { role: 'status' }, '품종 목록을 불러오는 중이에요.'));
  section.append(h('h2', {}, '꽃 사진으로 품종 판별'),
    h('p', { class: 'muted small' },
      h('strong', {}, experimental ? '실험 분류기' : '기준 사진 비교'), ' · ',
      h('a', { href: experimental ? '#/visit' : '#/visit?model=linear' },
        experimental ? '기준 사진으로 비교' : '실험 분류기로 판별')),
    content);

  let request = 0;
  let previewUrl;
  let closed = false;
  const clearPhoto = () => {
    request += 1;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = undefined;
  };

  const loadCatalog = experimental ? loadPhotoClassifier : loadPhotoReferences;
  loadCatalog().then((catalog) => {
    if (closed) return;
    if (experimental && (catalog.schema !== 1
        || Object.entries(PHOTO_FEATURES).some(([key, value]) => catalog[key] !== value))) {
      throw new Error('사진 특징 추출 모델과 실험 분류기의 버전이 달라요.');
    }
    const references = experimental ? [] : catalog.filter(({ id }) => byId.has(id));
    const supportedIds = experimental ? catalog.labels : references.map(({ id }) => id);
    const supported = new Set(supportedIds.filter((id) => byId.has(id)));
    const selected = new Set(picks.map(({ id }) => id));
    const options = [...picks, ...[...supported].filter((id) => !selected.has(id)).map((id) => byId.get(id))];
    const controls = h('div');
    const select = h('select', { id: 'visit-target', onchange: showTarget },
      h('option', { value: '' }, '품종 선택'),
      options.map((v) => h('option', { value: v.id }, v.nameKo + (supported.has(v.id) ? '' : ' · 사진 판정 미지원'))));
    select.value = picks.find(({ id }) => supported.has(id))?.id ?? picks[0]?.id ?? '';

    function showTarget() {
      clearPhoto();
      const target = byId.get(select.value);
      if (!target) {
        controls.replaceChildren();
        return;
      }
      if (!supported.has(target.id)) {
        controls.replaceChildren(h('p', { role: 'status' }, '이 품종은 사진 판정을 지원하지 않아요. 비교할 다른 품종을 골라 주세요.'));
        return;
      }

      const status = h('p', { role: 'status', class: 'visit-result' });
      const preview = h('div', { class: 'visit-preview' });
      const choose = h('input', { id: 'visit-photo', type: 'file', accept: 'image/*', onchange: analyze });

      async function analyze(event) {
        const file = event.currentTarget.files[0];
        clearPhoto();
        const attempt = request;
        preview.replaceChildren();
        status.removeAttribute('data-outcome');
        status.textContent = '';
        if (!file) return;
        if ((file.type && !file.type.startsWith('image/')) || file.size > 15 * 1024 * 1024) {
          status.textContent = '15MB 이하의 꽃 사진을 골라 주세요.';
          return;
        }

        previewUrl = URL.createObjectURL(file);
        const image = h('img', { src: previewUrl, alt: '올린 꽃 사진' });
        status.textContent = '사진을 여는 중이에요.';
        try {
          await image.decode();
        } catch {
          if (request === attempt) status.textContent = '사진을 열 수 없어요. JPG 또는 PNG 사진을 골라 주세요.';
          return;
        }
        if (request !== attempt) return;
        preview.append(image);
        status.textContent = '사진을 분석하고 있어요.';
        try {
          const features = await describePhoto(file);
          if (request !== attempt) return;
          const verdict = experimental ? cultivarVerdict(target.id, features, catalog)
            : photoResult(target.id, features, references);
          status.dataset.outcome = verdict;
          status.textContent = verdict === 'match' ? '같은 품종' : '품종 불일치';
        } catch {
          if (request === attempt) {
            choose.value = '';
            status.textContent = '사진을 분석할 수 없어요. 인터넷 연결을 확인하고 다시 올려 주세요.';
          }
        }
      }

      controls.replaceChildren(
        h('label', { class: 'field' }, h('span', {}, '꽃 사진 업로드 (최대 15MB)'), choose),
        status,
        preview,
        h('p', { class: 'muted small' }, '꽃 한 송이가 가운데 오도록 찍어 주세요. 사진은 이 브라우저 안에서 처리해요.'));
    }

    content.replaceChildren(
      h('div', { class: 'select' }, h('label', { for: 'visit-target' }, '비교할 품종'), select),
      controls);
    showTarget();
  }).catch(() => {
    if (!closed) content.replaceChildren(h('p', { role: 'status' }, experimental
      ? '실험 분류기를 불러올 수 없어요. 기준 사진으로 비교하거나 새로고침해 주세요.'
      : '품종 목록을 불러올 수 없어요. 새로고침해 주세요.'));
  });

  return () => { closed = true; clearPhoto(); };
}

export function render(root, { data, params }) {
  const picks = pickedVarieties(data);
  const photoPanel = h('section', { class: 'panel visit-photo-panel' });
  root.append(pageHeader(title, '비교할 품종을 고르고 꽃 사진을 올려 보세요.'), photoPanel);
  const cleanup = photoCheck(picks, data.byId, photoPanel, params.get('model') === 'linear');

  if (!picks.length) {
    root.append(h('a', { class: 'btn btn-primary', href: '#/finder' }, '찾아갈 장미 고르기'));
    return cleanup;
  }

  const { stops, unlisted } = planVisit(picks);
  const visitList = h('section', { class: 'panel visit-route' },
    h('h2', {}, stops.length ? `방문할 화단 ${stops.length}곳` : '등록 화단 정보'),
    h('p', { class: 'muted small' },
      '공개 목록에서 등록 화단이 확인된 장미를 찾아볼 수 있는 최소 조합이에요. 지금 피어 있는 장미는 현장에서 확인해요.'),
    h('ul', { class: 'visit-stops' }, stops.map(({ code, god, varieties }) => h('li', {},
      h('a', { href: `#/finder?garden=${code}` }, `${god} 화단`),
      h('ul', { class: 'chips' }, varieties.map((v) => h('li', { class: 'chip' }, v.nameKo)))))),
    unlisted.length ? h('p', {}, `등록 화단을 확인할 수 없는 장미: ${unlisted.map((v) => v.nameKo).join(' · ')}`) : null);

  const observed = new Set(getState().observed ?? []);
  const foundByPhoto = new Set(getState().foundByPhoto ?? []);
  const progress = h('p', { role: 'status', class: 'visit-progress' });
  const updateProgress = () => {
    const done = picks.filter((v) => observed.has(v.id) || foundByPhoto.has(v.id)).length;
    progress.textContent = done === picks.length ? `고른 장미 ${done}종을 모두 찾았어요!` : `${picks.length}종 중 ${done}종 찾음`;
  };
  updateProgress();

  const checklist = h('section', { class: 'panel' },
    h('h2', {}, '현장 관찰 기록'),
    progress,
    h('ul', { class: 'slots' }, picks.map((v) => {
      const photoRecord = h('span', { class: 'visit-photo-record small', hidden: !foundByPhoto.has(v.id) },
        '사진으로 찾음 ',
        h('button', { type: 'button', class: 'visit-undo', 'aria-label': `${v.nameKo} 사진 판정 취소`,
          onclick: () => {
            foundByPhoto.delete(v.id);
            setState({ foundByPhoto: [...foundByPhoto] }, { silent: true });
            photoRecord.hidden = true;
            updateProgress();
          } }, '취소'));
      return h('li', { class: 'slot visit-check' },
        h('div', { class: 'slot-body' },
          h('b', {}, v.nameKo),
          h('div', { class: 'chips' }, colorChip(v.colorGroup)),
          v.gardens.length ? h('p', { class: 'muted small' }, gardenText(v)) : null,
          photoRecord),
        h('label', { class: 'visit-confirm' },
          h('input', {
            type: 'checkbox', checked: observed.has(v.id), 'aria-label': `${v.nameKo} 표찰 확인`,
            onchange: (event) => {
              if (event.currentTarget.checked) observed.add(v.id);
              else observed.delete(v.id);
              setState({ observed: [...observed] }, { silent: true });
              updateProgress();
            },
          }), '표찰 확인'));
    })));

  root.append(
    h('details', { class: 'visit-field' }, h('summary', {}, '방문할 화단과 현장 기록'), visitList, checklist),
    h('a', { class: 'btn', href: '#/design' }, '내 화단으로 돌아가기'));
  return cleanup;
}
