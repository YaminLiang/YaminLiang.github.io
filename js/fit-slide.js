/* 1920×1080 等比缩放；低于 1366×768 不再缩小 */
(function () {
  var slide = document.getElementById("slide");
  var stage = document.getElementById("stage");
  if (!slide || !stage) return;

  var DESIGN_W = 1920;
  var DESIGN_H = 1080;
  var FLOOR_W = 1366;
  var FLOOR_H = 768;
  var MAX_SCALE = 1.25;
  var padX = 32;
  var padY = 72;

  function fit() {
    var sw = Math.max(1, window.innerWidth - padX);
    var sh = Math.max(1, window.innerHeight - padY);
    var scale = Math.min(sw / DESIGN_W, sh / DESIGN_H);
    var minScale = Math.min(
      (FLOOR_W - padX) / DESIGN_W,
      (FLOOR_H - padY) / DESIGN_H
    );
    if (scale < minScale) scale = minScale;
    if (scale > MAX_SCALE) scale = MAX_SCALE;
    slide.style.transform = "scale(" + scale + ")";
    stage.style.width = DESIGN_W * scale + "px";
    stage.style.height = DESIGN_H * scale + "px";
    document.body.classList.toggle("is-scroll-x", window.innerWidth < FLOOR_W);
  }

  fit();
  window.addEventListener("resize", fit);
})();
