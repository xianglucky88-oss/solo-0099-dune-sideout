import {byId} from './document.js';
import {parseDraft, readDraft} from './editor.js';
import {demo, sandDemo, run, mount} from './product.js';
const editor = byId('source');
const status = byId('status');
const sample = () => { editor.value = JSON.stringify(demo()); };
const sandSample = () => { editor.value = JSON.stringify(sandDemo()); };
function renderDraft() {
  try {
    const result = run(parseDraft(editor));
    mount(result);
    status.textContent = '已更新';
  } catch (error) {
    status.textContent = error.message;
  }
}
byId('apply').addEventListener('click', renderDraft);
byId('sample').addEventListener('click', () => { sample(); renderDraft(); });
byId('sand')?.addEventListener('click', () => { sandSample(); renderDraft(); });
byId('upload').addEventListener('change', async (event) => {
  const input = event.currentTarget;
  try {
    if (input.files.length) editor.value = await readDraft(input.files[0]);
    renderDraft();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    input.value = '';
  }
});
sample();
renderDraft();
