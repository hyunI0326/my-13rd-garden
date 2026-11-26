let runtime;

export const PHOTO_FEATURES = Object.freeze({
  model: 'onnx-community/dinov2-small',
  revision: '8b1f705a3a7f6f062f6bdd21986c1583d3ef105d',
  dtype: 'q8',
  crop: .75,
  dimension: 384,
});

async function loadModel() {
  const { env, pipeline, RawImage } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1');
  env.allowLocalModels = false;
  env.backends.onnx.wasm.numThreads = 1;
  const extract = await pipeline('image-feature-extraction', PHOTO_FEATURES.model, {
    revision: PHOTO_FEATURES.revision,
    dtype: PHOTO_FEATURES.dtype,
    device: 'wasm',
  });
  return { extract, RawImage };
}

export async function describePhoto(file) {
  // 재시도할 때에는 실패한 다운로드를 다시 열도록 한다.
  runtime ??= loadModel().catch((error) => { runtime = null; throw error; });
  const { extract, RawImage } = await runtime;
  const image = await RawImage.read(file);
  const { crop } = PHOTO_FEATURES;
  const center = await image.center_crop(Math.round(image.width * crop), Math.round(image.height * crop));
  const features = await extract(center);
  // 첫 토큰(CLS)이 사진 전체의 특징을 나타낸다. 기준 사진도 같은 방식으로 만들었다.
  return features.data.subarray(0, features.dims.at(-1));
}
