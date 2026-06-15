import contentCss from "@/assets/content.css?inline";
import { AddToTestownikButton } from "@/components/AddToTestownikButton";
import { setShadowPortalContainer } from "@/lib/shadow-portal";
import type {
  SourceImportAdapter,
  SourceSnapshot,
} from "@/sources/types";
import { createRoot, type Root } from "react-dom/client";
import type { ContentScriptContext } from "wxt/utils/content-script-context";

const HOST_TAG_NAME = "extension-testownik-button";
const LEGACY_HOST_SELECTOR = "[data-testownik-injected='true']";

interface MountedUi {
  host: HTMLElement;
  root: Root;
}

interface SourceButtonMountOptions<TPayload> {
  ctx: ContentScriptContext;
  source: SourceImportAdapter<TPayload>;
  getSnapshot: () => SourceSnapshot<TPayload>;
  findMountTarget: () => HTMLElement | null;
}

function removeStaleHosts(
  sourceId: string,
  currentHost: HTMLElement | null,
) {
  document
    .querySelectorAll<HTMLElement>(
      `${HOST_TAG_NAME}[data-testownik-source='${sourceId}'],${LEGACY_HOST_SELECTOR}`,
    )
    .forEach((host) => {
      if (host !== currentHost) {
        host.remove();
      }
    });
}

function buildHost(sourceId: string): {
  host: HTMLElement;
  mountPoint: HTMLElement;
} {
  const host = document.createElement(HOST_TAG_NAME);
  host.dataset.testownikInjected = "true";
  host.dataset.testownikSource = sourceId;
  host.style.display = "inline-flex";
  host.style.alignItems = "center";
  host.style.alignSelf = "center";
  host.style.background = "transparent";
  host.style.boxSizing = "border-box";
  host.style.flex = "1 1 0";
  host.style.height = "40px";
  host.style.lineHeight = "normal";
  host.style.marginLeft = "0";
  host.style.maxWidth = "min(240px, 100%)";
  host.style.minWidth = "0";
  host.style.overflow = "hidden";
  host.style.verticalAlign = "top";

  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = contentCss;
  const mountPoint = document.createElement("div");
  mountPoint.className = "testownik-root testownik-inline-root";
  const portalPoint = document.createElement("div");
  portalPoint.dataset.testownikPortal = "true";

  shadow.append(style, mountPoint, portalPoint);
  setShadowPortalContainer(portalPoint);

  return { host, mountPoint };
}

export function watchSourceButtonMount<TPayload>({
  ctx,
  source,
  getSnapshot,
  findMountTarget,
}: SourceButtonMountOptions<TPayload>) {
  let mounted: MountedUi | null = null;
  let scheduled = false;

  function cleanup() {
    mounted?.root.unmount();
    mounted?.host.remove();
    mounted = null;
    setShadowPortalContainer(null);
  }

  function mount() {
    if (ctx.isInvalid) {
      cleanup();
      return;
    }

    const mountTarget = findMountTarget();
    if (mountTarget === null) {
      cleanup();
      removeStaleHosts(source.id, null);
      return;
    }

    removeStaleHosts(source.id, mounted?.host ?? null);

    if (mounted !== null) {
      if (mounted.host.parentElement !== mountTarget) {
        mountTarget.append(mounted.host);
      }
      return;
    }

    const { host, mountPoint } = buildHost(source.id);
    mountTarget.append(host);
    const root = createRoot(mountPoint);
    root.render(
      <AddToTestownikButton source={source} getSnapshot={getSnapshot} />,
    );
    mounted = { host, root };
  }

  function scheduleMount() {
    if (scheduled || ctx.isInvalid) {
      return;
    }

    scheduled = true;
    ctx.requestAnimationFrame(() => {
      scheduled = false;
      try {
        mount();
      } catch (error) {
        console.debug(
          `[Testownik] Could not mount ${source.displayName} button`,
          error,
        );
      }
    });
  }

  scheduleMount();

  const observer = new MutationObserver(scheduleMount);
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });

  return () => {
    observer.disconnect();
    cleanup();
  };
}
