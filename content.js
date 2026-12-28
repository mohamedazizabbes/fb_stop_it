(() => {
  const hiddenAttribute = "data-facebook-quiet-hidden";
  const blurredAttribute = "data-facebook-quiet-blurred";
  const blurredElements = new Set();
  const composerSelector = [
    '[contenteditable="true"][aria-label*="message" i]',
    '[contenteditable="true"][aria-label="Aa" i]',
    '[contenteditable="true"][data-placeholder*="message" i]',
    '[role="textbox"][aria-label*="message" i]',
    '[role="textbox"][aria-label="Aa" i]',
    'textarea[aria-label*="message" i]',
    'textarea[placeholder*="message" i]',
    'input[aria-label*="message" i]',
    'input[placeholder*="message" i]',
  ].join(", ");
  let enabled = true;
  let activeComposer = null;

  function pauseVideo(video) {
    if (enabled) {
      video.autoplay = false;
      video.removeAttribute("autoplay");
      video.pause();
    }
  }

  function hideReels(root) {
    if (!enabled || !(root instanceof Element || root instanceof Document)) {
      return;
    }

    const links = [];
    if (root instanceof Element && root.matches("a[href]")) {
      links.push(root);
    }
    links.push(...root.querySelectorAll("a[href]"));

    for (const link of links) {
      if (!/(?:^|\/)reels?(?:\/|$|\?)/i.test(link.pathname + link.search)) {
        continue;
      }

      link.setAttribute(hiddenAttribute, "");
      const card = link.closest('[role="article"]');
      if (card) {
        card.setAttribute(hiddenAttribute, "");
      }
    }
  }

  function process(root = document) {
    if (!enabled) {
      return;
    }

    if (root instanceof HTMLVideoElement) {
      pauseVideo(root);
    }
    if (root instanceof Element || root instanceof Document) {
      root.querySelectorAll("video").forEach(pauseVideo);
      hideReels(root);
    }
  }

  function refreshBlur() {
    if (!enabled || !document.body) {
      return;
    }

    if (activeComposer && !document.contains(activeComposer)) {
      activeComposer = null;
    }

    const targets = new Set();
    if (/^\/(?:messages|messenger)(?:\/|$)/i.test(location.pathname)) {
      const main = document.querySelector('[role="main"]');
      if (main) {
        targets.add(main);
      }
    }

    for (const element of document.querySelectorAll(
      '[aria-label*="messenger" i], [aria-label*="conversation" i], [aria-label*="chat" i]'
    )) {
      targets.add(element);
    }

    for (const link of document.querySelectorAll("a[href]")) {
      if (/^\/messages(?:\/|$)/i.test(link.pathname)) {
        targets.add(link);
      }
    }

    for (const dialog of document.querySelectorAll('[role="dialog"]')) {
      const label = dialog.getAttribute("aria-label") || "";
      const isMessengerConversation = /\b(messenger|messages?|conversation|chat)\b/i.test(label);
      const hasComposer = dialog.querySelector('[contenteditable="true"], textarea, input[type="text"]');
      const hasSendControl = dialog.querySelector('[aria-label*="send" i], [title*="send" i]');
      if (isMessengerConversation || (hasComposer && hasSendControl)) {
        targets.add(dialog);
      }
    }

    const composers = new Set(document.querySelectorAll(composerSelector));
    if (activeComposer) {
      composers.add(activeComposer);
    }
    for (const composer of composers) {
      targets.add(composer);

      let ancestor = composer.parentElement;
      let depth = 0;
      while (ancestor && ancestor !== document.body && depth < 12) {
        if (ancestor.querySelector('[aria-label*="send" i], [title*="send" i]')) {
          targets.add(ancestor);
          break;
        }
        ancestor = ancestor.parentElement;
        depth++;
      }
    }

    const protectedChildren = new Map();
    for (const target of targets) {
      let branch = target;
      let parent = branch.parentElement;
      while (parent) {
        if (!protectedChildren.has(parent)) {
          protectedChildren.set(parent, new Set());
        }
        protectedChildren.get(parent).add(branch);
        if (parent === document.body) {
          break;
        }
        branch = parent;
        parent = parent.parentElement;
      }
    }

    const nextBlurredElements = new Set();
    for (const [parent, protectedBranches] of protectedChildren) {
      for (const child of parent.children) {
        if (!protectedBranches.has(child)) {
          nextBlurredElements.add(child);
        }
      }
    }

    for (const element of blurredElements) {
      if (!nextBlurredElements.has(element)) {
        element.removeAttribute(blurredAttribute);
      }
    }
    for (const element of nextBlurredElements) {
      element.setAttribute(blurredAttribute, "");
    }

    blurredElements.clear();
    for (const element of nextBlurredElements) {
      blurredElements.add(element);
    }
  }

  function setEnabled(value) {
    enabled = value;
    if (enabled) {
      process();
      refreshBlur();
    } else {
      document.querySelectorAll(`[${hiddenAttribute}]`).forEach((element) => {
        element.removeAttribute(hiddenAttribute);
      });
      for (const element of blurredElements) {
        element.removeAttribute(blurredAttribute);
      }
      blurredElements.clear();
    }
  }

  document.addEventListener(
    "play",
    (event) => {
      if (enabled && event.target instanceof HTMLVideoElement) {
        pauseVideo(event.target);
      }
    },
    true
  );

  document.addEventListener(
    "focusin",
    (event) => {
      const target = event.target;
      if (
        enabled &&
        target instanceof Element &&
        target.matches(
          '[contenteditable="true"], [role="textbox"], textarea, input:not([type="button"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"])'
        )
      ) {
        activeComposer = target;
        refreshBlur();
      }
    },
    true
  );

  document.addEventListener(
    "focusout",
    (event) => {
      if (event.target === activeComposer) {
        activeComposer = null;
        refreshBlur();
      }
    },
    true
  );

  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        process(node);
      }
    }
    refreshBlur();
  }).observe(document, { childList: true, subtree: true });

  chrome.storage.local.get({ enabled: true }, (settings) => {
    setEnabled(settings.enabled !== false);
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local" && changes.enabled) {
      setEnabled(changes.enabled.newValue !== false);
    }
  });

  process();
  refreshBlur();
})();
