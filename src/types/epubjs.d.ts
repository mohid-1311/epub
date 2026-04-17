declare module "epubjs" {
  export type EpubLocation = {
    start?: {
      cfi?: string;
      href?: string;
    };
  };

  export type EpubNavigationItem = {
    href?: string;
    label?: string;
    subitems?: EpubNavigationItem[];
  };

  export type EpubNavigation = {
    toc?: EpubNavigationItem[];
  };

  export type EpubThemeDefinition = Record<string, Record<string, string>>;

  export type EpubRendition = {
    manager?: {
      next: () => void | Promise<void>;
      prev: () => void | Promise<void>;
    };
    themes: {
      register: (name: string, theme: EpubThemeDefinition) => void;
      select: (name: string) => void;
      fontSize: (size: string) => void;
    };
    on: (event: "relocated", handler: (location: EpubLocation) => void) => void;
    display: (target?: string) => Promise<void>;
    prev: () => void | Promise<void>;
    next: () => void | Promise<void>;
    destroy: () => void;
  };

  export type EpubBook = {
    ready: Promise<unknown>;
    loaded: {
      navigation: Promise<EpubNavigation>;
    };
    locations: {
      generate: (chars: number) => Promise<void>;
      percentageFromCfi: (cfi: string) => number;
    };
    renderTo: (
      element: HTMLElement,
      options: Record<string, unknown>,
    ) => EpubRendition;
    destroy?: () => void;
  };

  const ePub: (input: string | ArrayBuffer | Uint8Array) => EpubBook;
  export default ePub;
}
