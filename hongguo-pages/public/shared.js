/* ===== Polyfills for Android 6 WebView (Chrome 48-51) ===== */
(function() {
  if (typeof Promise === "undefined") {
    window.Promise = function(executor) {
      var self = this;
      self.state = "pending";
      self.value = undefined;
      self.handlers = [];
      function resolve(value) {
        if (self.state !== "pending") return;
        self.state = "fulfilled";
        self.value = value;
        self.handlers.forEach(function(h) { h.onFulfilled(value); });
      }
      function reject(reason) {
        if (self.state !== "pending") return;
        self.state = "rejected";
        self.value = reason;
        self.handlers.forEach(function(h) { h.onRejected(reason); });
      }
      this.then = function(onFulfilled, onRejected) {
        return new Promise(function(resolve, reject) {
          var handler = { onFulfilled: onFulfilled, onRejected: onRejected, resolve: resolve, reject: reject };
          if (self.state === "pending") { self.handlers.push(handler); }
          else if (self.state === "fulfilled") { setTimeout(function() { handler.onFulfilled(self.value); }, 0); }
          else { setTimeout(function() { handler.onRejected(self.value); }, 0); }
        });
      };
      this.catch = function(onRejected) { return this.then(null, onRejected); };
      try { executor(resolve, reject); } catch (e) { reject(e); }
    };
    Promise.resolve = function(v) { return new Promise(function(r) { r(v); }); };
    Promise.reject = function(v) { return new Promise(function(r, j) { j(v); }); };
    Promise.all = function(arr) { return new Promise(function(resolve, reject) {
      var results = [], count = 0;
      arr.forEach(function(p, i) {
        Promise.resolve(p).then(function(v) { results[i] = v; count++; if (count === arr.length) resolve(results); }, reject);
      });
    }); };
  }

  if (typeof fetch === "undefined") {
    window.fetch = function(url, options) {
      options = options || {};
      return new Promise(function(resolve, reject) {
        var xhr = new XMLHttpRequest();
        xhr.open(options.method || "GET", url, true);
        xhr.responseType = "text";
        if (options.headers) {
          Object.keys(options.headers).forEach(function(k) { xhr.setRequestHeader(k, options.headers[k]); });
        }
        xhr.onload = function() {
          var response = {
            ok: xhr.status >= 200 && xhr.status < 300,
            status: xhr.status,
            statusText: xhr.statusText,
            headers: { get: function(name) { return xhr.getResponseHeader(name); } },
            json: function() { return Promise.resolve(JSON.parse(xhr.responseText)); },
            text: function() { return Promise.resolve(xhr.responseText); },
            blob: function() { try { return Promise.resolve(new Blob([xhr.response])); } catch (e) { return Promise.resolve(xhr.response); } }
          };
          resolve(response);
        };
        xhr.onerror = function() { reject(new TypeError("Network error")); };
        xhr.ontimeout = function() { reject(new TypeError("Timeout")); };
        if (options.signal) { options.signal.addEventListener("abort", function() { xhr.abort(); }); }
        xhr.send(options.body || null);
      });
    };
  }

  if (!Object.assign) {
    Object.assign = function(target) {
      if (target === null || target === undefined) throw new TypeError("Cannot convert undefined or null to object");
      var to = Object(target);
      for (var i = 1; i < arguments.length; i++) {
        var next = arguments[i];
        if (next !== null && next !== undefined) {
          for (var key in next) {
            if (Object.prototype.hasOwnProperty.call(next, key)) to[key] = next[key];
          }
        }
      }
      return to;
    };
  }

  if (!Array.from) {
    Array.from = function(arrayLike, mapFn) {
      var arr = [];
      for (var i = 0; i < arrayLike.length; i++) { arr.push(mapFn ? mapFn(arrayLike[i], i) : arrayLike[i]); }
      return arr;
    };
  }

  if (!Element.prototype.matches) {
    Element.prototype.matches = Element.prototype.webkitMatchesSelector || Element.prototype.mozMatchesSelector || Element.prototype.msMatchesSelector || Element.prototype.oMatchesSelector || function(s) {
      var matches = (this.document || this.ownerDocument).querySelectorAll(s), i = matches.length;
      while (--i >= 0 && matches.item(i) !== this) {}
      return i > -1;
    };
  }

  if (!Element.prototype.closest) {
    Element.prototype.closest = function(s) {
      var el = this;
      do { if (el.matches(s)) return el; el = el.parentElement; } while (el);
      return null;
    };
  }

  if (typeof CustomEvent !== "function") {
    window.CustomEvent = function(event, params) {
      params = params || { bubbles: false, cancelable: false, detail: undefined };
      var evt = document.createEvent("CustomEvent");
      evt.initCustomEvent(event, params.bubbles, params.cancelable, params.detail);
      return evt;
    };
    CustomEvent.prototype = window.Event.prototype;
  }

  if (typeof URLSearchParams === "undefined") {
    window.URLSearchParams = function(init) {
      var params = {};
      if (init) {
        if (typeof init === "string") {
          init = init.replace(/^\?/, "");
          init.split("&").forEach(function(pair) {
            var kv = pair.split("=");
            params[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || "");
          });
        } else if (Array.isArray(init)) {
          init.forEach(function(pair) { params[decodeURIComponent(pair[0])] = decodeURIComponent(pair[1] || ""); });
        } else {
          Object.keys(init).forEach(function(k) { params[k] = String(init[k]); });
        }
      }
      this._params = params;
      this.toString = function() { return Object.keys(this._params).map(function(k) { return encodeURIComponent(k) + "=" + encodeURIComponent(this._params[k]); }).join("&"); };
      this.get = function(k) { return this._params[k] || null; };
      this.set = function(k, v) { this._params[k] = String(v); };
      this.append = function(k, v) { this._params[k] = String(v); };
      this.has = function(k) { return k in this._params; };
      this.delete = function(k) { delete this._params[k]; };
    };
  }

  (function() {
    try { new URL("http://example.com"); } catch (e) {
      window.URL = function(url, base) {
        var a = document.createElement("a");
        a.href = base ? base + url : url;
        return {
          href: a.href, protocol: a.protocol, host: a.host, hostname: a.hostname, port: a.port,
          pathname: a.pathname, search: a.search, hash: a.hash,
          origin: a.origin || a.protocol + "//" + a.host,
          searchParams: new URLSearchParams(a.search),
          toString: function() { return this.href; }
        };
      };
    }
  })();

  if (typeof AbortController === "undefined") {
    window.AbortController = function() {
      this.signal = { aborted: false, addEventListener: function(){}, removeEventListener: function(){} };
      this.abort = function() { this.signal.aborted = true; };
    };
    window.AbortSignal = { abort: function() { var signal = { aborted: true, addEventListener: function(){}, removeEventListener: function(){} }; return signal; } };
  }

  if (typeof Blob === "undefined") {
    window.Blob = function(parts, options) {
      options = options || {};
      var blob = { size: 0, type: options.type || "", slice: function(start, end, contentType) { return blob; } };
      parts.forEach(function(p) { blob.size += p.byteLength || p.length || String(p).length; });
      return blob;
    };
  }

  if (!window.crypto || !window.crypto.getRandomValues) {
    window.crypto = window.crypto || {};
    window.crypto.getRandomValues = function(arr) {
      for (var i = 0; i < arr.length; i++) { arr[i] = Math.floor(Math.random() * 256); }
      return arr;
    };
  }

  if (!Array.prototype.find) {
    Array.prototype.find = function(fn) {
      for (var i = 0; i < this.length; i++) { if (fn(this[i], i, this)) return this[i]; }
      return undefined;
    };
  }
  if (!Array.prototype.findIndex) {
    Array.prototype.findIndex = function(fn) {
      for (var i = 0; i < this.length; i++) { if (fn(this[i], i, this)) return i; }
      return -1;
    };
  }
  if (!String.prototype.padStart) {
    String.prototype.padStart = function(len, ch) {
      ch = ch || " ";
      var s = String(this);
      while (s.length < len) s = ch + s;
      return s;
    };
  }
})();

