(() => {
  const TOOLBAR_CLASS = "lipqa-toolbar";
  const SILENT_MENU_CLASS = "lipqa-silent-menu";
  const INJECTED_ATTR = "data-lipqa-injected";
  const STATE_SYNCED_ATTR = "data-lipqa-state-synced";
  const BUSY_CLASS = "lipqa-action--busy";
  const ACTIVE_CLASS = "lipqa-action--active";

  const COPY = {
    follow: "Follow",
    unfollow: "Unfollow",
    save: "Save",
    unsave: "Unsave",
    checking: "Checking",
    working: "Working"
  };

  const TERMS = {
    send: ["send", "gui"],
    like: ["like", "thich"],
    comment: ["comment", "binh luan"],
    repost: ["repost", "dang lai", "chia se"],
    follow: ["follow", "theo doi"],
    following: ["following", "unfollow", "dang theo doi", "bo theo doi"],
    unfollow: ["unfollow", "bo theo doi"],
    save: ["save", "luu"],
    saved: ["saved", "unsave", "da luu", "bo luu"],
    unsave: ["unsave", "remove saved", "remove from saved", "remove from my items", "bo luu"],
    menu: ["open control menu", "more actions", "more", "them", "mo menu"]
  };

  const POST_SELECTOR = [
    ".feed-shared-update-v2",
    ".occludable-update",
    "article",
    "[data-urn*='activity']",
    "[data-id*='urn:li:activity']"
  ].join(",");

  const MENU_BUTTON_SELECTOR = [
    ".feed-shared-control-menu__trigger",
    "button[aria-label*='Open control menu']",
    "button[aria-label*='More actions']",
    "button[aria-label*='More']",
    "button[aria-label*='Thêm']",
    "button[aria-label*='Mở menu']",
    ".artdeco-dropdown__trigger"
  ].join(",");

  const ACTION_BAR_SELECTOR = [
    ".feed-shared-social-action-bar",
    ".social-details-social-activity",
    "[class*='social-action-bar']",
    "[class*='social-actions']"
  ].join(",");

  const normalize = (value) =>
    (value || "")
      .toString()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();

  const textOf = (element) =>
    [
      element?.getAttribute?.("aria-label"),
      element?.getAttribute?.("title"),
      element?.innerText,
      element?.textContent
    ]
      .filter(Boolean)
      .join(" ");

  const hasAny = (value, terms) => {
    const normalized = normalize(value);
    return terms.some((term) => normalized.includes(normalize(term)));
  };

  const isVisible = (element) => {
    if (!element || !(element instanceof Element)) return false;
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden";
  };

  const isOwnElement = (element) => Boolean(element.closest?.(`.${TOOLBAR_CLASS}`));

  const isMainActionLabel = (label) =>
    hasAny(label, TERMS.like) || hasAny(label, TERMS.comment) || hasAny(label, TERMS.repost) || hasAny(label, TERMS.send);

  const hasOverflowIcon = (element) =>
    Array.from(element.querySelectorAll?.("svg[id]") || []).some((svg) => {
      const id = normalize(svg.getAttribute("id"));
      return id.includes("overflow") || id.includes("ellipsis") || id.includes("more");
    });

  const isTopRightCompactButton = (root, element) => {
    const rootRect = root.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    const label = textOf(element);
    const rootLooksWideEnough = rootRect.width >= 260;
    const isCompact = rect.width <= 72 && rect.height <= 72;
    const isNearTop = rect.top <= rootRect.top + 220;
    const isNearRight = rect.right >= rootRect.right - 140;

    return rootLooksWideEnough && isCompact && isNearTop && isNearRight && !isMainActionLabel(label);
  };

  const clickableElements = (root) =>
    Array.from(root.querySelectorAll("button, [role='button'], a[aria-label]")).filter(
      (element) => isVisible(element) && !isOwnElement(element)
    );

  const textCandidateElements = (root) =>
    Array.from(root.querySelectorAll("button, [role='button'], a[aria-label], span, div")).filter(
      (element) => isVisible(element) && !isOwnElement(element)
    );

  const isSendElement = (element) => {
    const label = textOf(element);
    const normalized = normalize(label);
    return hasAny(label, TERMS.send) && normalized.length <= 80;
  };

  const findSendElements = () => {
    const found = new Set();
    clickableElements(document)
      .filter(isSendElement)
      .forEach((element) => found.add(element));
    textCandidateElements(document)
      .filter((element) => normalize(element.textContent) === "send" || normalize(element.textContent) === "gui")
      .forEach((element) => found.add(element));
    return Array.from(found);
  };

  const findPost = (element) => {
    const post = element.closest(POST_SELECTOR);
    if (post) return post;

    let node = element.parentElement;
    for (let depth = 0; node && depth < 10; depth += 1) {
      const buttons = clickableElements(node);
      const labels = buttons.map(textOf).join(" ");
      if (
        hasAny(labels, TERMS.send) &&
        (hasAny(labels, TERMS.like) || hasAny(labels, TERMS.comment) || hasAny(labels, TERMS.repost))
      ) {
        return node;
      }
      node = node.parentElement;
    }

    return null;
  };

  const scoreActionBar = (element, sendButton) => {
    const buttons = clickableElements(element);
    const labels = buttons.map(textOf).join(" ");
    let score = 0;

    if (buttons.includes(sendButton)) score += 4;
    if (hasAny(labels, TERMS.send)) score += 3;
    if (hasAny(labels, TERMS.like)) score += 1;
    if (hasAny(labels, TERMS.comment)) score += 1;
    if (hasAny(labels, TERMS.repost)) score += 1;
    if (buttons.length >= 3 && buttons.length <= 8) score += 1;

    return score;
  };

  const findActionBar = (post, sendButton) => {
    const explicit = sendButton.closest(ACTION_BAR_SELECTOR);
    if (explicit && (!post || post.contains(explicit))) return explicit;

    let best = null;
    let bestScore = 0;
    let node = sendButton.parentElement;

    for (let depth = 0; node && depth < 9; depth += 1) {
      if (post && !post.contains(node)) break;

      const score = scoreActionBar(node, sendButton);
      if (score > bestScore) {
        best = node;
        bestScore = score;
      }

      node = node.parentElement;
    }

    return bestScore >= 5 ? best : null;
  };

  const findFallbackActionBar = (sendElement) => {
    let node = sendElement.parentElement;

    for (let depth = 0; node && depth < 12; depth += 1) {
      const label = textOf(node);
      const hasActionLabels =
        hasAny(label, TERMS.send) &&
        hasAny(label, TERMS.like) &&
        hasAny(label, TERMS.comment) &&
        hasAny(label, TERMS.repost);
      const rect = node.getBoundingClientRect();

      if (hasActionLabels && rect.width >= 240 && rect.height <= 96) return node;
      node = node.parentElement;
    }

    return null;
  };

  const findDirectSendSlot = (sendElement) => {
    let node = sendElement;

    for (let depth = 0; node?.parentElement && depth < 5; depth += 1) {
      const rect = node.getBoundingClientRect();
      const label = textOf(node);
      if (hasAny(label, TERMS.send) && rect.width >= 32 && rect.width <= 160 && rect.height >= 24 && rect.height <= 72) {
        return node;
      }
      node = node.parentElement;
    }

    return sendElement;
  };

  const findInteractionRoot = (sendElement, actionBar) => {
    const knownPost = sendElement.closest(POST_SELECTOR);
    if (knownPost) return knownPost;

    let node = actionBar?.parentElement || sendElement.parentElement;
    let fallback = actionBar?.parentElement || sendElement.parentElement;

    for (let depth = 0; node && depth < 16; depth += 1) {
      const rect = node.getBoundingClientRect();
      const label = textOf(node);
      const hasActionLabels =
        hasAny(label, TERMS.send) &&
        hasAny(label, TERMS.like) &&
        hasAny(label, TERMS.comment) &&
        hasAny(label, TERMS.repost);

      if (hasActionLabels && rect.width >= 280 && rect.height >= 80 && rect.height <= 1200) fallback = node;
      if (findMenuButton(node)) return node;

      node = node.parentElement;
    }

    return fallback;
  };

  const findActionRoot = (button, actionBar) => {
    let current = button;
    let root = button;

    while (current.parentElement && current.parentElement !== actionBar) {
      root = current.parentElement;
      current = current.parentElement;
    }

    return root;
  };

  const findDirectFollowButton = (post) =>
    clickableElements(post).find((element) => {
      const label = textOf(element);
      return hasAny(label, TERMS.follow) && !hasAny(label, TERMS.following);
    });

  const findMenuButton = (post) => {
    const exact = Array.from(post.querySelectorAll(MENU_BUTTON_SELECTOR)).find(
      (element) =>
        element.tagName === "BUTTON" &&
        isVisible(element) &&
        !isOwnElement(element) &&
        (hasAny(textOf(element), TERMS.menu) || hasOverflowIcon(element) || isTopRightCompactButton(post, element))
    );
    if (exact) return exact;

    const labeled = clickableElements(post).find((element) => {
      const label = textOf(element);
      return hasAny(label, TERMS.menu) && !isMainActionLabel(label);
    });
    if (labeled) return labeled;

    const iconButton = clickableElements(post).find(
      (element) => hasOverflowIcon(element) && isTopRightCompactButton(post, element)
    );
    if (iconButton) return iconButton;

    const candidates = clickableElements(post).filter((element) => isTopRightCompactButton(post, element));

    return candidates[0] || null;
  };

  const sleep = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

  const publishLastAction = (payload) => {
    document.documentElement.setAttribute("data-lipqa-last-action", JSON.stringify(payload));
    console.debug("[LinkedIn Quick Actions action]", payload);
  };

  let silentMenuDepth = 0;

  const setSilentMenuMode = (enabled) => {
    silentMenuDepth = Math.max(0, silentMenuDepth + (enabled ? 1 : -1));
    const active = silentMenuDepth > 0;
    document.documentElement.classList.toggle(SILENT_MENU_CLASS, active);
    document.body?.classList.toggle(SILENT_MENU_CLASS, active);
    document.documentElement.setAttribute("data-lipqa-silent-menu", active ? "true" : "false");
  };

  const openMenuContainers = () =>
    Array.from(
      document.querySelectorAll(
        ".artdeco-dropdown__content:not([aria-hidden='true']), " +
          "[popover], [role='menu'], [style*='position: fixed']:has([role='menu']), " +
          "[style*='position: fixed']:has([role='menuitem'])"
      )
    ).filter(isVisible);

  const closeOpenMenus = async () => {
    document.body.click();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

    for (let attempt = 0; attempt < 12; attempt += 1) {
      await sleep(50);
      if (!openMenuContainers().length && !openMenuItems().length) return;
    }
  };

  const endSilentMenuModeAfterClose = async () => {
    await closeOpenMenus();
    setSilentMenuMode(false);
  };

  const openMenuItems = () =>
    Array.from(
      document.querySelectorAll(
        ".artdeco-dropdown__content:not([aria-hidden='true']) button, " +
          ".artdeco-dropdown__content:not([aria-hidden='true']) [role='button'], " +
          ".artdeco-dropdown__content:not([aria-hidden='true']) [role='menuitem'], " +
          "[role='menu'] button, [role='menu'] [role='button'], [role='menu'] [role='menuitem']"
      )
    ).filter((element) => isVisible(element) && !isOwnElement(element));

  const markActive = (button, label) => {
    setButtonLabel(button, label);
    button.setAttribute("aria-label", label);
    button.classList.add(ACTIVE_CLASS);
  };

  const markInactive = (button, label) => {
    setButtonLabel(button, label);
    button.setAttribute("aria-label", label);
    button.classList.remove(ACTIVE_CLASS);
  };

  const isActiveButton = (button) => button.classList.contains(ACTIVE_CLASS);

  const buttonForAction = (toolbar, action) => toolbar.querySelector(`[data-lipqa-action="${action}"]`);

  const setToolbarButtonsDisabled = (toolbar, disabled) => {
    toolbar.querySelectorAll(".lipqa-action").forEach((button) => {
      button.disabled = disabled;
      if (disabled) {
        button.classList.add(BUSY_CLASS);
      } else {
        button.classList.remove(BUSY_CLASS);
      }
    });
  };

  const applyToolbarState = (toolbar, state) => {
    const followButton = buttonForAction(toolbar, "follow");
    const saveButton = buttonForAction(toolbar, "save");

    if (followButton && state.following === true) markActive(followButton, COPY.unfollow);
    if (followButton && state.following === false) markInactive(followButton, COPY.follow);
    if (saveButton && state.saved === true) markActive(saveButton, COPY.unsave);
    if (saveButton && state.saved === false) markInactive(saveButton, COPY.save);

    setToolbarButtonsDisabled(toolbar, false);
    toolbar.setAttribute(STATE_SYNCED_ATTR, "true");
  };

  const toolbarSyncPromises = new WeakMap();

  const syncToolbarState = async (toolbar, post) => {
    if (toolbar.getAttribute(STATE_SYNCED_ATTR) === "true") return true;
    if (toolbar.getAttribute(STATE_SYNCED_ATTR) === "pending") {
      return toolbarSyncPromises.get(toolbar) || false;
    }

    toolbar.setAttribute(STATE_SYNCED_ATTR, "pending");
    setToolbarButtonsDisabled(toolbar, true);

    const syncPromise = (async () => {
      try {
        if (!document.contains(toolbar) || !document.contains(post)) return false;
        const state = await readPostStateFromMenu(post);
        if (!state) {
          toolbar.setAttribute(STATE_SYNCED_ATTR, "error");
          return false;
        }

        if (state.following === null && findDirectFollowButton(post)) state.following = false;
        applyToolbarState(toolbar, state);
        return true;
      } catch (error) {
        toolbar.setAttribute(STATE_SYNCED_ATTR, "error");
        console.debug("[LinkedIn Quick Actions state sync error]", error);
        return false;
      } finally {
        setToolbarButtonsDisabled(toolbar, false);
        toolbarSyncPromises.delete(toolbar);
      }
    })();

    toolbarSyncPromises.set(toolbar, syncPromise);
    return syncPromise;
  };

  const stateFromMenuItems = (items) => {
    const labels = items.map(textOf);
    const hasFollowing = labels.some((label) => hasAny(label, TERMS.following));
    const hasFollow = labels.some((label) => hasAny(label, TERMS.follow) && !hasAny(label, TERMS.following));
    const hasSaved = labels.some((label) => hasAny(label, TERMS.saved));
    const hasSave = labels.some((label) => hasAny(label, TERMS.save) && !hasAny(label, TERMS.saved));

    return {
      following: hasFollowing ? true : hasFollow ? false : null,
      saved: hasSaved ? true : hasSave ? false : null
    };
  };

  const readPostStateFromMenu = async (post) => {
    const menuButton = findMenuButton(post);
    if (!menuButton) return null;

    setSilentMenuMode(true);

    try {
      menuButton.click();

      for (let attempt = 0; attempt < 10; attempt += 1) {
        await sleep(60);
        const items = openMenuItems();
        if (items.length) {
          const state = stateFromMenuItems(items);
          document.body.click();
          return state;
        }
      }

      document.body.click();
      return null;
    } finally {
      await endSilentMenuModeAfterClose();
    }
  };

  let hoverSyncQueue = Promise.resolve();

  const queueToolbarStateSync = (toolbar, post) => {
    if (toolbar.getAttribute(STATE_SYNCED_ATTR) === "true") return;

    hoverSyncQueue = hoverSyncQueue.then(() => syncToolbarState(toolbar, post));
  };

  const ensureToolbarStateForButton = async (button, post) => {
    const toolbar = button.closest(`.${TOOLBAR_CLASS}`);
    if (!toolbar) return false;
    if (toolbar.getAttribute(STATE_SYNCED_ATTR) === "true") return true;
    return syncToolbarState(toolbar, post);
  };

  const runBusy = async (button, task) => {
    const previousLabel = getButtonLabel(button);
    button.disabled = true;
    button.classList.add(BUSY_CLASS);
    setButtonLabel(button, COPY.working);

    try {
      await task();
    } finally {
      button.disabled = false;
      button.classList.remove(BUSY_CLASS);
      if (getButtonLabel(button) === COPY.working) setButtonLabel(button, previousLabel);
    }
  };

  const clickMenuAction = async (post, positiveTerms, negativeTerms, alreadyActive, options = {}) => {
    const silent = options.silent !== false;
    const menuButton = findMenuButton(post);
    if (!menuButton) {
      publishLastAction({ status: "missing-menu", wanted: positiveTerms[0], at: new Date().toISOString() });
      return "missing-menu";
    }

    publishLastAction({
      status: "opening-menu",
      wanted: positiveTerms[0],
      menuLabel: textOf(menuButton),
      menuRect: menuButton.getBoundingClientRect().toJSON?.(),
      at: new Date().toISOString()
    });

    if (silent) setSilentMenuMode(true);

    try {
      menuButton.click();

      for (let attempt = 0; attempt < 16; attempt += 1) {
        await sleep(80);
        const items = openMenuItems();

        if (items.some((item) => hasAny(textOf(item), negativeTerms))) {
          document.body.click();
          publishLastAction({ status: alreadyActive, wanted: positiveTerms[0], at: new Date().toISOString() });
          return alreadyActive;
        }

        const target = items.find((item) => {
          const label = textOf(item);
          return hasAny(label, positiveTerms) && !hasAny(label, negativeTerms);
        });

        if (target) {
          target.click();
          publishLastAction({ status: "clicked", wanted: positiveTerms[0], itemLabel: textOf(target), at: new Date().toISOString() });
          return "clicked";
        }
      }

      document.body.click();
      publishLastAction({ status: "missing-item", wanted: positiveTerms[0], at: new Date().toISOString() });
      return "missing-item";
    } finally {
      if (silent) await endSilentMenuModeAfterClose();
    }
  };

  const clickMenuTarget = async (post, targetTerms, excludedTerms = [], options = {}) => {
    const silent = options.silent !== false;
    const menuButton = findMenuButton(post);
    if (!menuButton) {
      publishLastAction({ status: "missing-menu", wanted: targetTerms[0], at: new Date().toISOString() });
      return "missing-menu";
    }

    publishLastAction({
      status: "opening-menu",
      wanted: targetTerms[0],
      menuLabel: textOf(menuButton),
      menuRect: menuButton.getBoundingClientRect().toJSON?.(),
      at: new Date().toISOString()
    });

    if (silent) setSilentMenuMode(true);

    try {
      menuButton.click();

      for (let attempt = 0; attempt < 16; attempt += 1) {
        await sleep(80);
        const target = openMenuItems().find((item) => {
          const label = textOf(item);
          return hasAny(label, targetTerms) && (!excludedTerms.length || !hasAny(label, excludedTerms));
        });

        if (target) {
          target.click();
          publishLastAction({ status: "clicked", wanted: targetTerms[0], itemLabel: textOf(target), at: new Date().toISOString() });
          return "clicked";
        }
      }

      document.body.click();
      publishLastAction({ status: "missing-item", wanted: targetTerms[0], at: new Date().toISOString() });
      return "missing-item";
    } finally {
      if (silent) await endSilentMenuModeAfterClose();
    }
  };

  const handleFollow = async (post, button) => {
    await runBusy(button, async () => {
      await ensureToolbarStateForButton(button, post);

      if (isActiveButton(button)) {
        const result = await clickMenuTarget(post, TERMS.unfollow);
        if (result === "clicked") markInactive(button, COPY.follow);
        return;
      }

      const directFollowButton = findDirectFollowButton(post);
      if (directFollowButton) {
        directFollowButton.click();
        markActive(button, COPY.unfollow);
        return;
      }

      const result = await clickMenuAction(post, TERMS.follow, TERMS.following, "already-following");
      if (result === "clicked" || result === "already-following") markActive(button, COPY.unfollow);
    });
  };

  const handleSave = async (post, button) => {
    await runBusy(button, async () => {
      await ensureToolbarStateForButton(button, post);

      if (isActiveButton(button)) {
        const result = await clickMenuTarget(post, TERMS.unsave);
        if (result === "clicked") markInactive(button, COPY.save);
        return;
      }

      const result = await clickMenuAction(post, TERMS.save, TERMS.saved, "already-saved");
      if (result === "clicked" || result === "already-saved") markActive(button, COPY.unsave);
    });
  };

  const ICONS = {
    follow:
      '<path d="M15 19a6 6 0 0 0-12 0"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M22 11h-6"/>',
    save:
      '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>'
  };

  const getButtonLabel = (button) => button.querySelector(".lipqa-action__label")?.textContent || button.textContent;

  const setButtonLabel = (button, label) => {
    const labelElement = button.querySelector(".lipqa-action__label");
    if (labelElement) {
      labelElement.textContent = label;
    } else {
      button.textContent = label;
    }
  };

  const makeIcon = (name) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "lipqa-action__icon");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = ICONS[name];
    return svg;
  };

  const makeActionButton = (label, iconName, action, clickHandler) => {
    const button = document.createElement("button");
    const labelElement = document.createElement("span");

    button.type = "button";
    button.className = "lipqa-action";
    button.dataset.lipqaAction = action;
    button.setAttribute("aria-label", label);
    labelElement.className = "lipqa-action__label";
    labelElement.textContent = label;
    button.append(makeIcon(iconName), labelElement);
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      clickHandler(button);
    });
    return button;
  };

  const createToolbar = (post) => {
    const toolbar = document.createElement("div");
    toolbar.className = TOOLBAR_CLASS;
    toolbar.setAttribute(INJECTED_ATTR, "true");
    toolbar.append(
      makeActionButton(COPY.follow, "follow", "follow", (button) => handleFollow(post, button)),
      makeActionButton(COPY.save, "save", "save", (button) => handleSave(post, button))
    );
    toolbar.addEventListener("mouseenter", () => queueToolbarStateSync(toolbar, post), { once: true });
    toolbar.addEventListener("focusin", () => queueToolbarStateSync(toolbar, post), { once: true });
    return toolbar;
  };

  const injectNearSend = (sendElement) => {
    const fallbackActionBar = findFallbackActionBar(sendElement);
    const post = findPost(sendElement) || fallbackActionBar?.parentElement;
    const actionBar = (post && findActionBar(post, sendElement)) || fallbackActionBar;
    const contextRoot = findInteractionRoot(sendElement, actionBar);
    if (!contextRoot) return false;

    if (!actionBar) {
      const directSlot = findDirectSendSlot(sendElement);
      const parent = directSlot.parentElement;
      if (!parent || parent.querySelector(`.${TOOLBAR_CLASS}`)) return Boolean(parent?.querySelector(`.${TOOLBAR_CLASS}`));
      const toolbar = createToolbar(contextRoot);
      parent.insertBefore(toolbar, directSlot);
      contextRoot.setAttribute(INJECTED_ATTR, "true");
      return true;
    }

    if (actionBar.querySelector(`.${TOOLBAR_CLASS}`)) return true;

    const sendRoot = findActionRoot(sendElement, actionBar);
    const toolbar = createToolbar(contextRoot);
    actionBar.insertBefore(toolbar, sendRoot);
    contextRoot.setAttribute(INJECTED_ATTR, "true");
    return true;
  };

  const publishDebug = (debug) => {
    const serialized = JSON.stringify(debug);
    document.documentElement.setAttribute("data-lipqa-debug", serialized);
    document.documentElement.setAttribute("data-lipqa-toolbars", String(debug.toolbars));
    console.debug("[LinkedIn Quick Actions]", debug);
  };

  const scan = () => {
    const sendElements = findSendElements();
    const injected = sendElements.filter(injectNearSend).length;
    const debug = {
      sendElements: sendElements.length,
      injected,
      toolbars: document.querySelectorAll(`.${TOOLBAR_CLASS}`).length,
      lastScanAt: new Date().toISOString()
    };
    window.__lipqaDebug = debug;
    publishDebug(debug);
  };

  let queued = false;
  const queueScan = () => {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(() => {
      queued = false;
      scan();
    });
  };

  new MutationObserver(queueScan).observe(document.documentElement, {
    childList: true,
    subtree: true
  });

  window.setTimeout(scan, 250);
  window.setTimeout(scan, 1200);
  scan();
})();
