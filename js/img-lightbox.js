/**
 * 产品线 / 证据卡放大：克隆整卡（图 + 文案），挂在 body，避开 fit-slide 的 scale。
 * - 产品线卡：按布局尺寸克隆，文案绝对定位随整卡 scale（最多 2×）。
 * - 设计系统证据卡：按图片真实比例重定浅蓝图区，避免 contain 左右／上下留蓝边，也不裁切。
 */
(function () {
  var CARD_SEL = ".demo-card";
  var IMG_SEL = "img.board-img";
  var OPT_OUT = "[data-no-lightbox]";
  var MAX_DISPLAY_SCALE = 2;

  function eligibleCards() {
    return Array.prototype.filter.call(document.querySelectorAll(CARD_SEL), function (card) {
      if (card.matches(OPT_OUT) || card.closest(OPT_OUT)) return false;
      var img = card.querySelector(IMG_SEL);
      return !!(img && img.getAttribute("src"));
    });
  }

  var cards = eligibleCards();
  if (!cards.length) return;

  var root = document.createElement("div");
  root.className = "img-lightbox";
  root.hidden = true;
  root.innerHTML =
    '<div class="img-lightbox__backdrop" data-lightbox-close></div>' +
    '<div class="img-lightbox__panel" role="dialog" aria-modal="true" aria-label="放大预览">' +
    '<button type="button" class="img-lightbox__close" data-lightbox-close aria-label="关闭">' +
    '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">' +
    '<path d="M5 5l10 10M15 5L5 15" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>' +
    "</svg></button>" +
    '<div class="img-lightbox__scaler">' +
    '<div class="img-lightbox__host"></div>' +
    "</div>" +
    "</div>";
  document.body.appendChild(root);

  var panel = root.querySelector(".img-lightbox__panel");
  var scaler = root.querySelector(".img-lightbox__scaler");
  var host = root.querySelector(".img-lightbox__host");
  var closeBtn = root.querySelector(".img-lightbox__close");
  var lastFocus = null;
  var activeClone = null;
  var sourceW = 0;
  var sourceH = 0;
  var sourceVisualW = 0;
  var resizeTimer = null;

  function cardLabel(card) {
    var title = card.querySelector(".demo-title, .screen-title, .ds-evidence-heading");
    var text = title && title.textContent ? title.textContent.trim() : "";
    return text ? "放大查看" + text : "放大查看截图";
  }

  function enhance(card) {
    card.classList.add("demo-card--zoomable");
    if (!card.hasAttribute("tabindex")) card.setAttribute("tabindex", "0");
    if (!card.getAttribute("role")) card.setAttribute("role", "button");
    if (!card.getAttribute("aria-label")) card.setAttribute("aria-label", cardLabel(card));
    if (!card.getAttribute("title")) card.setAttribute("title", "点击放大");
  }

  function measureSource(card) {
    /* 布局尺寸，不受 fit-slide transform 影响 */
    sourceW = Math.max(1, Math.round(card.offsetWidth));
    sourceH = Math.max(1, Math.round(card.offsetHeight));
    var visual = card.querySelector(".ds-evidence-visual, .demo-stage, .handbook-visual");
    sourceVisualW = visual && visual.offsetWidth ? Math.round(visual.offsetWidth) : sourceW;
  }

  function isEvidenceCard(card) {
    return !!(card && (card.classList.contains("ds-evidence-card") || card.querySelector(".ds-evidence-visual")));
  }

  function isScreenCard(card) {
    return !!(card && (card.classList.contains("screen-card") || card.querySelector(".screen-card__stage")));
  }

  /* 大屏完整图：灯箱按自然比例 contain，页内 cover 裁切预览 */
  function applyScreenAspect(clone, maxW, maxH) {
    var img = clone.querySelector(IMG_SEL);
    var stage = clone.querySelector(".screen-card__stage, .demo-stage");
    var title = clone.querySelector(".screen-card__title");
    if (!img || !stage || !img.naturalWidth || !img.naturalHeight) return null;

    var nw = img.naturalWidth;
    var nh = img.naturalHeight;
    var aspect = nw / nh;
    var titleH = title ? Math.ceil(title.getBoundingClientRect().height) : 0;
    if (title && !titleH) titleH = 36;

    var maxStageW = Math.max(280, maxW);
    var maxStageH = Math.max(200, maxH - titleH);
    var stageW = Math.min(maxStageW, nw, Math.max(sourceVisualW, 1) * Math.max(MAX_DISPLAY_SCALE, 2.5));
    var stageH = stageW / aspect;
    if (stageH > maxStageH) {
      stageH = maxStageH;
      stageW = stageH * aspect;
    }
    stageW = Math.max(240, Math.round(stageW));
    stageH = Math.max(140, Math.round(stageH));

    clone.style.display = "flex";
    clone.style.flexDirection = "column";
    stage.style.flex = "none";
    stage.style.width = stageW + "px";
    stage.style.height = stageH + "px";
    stage.style.minHeight = "0";
    stage.style.overflow = "hidden";

    img.style.setProperty("width", "100%", "important");
    img.style.setProperty("height", "100%", "important");
    img.style.setProperty("object-fit", "contain", "important");
    img.style.setProperty("object-position", "center center", "important");

    var cardW = stageW;
    var cardH = stageH + titleH;
    clone.style.setProperty("width", cardW + "px", "important");
    clone.style.setProperty("height", cardH + "px", "important");
    return { w: cardW, h: cardH };
  }

  function applyEvidenceAspect(clone, maxW, maxH) {
    var img = clone.querySelector(IMG_SEL);
    var visual = clone.querySelector(".ds-evidence-visual");
    if (!img || !visual || !img.naturalWidth || !img.naturalHeight) return null;

    var nw = img.naturalWidth;
    var nh = img.naturalHeight;
    var aspect = nw / nh;

    var head = clone.querySelector(".ds-token-card-head");
    var styles = window.getComputedStyle(clone);
    var padY =
      (parseFloat(styles.paddingTop) || 0) + (parseFloat(styles.paddingBottom) || 0);
    var padX =
      (parseFloat(styles.paddingLeft) || 0) + (parseFloat(styles.paddingRight) || 0);
    var gap = parseFloat(window.getComputedStyle(clone).gap) || 0;
    if (!gap && head) gap = 8;

    /* 先按未缩放写入，测出标题区真实高度 */
    clone.style.setProperty("width", Math.min(sourceW, maxW) + "px", "important");
    clone.style.setProperty("height", "auto", "important");
    clone.style.display = "flex";
    clone.style.flexDirection = "column";
    visual.style.flex = "none";
    visual.style.width = "100%";
    visual.style.height = "200px";
    visual.style.minHeight = "0";
    visual.style.aspectRatio = "auto";

    var headH = head ? head.offsetHeight : 0;
    var chrome = padY + (head ? headH + gap : 0);

    var maxVisualW = Math.max(200, maxW - padX);
    var maxVisualH = Math.max(160, maxH - chrome);

    /* 相对页内图区最多约 2×，且不超过自然像素与视口 */
    var targetVisualW = Math.min(
      maxVisualW,
      nw,
      Math.max(sourceVisualW, 1) * MAX_DISPLAY_SCALE
    );
    var targetVisualH = targetVisualW / aspect;
    if (targetVisualH > maxVisualH) {
      targetVisualH = maxVisualH;
      targetVisualW = targetVisualH * aspect;
    }

    targetVisualW = Math.max(160, Math.round(targetVisualW));
    targetVisualH = Math.max(120, Math.round(targetVisualH));

    visual.style.width = targetVisualW + "px";
    visual.style.height = targetVisualH + "px";
    visual.style.flex = "none";

    img.style.setProperty("object-fit", "cover", "important");
    img.style.setProperty("object-position", "center center", "important");

    var cardW = Math.round(targetVisualW + padX);
    var cardH = Math.round(targetVisualH + chrome);
    clone.style.setProperty("width", cardW + "px", "important");
    clone.style.setProperty("height", cardH + "px", "important");

    return { w: cardW, h: cardH };
  }

  function layoutClone() {
    if (!activeClone || !sourceW || !sourceH) return;

    var padX = 80;
    var padY = 72;
    var maxW = Math.max(280, window.innerWidth - padX);
    var maxH = Math.max(280, window.innerHeight - padY);

    var layoutW = sourceW;
    var layoutH = sourceH;
    var scale = 1;

    if (isEvidenceCard(activeClone)) {
      var sized = applyEvidenceAspect(activeClone, maxW, maxH);
      if (sized) {
        layoutW = sized.w;
        layoutH = sized.h;
        /* 已按视口与 2× 上限算好像素尺寸，不再二次放大，避免糊边 */
        scale = 1;
      } else {
        activeClone.style.setProperty("width", sourceW + "px", "important");
        activeClone.style.setProperty("height", sourceH + "px", "important");
        scale = Math.min(MAX_DISPLAY_SCALE, maxW / sourceW, maxH / sourceH);
      }
    } else if (isScreenCard(activeClone)) {
      var screenSized = applyScreenAspect(activeClone, maxW, maxH);
      if (screenSized) {
        layoutW = screenSized.w;
        layoutH = screenSized.h;
        scale = 1;
      } else {
        activeClone.style.setProperty("width", sourceW + "px", "important");
        activeClone.style.setProperty("height", sourceH + "px", "important");
        scale = Math.min(MAX_DISPLAY_SCALE, maxW / sourceW, maxH / sourceH);
      }
    } else {
      activeClone.style.setProperty("width", sourceW + "px", "important");
      activeClone.style.setProperty("height", sourceH + "px", "important");
      scale = Math.min(MAX_DISPLAY_SCALE, maxW / sourceW, maxH / sourceH);
    }

    if (!isFinite(scale) || scale <= 0) scale = 1;

    activeClone.style.maxWidth = "none";
    activeClone.style.maxHeight = "none";

    host.style.width = layoutW + "px";
    host.style.height = layoutH + "px";
    scaler.style.width = layoutW + "px";
    scaler.style.height = layoutH + "px";
    scaler.style.transform = "scale(" + scale + ")";
    panel.style.width = Math.round(layoutW * scale) + "px";
    panel.style.height = Math.round(layoutH * scale) + "px";
  }

  function open(card) {
    lastFocus = card;
    measureSource(card);

    var clone = card.cloneNode(true);
    clone.classList.add("img-lightbox__card");
    clone.classList.remove("demo-card--zoomable");
    clone.removeAttribute("tabindex");
    clone.removeAttribute("role");
    clone.removeAttribute("aria-label");
    clone.removeAttribute("title");
    clone.setAttribute("aria-hidden", "true");
    clone.querySelectorAll("[tabindex], [data-lightbox-src]").forEach(function (el) {
      el.removeAttribute("tabindex");
      el.removeAttribute("role");
      el.removeAttribute("aria-label");
      el.removeAttribute("title");
      el.removeAttribute("data-lightbox-src");
    });

    activeClone = clone;
    host.innerHTML = "";
    host.appendChild(clone);

    function show() {
      root.hidden = false;
      document.body.classList.add("is-lightbox-open");
      layoutClone();
      closeBtn.focus();
    }

    var imgs = clone.querySelectorAll(IMG_SEL);
    var pending = 0;
    Array.prototype.forEach.call(imgs, function (img) {
      if (img.complete && img.naturalWidth) return;
      pending += 1;
      img.addEventListener(
        "load",
        function () {
          pending -= 1;
          if (pending <= 0) layoutClone();
        },
        { once: true }
      );
      img.addEventListener(
        "error",
        function () {
          pending -= 1;
          if (pending <= 0) layoutClone();
        },
        { once: true }
      );
    });

    show();
  }

  function close() {
    if (root.hidden) return;
    root.hidden = true;
    document.body.classList.remove("is-lightbox-open");
    host.innerHTML = "";
    activeClone = null;
    sourceW = 0;
    sourceH = 0;
    sourceVisualW = 0;
    panel.style.width = "";
    panel.style.height = "";
    scaler.style.transform = "";
    host.style.width = "";
    host.style.height = "";
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
    lastFocus = null;
  }

  function onResize() {
    if (root.hidden || !activeClone) return;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(layoutClone, 50);
  }

  cards.forEach(function (card) {
    enhance(card);
    card.addEventListener("click", function (e) {
      if (e.target.closest("a[href]")) return;
      open(card);
    });
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open(card);
      }
    });
  });

  root.addEventListener("click", function (e) {
    if (e.target.closest("[data-lightbox-close]")) close();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") close();
  });

  window.addEventListener("resize", onResize);
})();