/* ===== Shared Constants ===== */
var PREFIX = "hongguo-web-v1:";
var DEFAULT_PREFS = { autoplay: true, speed: 1, resume: true, rememberSearch: true };
var SPEEDS = [0.75, 1, 1.25, 1.5, 2];
var API_BASE = "./api/";
var NAV = [
  { id: "index", label: "发现", short: "发现", icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m15.8 8.2-2.3 5.3-5.3 2.3 2.3-5.3z"/></svg>', href: "/" },
  { id: "rank", label: "热播", short: "热播", icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22c4.4 0 7-3 7-7 0-3-1.8-5.6-4.2-7.3.3 2.3-.6 3.3-1.3 4.1.1-3.3-2.2-6.8-4.8-8.8.3 3.3-1 5.4-2.7 7.4C4.4 12.3 4 14 4 15.5 4 19 7.2 22 12 22Z"/></svg>', href: "/rank" },
  { id: "search", label: "搜索", short: "搜索", icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.3 4.3"/></svg>', href: "/search" },
  { id: "live", label: "直播", short: "直播", icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M8 5v14m8-14v14M2 10h5m17 0h-5"/></svg>', href: "/live" },
  { id: "library", label: "荐剧", short: "荐剧", icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 8.7c0 4.6-8.8 9.8-8.8 9.8S3.2 13.3 3.2 8.7A4.8 4.8 0 0 1 12 6.2a4.8 4.8 0 0 1 8.8 2.5Z"/></svg>', href: "/library" },
  { id: "history", label: "历史", short: "历史", icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11a9 9 0 1 1 2.7 7M3 5v6h6"/><path d="M12 7v5l3 2"/></svg>', href: "/history" }
];

/* ===== Storage ===== */
function readStore(key, fallback) {
  try {
    var raw = JSON.parse(localStorage.getItem(PREFIX + key));
    return Array.isArray(raw) ? raw : (fallback || []);
  } catch (e) { return fallback || []; }
}
function writeStore(key, value) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); return true; } catch (e) { return false; }
}
function compactItem(item) {
  if (!item || !item.seriesId || !item.title) return null;
  return {
    seriesId: String(item.seriesId),
    title: String(item.title),
    coverUrl: item.coverUrl || "",
    episodeCount: item.episodeCount || 0,
    episodeLabel: item.episodeLabel || "",
    tags: Array.isArray(item.tags) ? item.tags.slice(0, 8) : [],
    description: item.description || ""
  };
}
function saveFavorite(items, item) {
  var clean = compactItem(item);
  if (!clean) return items;
  var exists = items.some(function(r) { return r.seriesId === clean.seriesId; });
  var next = exists ? items.filter(function(r) { return r.seriesId !== clean.seriesId; }) : [clean].concat(items);
  return next.slice(0, 200);
}
function saveHistory(items, item, episode, position) {
  var clean = compactItem(item);
  if (!clean || !episode || !episode.vid) return items;
  return [{
    seriesId: clean.seriesId, title: clean.title, coverUrl: clean.coverUrl,
    episodeCount: clean.episodeCount, episodeLabel: clean.episodeLabel,
    tags: clean.tags, description: clean.description,
    episodeId: String(episode.vid), episodeIndex: episode.index || 1,
    position: Math.max(0, position || 0), at: Date.now()
  }].concat(items.filter(function(r) { return r.seriesId !== clean.seriesId; })).slice(0, 100);
}
function timeText(v) {
  var s = Math.max(0, Math.floor(Number(v) || 0));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}

/* ===== API ===== */
function apiRequest(path, options) {
  options = options || {};
  var auth = path.indexOf("auth/") === 0;
  var url = API_BASE + path;
  var controller = new AbortController();
  var timeout = setTimeout(function() { controller.abort(); }, options.timeout || 15000);
  if (options.signal) { options.signal.addEventListener("abort", function() { controller.abort(); }); }
  return fetch(url, Object.assign({}, options, {
    headers: Object.assign({ Accept: "application/json" }, options.headers),
    signal: controller.signal
  })).then(function(res) {
    clearTimeout(timeout);
    return res.json().catch(function() { throw new Error("服务返回了无法识别的数据，请稍后重试。"); }).then(function(val) {
      if (!val || typeof val !== "object" || Array.isArray(val)) throw new Error("服务返回了无法识别的数据，请稍后重试。");
      if (!res.ok) {
        if (res.status === 401 && !auth) window.dispatchEvent(new CustomEvent("hongguo:unauthorized"));
        throw Object.assign(new Error(val.error || "请求未完成，请稍后重试。"), { status: res.status, code: val.code });
      }
      return val;
    });
  }).catch(function(err) {
    clearTimeout(timeout);
    if (err.name === "AbortError") throw err;
    if (err instanceof TypeError || err.message.indexOf("Network") !== -1 || err.message.indexOf("fetch") !== -1) {
      throw new Error(auth ? "无法连接访问服务，请检查网络后重试。" : "无法连接服务，请检查网络后重试。");
    }
    throw err;
  });
}
function coverProxy(url) {
  if (typeof url !== "string" || url.indexOf("https://") !== 0) return url || "";
  try {
    var host = new URL(url).hostname.toLowerCase();
    if (["hongguoduanju.com", "fqnovelpic.com", "qznovelpic.com", "byteimg.com", "fqnovel.com"].some(function(d) { return host === d || host.endsWith("." + d); })) {
      return "./api/cover?url=" + encodeURIComponent(url);
    }
  } catch (e) {}
  return url;
}
function mediaHref(plan, dl) {
  if (!plan || typeof plan.proxyUrl !== "string" || plan.proxyUrl.indexOf("/api/media/") !== 0) return "";
  var q = "";
  if (typeof plan.mediaToken === "string" && plan.mediaToken.length) q += "&token=" + encodeURIComponent(plan.mediaToken);
  if (dl) q += "&download=1";
  return "." + plan.proxyUrl + (q ? "?" + q.slice(1) : "");
}
function seriesInput(inp) {
  var v = String(inp || "").trim();
  if (/^[1-9]\d{0,29}$/.test(v)) return v;
  var w = v.replace(/https?:\/\/[^\s<>"'\u3002\u3001\uff01\uff1f\u300b\u300a\u300b\uff08\uff09]+/gi, " ");
  var m = w.match(/(?:^|[^A-Za-z0-9_])(?:video_)?series_id["']?\s*[:=]\s*["']?([1-9]\d{0,29})(?![A-Za-z0-9_])/i);
  if (m) return m[1];
  try {
    var m2 = v.match(/https?:\/\/[^\s<>"'\u3002\u3001\uff01\uff1f\u300b\u300a\u300b\uff08\uff09]+/i);
    var link = (m2 && m2[0] ? m2[0].replace(/[),.;!]+$/, "") : "") || v;
    var u = new URL(link);
    var h = u.hostname.toLowerCase();
    if (!["hongguoduanju.com", "novelquickapp.com", "changdunovel.com", "fqnovel.com", "snssdk.com"].some(function(d) { return h === d || h.endsWith("." + d); })) return "";
    var d = u.searchParams.get("video_series_id") || u.searchParams.get("series_id");
    if (/^[1-9]\d{0,29}$/.test(d || "")) return d;
    var p = u.pathname.match(/^\/player\/([1-9]\d{0,29})(?:\/|$)/);
    if (p) return p[1];
    var s = u.searchParams.get("schemeParams");
    if (s) { var m3 = decodeURIComponent(s).match(/"video_id"\s*:\s*"([1-9]\d{0,29})"/); if (m3) return m3[1]; }
  } catch (e) {}
  return "";
}
function shareLink(v) {
  var m = String(v || "").match(/https?:\/\/[^\s<>"'\u3002\u3001\uff01\uff1f\u300b\u300a\u300b\uff08\uff09]+/i);
  return m ? m[0].replace(/[),.;!]+$/, "") : "";
}

/* ===== UI Helpers ===== */
function $(id) { return document.getElementById(id); }
function toast(msg) {
  var t = $("toast"), tx = $("toastText");
  if (!t || !tx) return;
  tx.textContent = msg;
  t.classList.add("open");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(function() { t.classList.remove("open"); }, 2700);
}
function setActiveNav(currentId) {
  document.querySelectorAll(".nav-item, .mobile-nav-btn").forEach(function(el) {
    el.classList.toggle("active", el.getAttribute("data-nav") === currentId);
  });
}

/* ===== Render Helpers ===== */
function posterHTML(item, isHist) {
  var lab = item.episodeLabel || (item.episodeCount ? item.episodeCount + " 集" : "");
  var img = item.coverUrl ? '<img src="' + coverProxy(item.coverUrl) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : '<div class="poster-placeholder"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16m10-16v16M3 8h4m10 0h4M3 16h4m10 0h4"/></svg></div>';
  var rank = item.rank ? '<span class="poster-rank rank-' + (item.rank <= 3 ? item.rank : "other") + '">' + item.rank + '</span>' : '';
  var cap = isHist ? ("看到第 " + (item.episodeIndex || 1) + " 集" + (item.position ? " · " + timeText(item.position) : "")) : (item.heat || (item.tags && item.tags.length ? item.tags.slice(0, 2).join(" / ") : "红果短剧"));
  return '<a class="poster" href="detail.html?sid=' + item.seriesId + '" aria-label="打开' + item.title.replace(/"/g, '&quot;') + '"><div class="poster-art">' + img + rank + (lab ? '<span class="poster-label">' + lab + '</span>' : '') + '</div><strong title="' + item.title.replace(/"/g, '&quot;') + '">' + item.title + '</strong><span class="poster-meta">' + cap + '</span></a>';
}
function emptyHTML(icon, title, text, actionHref, actionText, external) {
  var icons = {
    search: '<svg width="29" height="29" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.3 4.3"/></svg>',
    heart: '<svg width="29" height="29" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 8.7c0 4.6-8.8 9.8-8.8 9.8S3.2 13.3 3.2 8.7A4.8 4.8 0 0 1 12 6.2a4.8 4.8 0 0 1 8.8 2.5Z"/></svg>',
    history: '<svg width="29" height="29" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11a9 9 0 1 1 2.7 7M3 5v6h6"/><path d="M12 7v5l3 2"/></svg>',
    cloud: '<svg width="29" height="29" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18h10a4 4 0 1 0-.6-8 5 5 0 0 0-9.5-1A4.5 4.5 0 0 0 7 18Z"/><path d="m9 13 6 6m0-6-6 6"/></svg>'
  };
  var html = '<div class="empty" role="' + (icon === "cloud" ? "alert" : "") + '"><div class="empty-icon">' + (icons[icon] || '') + '</div><div><h3>' + title + '</h3><p>' + text + '</p></div>';
  if (actionHref || external) {
    html += '<div class="empty-actions">';
    if (actionHref) html += '<a class="btn btn-primary btn-small" href="' + actionHref + '">' + (actionText || "去逛逛") + '</a>';
    if (external) html += '<a class="text-link" href="https://hongguoduanju.com/" target="_blank" rel="noreferrer">红果官网 <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M13 5h6v6m0-6-9 9"/><path d="M19 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"/></svg></a>';
    html += '</div>';
  }
  html += '</div>';
  return html;
}
function skeletonHTML() {
  return '<div class="skeleton"><div class="skeleton-img"></div><div class="skeleton-title"></div><div class="skeleton-meta"></div></div>';
}
function pagerHTML(data, currentPage, baseUrl) {
  if (!data || (data.totalPages || 0) <= 1 && !data.hasMore && (currentPage <= 1)) return "";
  var can = data.hasMore || data.totalPages > currentPage;
  var html = '<div class="pager">';
  html += '<a class="pager-btn' + (currentPage <= 1 ? " disabled" : "") + '" href="' + (currentPage <= 1 ? "#" : baseUrl.replace("{page}", currentPage - 1)) + '"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg> 上一页</a>';
  html += '<span class="pager-info">第 ' + currentPage + ' 页' + (data.totalPages ? ' / 共 ' + data.totalPages + ' 页' : '') + '</span>';
  html += '<a class="pager-btn' + (can ? "" : " disabled") + '" href="' + (can ? baseUrl.replace("{page}", currentPage + 1) : "#") + '">下一页 <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg></a>';
  html += '</div>';
  return html;
}

/* ===== Navigation Render (injected into each page) ===== */
function renderNav(currentId) {
  var sidebarHtml = '', mobileHtml = '';
  NAV.forEach(function(n) {
    var active = n.id === currentId ? ' class="nav-item active"' : ' class="nav-item"';
    sidebarHtml += '<a' + active + ' href="' + n.href + '" data-nav="' + n.id + '">' + n.icon + '<span>' + n.label + '</span></a>';
    mobileHtml += '<a class="mobile-nav-btn' + (n.id === currentId ? " active" : "") + '" href="' + n.href + '" data-nav="' + n.id + '">' + n.icon + '<span class="label">' + n.short + '</span></a>';
  });
  var sidebarEl = $("sidebarNav");
  var mobileEl = $("mobileNav");
  if (sidebarEl) sidebarEl.innerHTML = sidebarHtml;
  if (mobileEl) mobileEl.innerHTML = mobileHtml + '<a class="mobile-nav-btn" href="settings.html" data-nav="settings"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1m-8.6 8.6-2.1 2.1"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg><span class="label">设置</span></a>';
}

/* ===== Search Helpers ===== */
function getSearchHistory() { return readStore("search"); }
function addSearchHistory(q) {
  var hist = getSearchHistory();
  hist = [q].concat(hist.filter(function(w) { return w !== q; })).slice(0, 12);
  writeStore("search", hist);
}
function renderSearchHistory() {
  var chips = getSearchHistory().slice(0, 6).map(function(w) {
    return '<button type="button" class="search-chip" onclick="document.getElementById(\'searchInput\').value=\'' + w.replace(/'/g, "\\'") + '\';document.getElementById(\'searchForm\').submit();">' + w + '</button>';
  }).join("");
  var el = $("searchHistory");
  if (el) { el.innerHTML = chips; el.style.display = chips ? "block" : "none"; }
}

/* ===== Favorites/History Counts ===== */
function updateCounts() {
  var fav = readStore("favorites");
  var hist = readStore("history");
  var search = readStore("search");
  var favEl = $("favCount"); if (favEl) favEl.textContent = fav.length + " 条本地记录";
  var histEl = $("histCount"); if (histEl) histEl.textContent = hist.length + " 条本地记录";
  var searchEl = $("searchCount"); if (searchEl) searchEl.textContent = search.length + " 条本地记录";
}
function clearData(key, label) {
  if (confirm("确定清空当前浏览器的" + label + "吗？此操作不可撤销。")) {
    if (key === "history") writeStore("history", []);
    else if (key === "favorites") writeStore("favorites", []);
    else if (key === "search") writeStore("search", []);
    updateCounts();
    toast(label + "已清空");
    setTimeout(function() { location.reload(); }, 500);
  }
}

/* ===== Preferences ===== */
function loadPrefs() {
  try {
    var stored = JSON.parse(localStorage.getItem(PREFIX + "preferences"));
    return Object.assign({}, DEFAULT_PREFS, stored || {});
  } catch (e) { return Object.assign({}, DEFAULT_PREFS); }
}
function savePrefs(prefs) { writeStore("preferences", prefs); }
function togglePref(key, el) {
  var prefs = loadPrefs();
  prefs[key] = !prefs[key];
  savePrefs(prefs);
  el.setAttribute("aria-checked", prefs[key] ? "true" : "false");
}
function setSpeed(v) {
  var prefs = loadPrefs();
  prefs.speed = Number(v);
  savePrefs(prefs);
  var video = $("videoPlayer");
  if (video) video.playbackRate = prefs.speed;
}

/* ===== Detail Page Helpers ===== */
function getQueryParam(name) {
  var match = new RegExp("[?&]" + name + "=([^&]*)").exec(window.location.search);
  return match ? decodeURIComponent(match[1]) : "";
}
function renderDetailSkeleton() {
  var container = $("detailContainer");
  if (!container) return;
  container.innerHTML = '<div class="detail-skeleton"><div class="skeleton-img" style="width:100px;height:133px;border-radius:6px;background:#1c1f28;animation:pulse 1.3s infinite;"></div><div style="padding-left:110px;"><div class="skeleton-title" style="width:60%;height:24px;background:#1c1f28;border-radius:3px;margin-bottom:8px;animation:pulse 1.3s infinite;"></div><div class="skeleton-meta" style="width:40%;height:16px;background:#1c1f28;border-radius:3px;margin-bottom:12px;animation:pulse 1.3s infinite;"></div><div class="skeleton-title" style="width:80%;height:14px;background:#1c1f28;border-radius:3px;margin-bottom:6px;animation:pulse 1.3s infinite;"></div><div class="skeleton-title" style="width:50%;height:14px;background:#1c1f28;border-radius:3px;animation:pulse 1.3s infinite;"></div></div>';
}
function renderError(msg, retryHref) {
  var container = $("detailContainer");
  if (!container) return;
  container.innerHTML = '<div class="empty" style="margin-top:40px;"><div class="empty-icon"><svg width="29" height="29" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18h10a4 4 0 1 0-.6-8 5 5 0 0 0-9.5-1A4.5 4.5 0 0 0 7 18Z"/><path d="m9 13 6 6m0-6-6 6"/></svg></div><div><h3>加载失败</h3><p>' + msg + '</p></div><div class="empty-actions"><a class="btn btn-primary btn-small" href="' + (retryHref || "#") + '">重试</a></div></div>';
}