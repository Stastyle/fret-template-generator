import { createController, type ViewState } from './controller';
import { buildTemplate } from './geometry/template';
import { meshToBinaryStl } from './geometry/stl';
import { convertScaleText, type Unit } from './inputs';
import { loadKernel } from './kernel';
import { createPreview, type Preview } from './preview';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const scaleInput = $<HTMLInputElement>('scale');
const fretsInput = $<HTMLInputElement>('frets');
const unitInputs = [...document.querySelectorAll<HTMLInputElement>('input[name="unit"]')];
const picks = $<HTMLDivElement>('picks');
const lengthLine = $<HTMLParagraphElement>('length');
const message = $<HTMLParagraphElement>('message');
const downloadButton = $<HTMLButtonElement>('download');
const previewBox = $<HTMLDivElement>('preview');

let unit: Unit = 'in';
let controller: ReturnType<typeof createController> | undefined;
let preview: Preview | null = null;
let state: ViewState | undefined;

function showPlaceholder(text: string) {
  const p = document.createElement('p');
  p.className = 'placeholder';
  p.textContent = text;
  previewBox.replaceChildren(p);
}

function refresh() {
  if (!controller) return;
  state = controller.update(scaleInput.value, unit, fretsInput.value);

  if (state.status === 'ready') {
    preview?.show(state.result.mesh, state.result.lengthMm);
    lengthLine.textContent = `Length: ${state.result.lengthMm.toFixed(1)} mm`;
    message.hidden = true;
    message.textContent = '';
    downloadButton.disabled = false;
  } else {
    // The last good preview stays on screen; only the download is blocked.
    message.textContent = state.message;
    message.hidden = false;
    downloadButton.disabled = true;
  }
  const invalid = state.status === 'invalid';
  scaleInput.setAttribute('aria-invalid', String(invalid));
  fretsInput.setAttribute('aria-invalid', String(invalid));
}

function download() {
  if (state?.status !== 'ready') return;
  const blob = new Blob([meshToBinaryStl(state.result.mesh)], { type: 'model/stl' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = state.fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

scaleInput.addEventListener('input', refresh);
fretsInput.addEventListener('input', refresh);
downloadButton.addEventListener('click', download);
$<HTMLFormElement>('form').addEventListener('submit', (e) => e.preventDefault());

for (const input of unitInputs) {
  input.addEventListener('change', () => {
    const next = input.value as Unit;
    scaleInput.value = convertScaleText(scaleInput.value, unit, next);
    unit = next;
    refresh();
  });
}

picks.addEventListener('click', (e) => {
  const button = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-scale]');
  if (!button) return;
  unit = 'in';
  for (const input of unitInputs) input.checked = input.value === 'in';
  scaleInput.value = button.dataset.scale ?? '';
  refresh();
});

loadKernel().then(
  ({ wasm, font }) => {
    controller = createController((params) => buildTemplate(wasm, font, params));
    preview = createPreview(previewBox);
    if (!preview) {
      showPlaceholder('3D preview is not available in this browser. You can still download the STL.');
    }
    refresh();
  },
  () => {
    showPlaceholder('The generator could not load. Check your connection and reload the page.');
    message.textContent = 'The generator could not load. Reload the page to try again.';
    message.hidden = false;
  },
);
