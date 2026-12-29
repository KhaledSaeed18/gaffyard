import type { Locator } from '@playwright/test';
import { contrast, type Rgb } from '../../../tooling/lib/contrast.ts';

/**
 * How well the outline of a control can be seen: its contrast with the surface that the control lies on,
 * and with the control's own fill. As the browser computes them, after every transition.
 *
 * The outline belongs to the control itself, to the box around it, or to the drawing next to an input
 * that is not visible itself, as at a radio button: the nearest element with a border on all sides.
 */
export async function outlineOf(control: Locator) {
  const colors = await control.evaluate(async (element) => {
    const isOutlined = (candidate: Element) => {
      const style = getComputedStyle(candidate);
      const widths = [
        style.borderTopWidth,
        style.borderRightWidth,
        style.borderBottomWidth,
        style.borderLeftWidth,
      ];
      return (
        widths.every((width) => Number.parseFloat(width) > 0) &&
        candidate.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      );
    };
    let scope: Element | null = element;
    let box: Element | undefined;
    while (scope && !box) {
      box = [scope, ...scope.querySelectorAll('*')].find(isOutlined);
      scope = scope.parentElement;
    }
    if (!box) {
      throw new Error('Nothing around the control has an outline');
    }
    await Promise.allSettled(box.getAnimations().map(({ finished }) => finished));

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
      throw new Error('There is no canvas to mix the colours on');
    }
    /** The browser itself reads and mixes the colours, whatever notation and transparency they have. */
    const paint = (layers: string[]): [number, number, number] => {
      for (const layer of ['white', ...layers]) {
        context.fillStyle = layer;
        context.fillRect(0, 0, 1, 1);
      }
      const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data;
      return [red, green, blue];
    };
    const below: string[] = [];
    for (let parent = box.parentElement; parent; parent = parent.parentElement) {
      below.unshift(getComputedStyle(parent).backgroundColor);
    }
    const { backgroundColor, borderTopColor } = getComputedStyle(box);
    return {
      surface: paint(below),
      fill: paint([...below, backgroundColor]),
      outline: paint([...below, backgroundColor, borderTopColor]),
    };
  });
  const outline: Rgb = colors.outline;
  return {
    ...colors,
    onSurface: contrast(outline, colors.surface),
    onFill: contrast(outline, colors.fill),
  };
}
