export const measureContentInsetHeight = (element: HTMLElement) =>
  element.offsetHeight +
  (Number.parseFloat(getComputedStyle(element).marginTop) || 0);
