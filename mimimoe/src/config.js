var BASE_URL = "https://mimihentai.moe";
var API_URL = "https://mimihentai.moe/api";
var HOST = "https://mimihentai.moe";

var COMMON_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
    "Accept": "application/json, text/plain, */*",
    "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.5",
    "Origin": BASE_URL,
    "Referer": BASE_URL + "/"
};

function selFirst(el, css) {
    var items = el.select(css);
    return items.size() > 0 ? items.get(0) : null;
}

function safeEncodeUrl(u) {
    if (!u) return "";
    try {
        return encodeURI(u);
    } catch (e) {
        return u;
    }
}

function resolveUrl(url) {
    if (!url) return "";
    url = String(url).trim();
    if (!url) return "";
    var full = url;
    if (url.indexOf("http") === 0) full = url;
    else if (url.indexOf("//") === 0) full = "https:" + url;
    else full = BASE_URL + (url.charAt(0) === "/" ? url : "/" + url);
    return safeEncodeUrl(full);
}

var CF_MSG = "Cloudflare chặn. Bấm Trang nguồn, tắt chặn quảng cáo, chờ qua bước xác minh rồi tải lại.";

function looksJson(t) {
    var c = t ? String(t).charAt(0) : "";
    return c === "{" || c === "[";
}

// Từ 12/2026 cả domain sau Cloudflare challenge: fetch trần nhận 403 "Just a moment".
// Tầng 1: fetch kèm cookie cf_clearance của WebView + UA của WebView (cookie gắn với UA).
// Tầng 2: Engine.newBrowser() dùng chung cookie jar WebView, tự qua challenge rồi đọc JSON.
function apiFetch(path) {
    var url = path.indexOf("http") === 0 ? path : API_URL + path;
    var headers = {
        "Accept": COMMON_HEADERS["Accept"],
        "Accept-Language": COMMON_HEADERS["Accept-Language"],
        "Referer": BASE_URL + "/",
        "User-Agent": COMMON_HEADERS["User-Agent"]
    };
    try { headers["User-Agent"] = UserAgent.system(); } catch (eUa) {}
    try {
        var ck = localCookie.getCookie(BASE_URL) || localCookie.getCookie();
        if (ck) headers["Cookie"] = ck;
    } catch (eCk) {}
    try {
        var res = fetch(url, { headers: headers, timeout: 8000 });
        if (res && res.ok) return res;
    } catch (e) {}
    var body = browserGet(url);
    if (!body) return null;
    return { ok: true, status: 200, text: function () { return body; } };
}

function browserGet(url) {
    var browser = null;
    try {
        browser = Engine.newBrowser();
        try { browser.block([".*google.*", ".*\\.css.*", ".*\\.(png|jpe?g|gif|webp)(\\?.*)?$"]); } catch (eBlock) {}
        var doc = browser.launch(url, 15000);
        // Challenge tự chạy vài giây rồi nạp lại URL; JSON hiện thành chữ trần trong body.
        for (var i = 0; i < 8; i++) {
            var t = doc ? doc.select("body").text() : "";
            if (looksJson(t)) return t;
            doc = browser.callJs("void 0;", 2000);
        }
    } catch (e) {
    } finally {
        if (browser) { try { browser.close(); } catch (eClose) {} }
    }
    return "";
}

// ─── Item parser (manga list item from API) ────────────────────────
function buildItem(m) {
    if (!m) return null;
    var name = m.title || "";
    if (!name) return null;
    var cover = m.cover_url || "";
    var link = BASE_URL + "/manga/" + m.id;

    var descParts = [];
    if (m.chapter_count) descParts.push(m.chapter_count + " chapter");
    if (m.view) descParts.push("👁 " + m.view);
    if (m.follows) descParts.push("🔖 " + m.follows);
    if (m.total_likes) descParts.push("❤ " + m.total_likes);

    return {
        name: name,
        cover: cover,
        link: link,
        description: descParts.join(" • "),
        host: HOST
    };
}

function parseListResponse(res) {
    var items = [];
    if (!res || !res.ok) return items;
    try {
        var data = JSON.parse(res.text());
        var arr = data;
        if (data && data.items) arr = data.items;
        if (!arr || !arr.length) return items;
        for (var i = 0; i < arr.length; i++) {
            var it = buildItem(arr[i]);
            if (it) items.push(it);
        }
    } catch (e) {}
    return items;
}

// Extract numeric id from a URL like https://mimimoe.moe/manga/12345 or /manga/12345/chapter/678
function extractMangaId(url) {
    var m = ("" + url).match(/\/manga\/(\d+)/);
    return m ? m[1] : "";
}
function extractChapterId(url) {
    var m = ("" + url).match(/\/chapter\/(\d+)/);
    if (m) return m[1];
    m = ("" + url).match(/\/chapters\/(\d+)/);
    return m ? m[1] : "";
}
