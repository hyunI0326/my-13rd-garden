import { loadPhotoReferences } from '../data.js';
import { describePhoto } from '../lib/photo-model.js';
import { photoResult, planVisit } from '../lib/visit.js';
import { getState, setState } from '../state.js';
import { h, pageHeader, colorChip, gardenText } from '../ui.js';
import { pickedVarieties } from './design.js';

export const title = '내가 고른 장미 찾아가기';

function referencePicture(sample, name) {
  return h('figure', { class: 'visit-picture' },
    h('img', {
      src: sample.image, alt: `${name} 기준 사진`, loading: 'lazy',
      referrerpolicy: 'no-referrer', onerror: (event) => event.currentTarget.remove(),
    }),
    h('figcaption', { class: 'small' },
      h('a', { href: sample.source, target: '_blank', rel: 'noopener' }, `${name} 기준 사진`),
      ` · ${sample.artist} · ${sample.license}`));
}

function photoMission(picks, byId, section, onFound) {
  const content = h('div', {}, h('p', { role: 'status' }, '기준 사진 목록을 불러오는 중이에요.'));
  section.append(h('h2', {}, '사진으로 찾았는지 판정하기'), content);

  let closed = false;
  let request = 0;
  let previewUrl;
  const clearPreview = () => {
    request += 1;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = undefined;
  };

  loadPhotoReferences().then((catalog) => {
    if (closed) return;
    const references = catalog.filter(({ id }) => byId.has(id));
    const supported = new Map(references.map((entry) => [entry.id, entry]));
    const controls = h('div');
    const select = h('select', { id: 'visit-target', onchange: () => showTarget() },
      picks.map((v) => h('option', { value: v.id }, v.nameKo + (supported.has(v.id) ? ' · 사진 판정 가능' : ''))));
    select.value = picks.find((v) => supported.has(v.id))?.id ?? picks[0].id;

    function showTarget() {
      clearPreview();
      const target = byId.get(select.value);
      const reference = supported.get(target.id);
      const supportedNames = references.map(({ id }) => byId.get(id).nameKo).join(' · ');
      if (!reference) {
        controls.replaceChildren(
          h('p', { role: 'status' }, '이 품종의 기준 사진을 준비 중이에요. 현장 표찰로 확인해 주세요.'),
          h('p', { class: 'muted small' }, `사진 판정 가능 품종: ${supportedNames}`));
        return;
      }
      const status = h('div', { role: 'status', class: 'visit-result' });
      const preview = h('div', { class: 'visit-photos' });
      const resultPicture = h('div');
      const choose = h('input', { id: 'visit-photo', type: 'file', accept: 'image/*', onchange: compare });

      async function compare(event) {
        const file = event.currentTarget.files[0];
        clearPreview();
        const attempt = request;
        preview.replaceChildren(referencePicture(reference.samples[0], target.nameKo));
        resultPicture.replaceChildren();
        status.removeAttribute('data-outcome');
        status.textContent = '';
        if (!file) return;
        if ((file.type && !file.type.startsWith('image/')) || file.size > 15 * 1024 * 1024) {
          status.textContent = '15MB 이하의 사진을 골라 주세요.';
          return;
        }

        previewUrl = URL.createObjectURL(file);
        const userPhoto = h('img', { src: previewUrl, alt: '내가 올린 장미 사진' });
        status.textContent = '사진을 확인하는 중이에요.';
        try {
          await userPhoto.decode();
        } catch {
          if (request === attempt) status.textContent = '사진을 열 수 없어요. JPG 또는 PNG 사진을 골라 주세요.';
          return;
        }
        if (request !== attempt) return;
        preview.prepend(h('figure', { class: 'visit-picture' }, userPhoto, h('figcaption', { class: 'small' }, '내 사진')));
        status.textContent = `사진 속 장미가 ${target.nameKo}인지 판정하는 중이에요. 처음에는 모델을 내려받아요.`;
        try {
          const features = await describePhoto(file);
          if (request !== attempt) return;
          const result = photoResult(target.id, features, references);
          status.dataset.outcome = result.status;
          if (result.status === 'found') {
            onFound(target.id);
            status.replaceChildren(
              h('strong', {}, '찾았어요!'),
              h('p', {}, `관찰 기록에 ${target.nameKo} 사진 판정을 저장했어요.`));
            preview.lastElementChild.replaceWith(referencePicture(result.match.sample, target.nameKo));
          } else {
            const alternative = result.match && byId.get(result.match.id).nameKo;
            status.replaceChildren(
              h('strong', {}, '아직 찾지 못했어요'),
              h('p', {}, alternative
                ? `올린 사진은 ${alternative}에 더 가까워요. ${target.nameKo} 표찰을 살펴보고 다시 찍어 보세요.`
                : `올린 사진에서 ${target.nameKo} 품종을 확인하기 어려워요. 꽃을 가까이 찍어 다시 올려 주세요.`));
            if (alternative) resultPicture.replaceChildren(referencePicture(result.match.sample, alternative));
          }
        } catch {
          if (request === attempt) {
            choose.value = '';
            status.textContent = '사진을 판정하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.';
          }
        }
      }

      preview.append(referencePicture(reference.samples[0], target.nameKo));
      controls.replaceChildren(
        h('p', { class: 'muted small' }, '꽃 한 송이가 가운데 오도록 찍어 주세요. 사진은 이 브라우저 안에서만 처리해요.'),
        h('label', { class: 'field' }, h('span', {}, '장미 사진 선택 (최대 15MB)'), choose),
        status, preview, resultPicture);
    }

    content.replaceChildren(
      h('div', { class: 'select' }, h('label', { for: 'visit-target' }, '찾을 장미'), select),
      controls);
    showTarget();
  }).catch(() => {
    if (!closed) content.replaceChildren(h('p', { role: 'status' }, '기준 사진을 불러오지 못했어요. 현장 표찰로 확인해 주세요.'));
  });

  return () => { closed = true; clearPreview(); };
}

