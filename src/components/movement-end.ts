export function movementEnd(element: Element): Promise<unknown> {
  return Promise.allSettled(element.getAnimations({ subtree: true }).map(({ finished }) => finished));
}
