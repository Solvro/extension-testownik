let portalContainer: HTMLElement | null = null;

export function setShadowPortalContainer(container: HTMLElement | null) {
  portalContainer = container;
}

export function getShadowPortalContainer() {
  return portalContainer;
}
