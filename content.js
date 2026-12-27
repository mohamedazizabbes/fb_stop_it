(() => {
  const hiddenAttribute = "data-facebook-quiet-hidden";
  let enabled = true;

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

  function setEnabled(value) {
    enabled = value;
    if (enabled) {
      process();
    } else {
      document.querySelectorAll(`[${hiddenAttribute}]`).forEach((element) => {
        element.removeAttribute(hiddenAttribute);
      });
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

  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        process(node);
      }
    }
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
})();
