import {integer, requireValue} from '../core/validation.js';
const TOUCH_KINDS = ['serve','pass','set','attack','block'];
export function clock(config) {
  requireValue(config && typeof config === 'object' && !Array.isArray(config), '须提供限时配置');
  const touches = {};
  for (const kind of TOUCH_KINDS) touches[kind] = integer(config.touches?.[kind], 1, 999, '触球耗时');
  const interval = integer(config.interval, 1, 999, '普通间歇');
  const sideInterval = integer(config.sideInterval, 1, 999, '换边间歇');
  const shorten = {};
  for (const [key, value] of Object.entries(config.shorten ?? {})) {
    const rally = Number(key);
    requireValue(Number.isInteger(rally) && rally >= 1, '缩短球次须为正整数');
    shorten[rally] = integer(value, 1, interval - 1, '短间歇');
  }
  return {total:integer(config.total, 1, 100000, '总刻数'), touches, interval, sideInterval, shorten};
}
