// Runs first inside the sandboxed BidVertiser frames. The frames have no
// allow-same-origin, so the vendor script cannot reach the main page (that is
// what stops clicks anywhere on the site from opening an ad). The catch: an
// opaque origin throws on cookies and storage, so stub them before the vendor
// code touches them.
(function () {
  try {
    var jar = "";
    Object.defineProperty(document, "cookie", {
      configurable: true,
      get: function () { return jar; },
      set: function (value) {
        var pair = String(value).split(";")[0];
        if (pair) jar = jar ? jar + "; " + pair : pair;
      },
    });
  } catch (e) {}
  function memoryStore() {
    var data = {};
    return {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
      setItem: function (k, v) { data[k] = String(v); },
      removeItem: function (k) { delete data[k]; },
      clear: function () { data = {}; },
      key: function (i) { return Object.keys(data)[i] || null; },
      get length() { return Object.keys(data).length; },
    };
  }
  ["localStorage", "sessionStorage"].forEach(function (name) {
    try {
      window[name].getItem("x");
    } catch (e) {
      try {
        Object.defineProperty(window, name, { configurable: true, value: memoryStore() });
      } catch (e2) {}
    }
  });

  // Tell the page how tall the ad is, so the frame can grow to fit it.
  var frameId = new URLSearchParams(location.search).get("frame") || "";
  var last = -1;
  var checks = 0;
  function report() {
    checks += 1;
    var h = document.body ? document.body.scrollHeight : 0;
    if (h !== last) {
      last = h;
      try { parent.postMessage({ type: "bdv-size", frame: frameId, height: h }, "*"); } catch (e) {}
    }
    if (checks < 60) setTimeout(report, checks < 10 ? 300 : 1500);
  }
  window.addEventListener("load", report);
  setTimeout(report, 300);
})();
