(function () {
  var root = document.getElementById("compare-slider");
  if (!root) return;

  var before = document.getElementById("compare-before");
  var divider = document.getElementById("compare-divider");
  var handle = document.getElementById("compare-handle");
  var frame = root.querySelector(".compare-slider__frame");
  if (!before || !divider || !handle || !frame) return;

  var dragging = false;

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  function setPosition(pct) {
    var value = clamp(pct, 0, 100);
    root.dataset.position = String(Math.round(value));
    before.style.clipPath = "inset(0 " + (100 - value) + "% 0 0)";
    divider.style.left = value + "%";
    handle.setAttribute("aria-valuenow", String(Math.round(value)));
  }

  function positionFromEvent(clientX) {
    var rect = frame.getBoundingClientRect();
    if (!rect.width) return 50;
    return ((clientX - rect.left) / rect.width) * 100;
  }

  function onPointerDown(e) {
    dragging = true;
    handle.setPointerCapture && handle.setPointerCapture(e.pointerId);
    setPosition(positionFromEvent(e.clientX));
    e.preventDefault();
  }

  function onPointerMove(e) {
    if (!dragging) return;
    setPosition(positionFromEvent(e.clientX));
  }

  function onPointerUp() {
    dragging = false;
  }

  function onKeyDown(e) {
    var cur = Number(root.dataset.position || 50);
    if (e.key === "ArrowLeft") {
      setPosition(cur - 2);
      e.preventDefault();
    } else if (e.key === "ArrowRight") {
      setPosition(cur + 2);
      e.preventDefault();
    } else if (e.key === "Home") {
      setPosition(0);
      e.preventDefault();
    } else if (e.key === "End") {
      setPosition(100);
      e.preventDefault();
    }
  }

  handle.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  handle.addEventListener("keydown", onKeyDown);
  frame.addEventListener("pointerdown", function (e) {
    if (e.target === handle || handle.contains(e.target)) return;
    dragging = true;
    setPosition(positionFromEvent(e.clientX));
  });

  setPosition(Number(root.dataset.position || 50));
})();
