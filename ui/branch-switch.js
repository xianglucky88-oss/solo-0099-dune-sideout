import {node} from './document.js';

// 全局球路视图切换：official 看正式球路，original 独立查看原判球路。
export function branchSwitch(container, mode, onChange) {
  const box = node('div');
  box.className = 'branch-switch';
  const make = (value, label) => {
    const button = node('button', label);
    button.type = 'button';
    button.disabled = mode === value;
    button.addEventListener('click', () => onChange(value));
    return button;
  };
  box.append(make('official', '正式球路'), make('original', '原判球路'));
  container.replaceChildren(box);
}