export function render(root, { data }) {
  const picks = pickedVarieties(data);
  root.append(pageHeader(title, '등록 화단에 들러 사진을 올리면 고른 장미를 찾았는지 판정해요.'));

  if (!picks.length) {
    root.append(h('a', { class: 'btn btn-primary', href: '#/finder' }, '찾아갈 장미 고르기'));
    return;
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
  const photoRecords = new Map();
  const progress = h('p', { role: 'status', class: 'visit-progress' });
  const updateProgress = () => {
    const done = picks.filter((v) => observed.has(v.id) || foundByPhoto.has(v.id)).length;
    progress.textContent = done === picks.length ? `고른 장미 ${done}종을 모두 찾았어요!` : `${picks.length}종 중 ${done}종 찾음`;
  };
  const recordPhoto = (id, found) => {
    if (found) foundByPhoto.add(id);
    else foundByPhoto.delete(id);
    setState({ foundByPhoto: [...foundByPhoto] }, { silent: true });
    photoRecords.get(id).hidden = !found;
    updateProgress();
  };
  updateProgress();

  const checklist = h('section', { class: 'panel' },
    h('h2', {}, '현장 관찰 기록'),
    progress,
    h('ul', { class: 'slots' }, picks.map((v) => {
      const photoRecord = h('span', { class: 'visit-photo-record small', hidden: !foundByPhoto.has(v.id) },
        '사진으로 찾음 ',
        h('button', { type: 'button', class: 'visit-undo', 'aria-label': `${v.nameKo} 사진 판정 취소`,
          onclick: () => recordPhoto(v.id, false) }, '취소'));
      photoRecords.set(v.id, photoRecord);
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

  const compare = h('section', { class: 'panel' });
  root.append(visitList, compare, checklist,
    h('a', { class: 'btn', href: '#/design' }, '내 화단으로 돌아가기'));
  return photoMission(picks, data.byId, compare, (id) => recordPhoto(id, true));
}
