/* Pesona Hub Digi Terpadu - Modul Halaman Peta Data, Direktori KUPS & SK, dan Progres Kelas */
(function () {
  "use strict";

  var API_BASE = "https://kups.ditpps.com";
  var API_CACHE = new Map();

  function cleanText(val) {
    if (typeof val !== "string") return val;
    return val.replace(/\u2014/g, "-").replace(/\u2013/g, "-");
  }

  function sanitizeDeep(obj) {
    if (typeof obj === "string") return cleanText(obj);
    if (Array.isArray(obj)) return obj.map(sanitizeDeep);
    if (obj && typeof obj === "object") {
      var out = {};
      for (var k in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, k)) {
          out[k] = sanitizeDeep(obj[k]);
        }
      }
      return out;
    }
    return obj;
  }

  function isCarbonText(str) {
    return /karbon|carbon/i.test(String(str || ""));
  }

  function fetchKupsApi(path, signal) {
    if (API_CACHE.has(path)) {
      return Promise.resolve({ data: API_CACHE.get(path), live: true });
    }
    return fetch(API_BASE + path, {
      method: "GET",
      mode: "cors",
      headers: { Accept: "application/json" },
      signal: signal
    })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (json) {
        var clean = sanitizeDeep(json);
        API_CACHE.set(path, clean);
        return { data: clean, live: true };
      });
  }

  var fmtInt = new Intl.NumberFormat("id-ID");
  var fmtDec1 = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1, minimumFractionDigits: 0 });
  var fmtDec2 = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2, minimumFractionDigits: 2 });

  function formatNum(n) {
    var v = Number(n || 0);
    return Number.isFinite(v) ? fmtInt.format(Math.round(v)) : "0";
  }

  function formatRpShort(n) {
    var v = Number(n || 0);
    if (!Number.isFinite(v) || v <= 0) return "Rp 0";
    if (v >= 1e12) return "Rp " + fmtDec2.format(v / 1e12) + " T";
    if (v >= 1e9) return "Rp " + fmtDec1.format(v / 1e9) + " M";
    if (v >= 1e6) return "Rp " + fmtDec1.format(v / 1e6) + " Jt";
    return "Rp " + fmtInt.format(Math.round(v));
  }

  function formatRpFull(n) {
    var v = Number(n || 0);
    if (!Number.isFinite(v) || v <= 0) return "Rp 0";
    return "Rp " + fmtInt.format(Math.round(v));
  }

  function formatHa(n) {
    var v = Number(n || 0);
    if (!Number.isFinite(v) || v <= 0) return "-";
    return fmtInt.format(Math.round(v)) + " Ha";
  }

  function titleCaseWords(str) {
    var s = String(str || "").trim();
    if (!s) return "-";
    var upperKeep = { KUPS: 1, KPS: 1, LPHD: 1, KTH: 1, KT: 1, GAPOKTAN: 1, HHBK: 1, HHK: 1, TBS: 1, NTE: 1, BPS: 1, DKI: 1, DIY: 1, NTB: 1, NTT: 1, II: 1, III: 1, IV: 1 };
    return s
      .split(/\s+/)
      .map(function (w) {
        var clean = w.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
        if (upperKeep[clean]) return w.toUpperCase();
        return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
      })
      .join(" ");
  }

  function tierLabel(tier) {
    var t = String(tier || "").toUpperCase();
    if (t === "PLATINUM") return "Platinum";
    if (t === "EMAS" || t === "GOLD") return "Gold";
    if (t === "PERAK" || t === "SILVER") return "Silver";
    if (t === "BIRU" || t === "BLUE") return "Blue";
    return tier || "-";
  }

  function renderGroupedTiers(h, kupsList) {
    var list = kupsList || [];
    if (!list.length) return h("span", { style: { color: "var(--muted-foreground)" } }, "-");
    var counts = { PLATINUM: 0, EMAS: 0, PERAK: 0, BIRU: 0 };
    list.forEach(function (k) {
      var key = tierKey(k && k.kelas);
      counts[key] = (counts[key] || 0) + 1;
    });
    var order = ["PLATINUM", "EMAS", "PERAK", "BIRU"].filter(function (k) { return counts[k] > 0; });
    return h(
      "div",
      { style: { display: "flex", flexWrap: "wrap", gap: "0.3rem" } },
      order.map(function (k) {
        return h("span", { key: k }, renderTierBadge(h, k, counts[k] > 1 ? counts[k] : null));
      })
    );
  }

  function tierKey(tier) {
    var t = String(tier || "").toUpperCase();
    if (t === "GOLD") return "EMAS";
    if (t === "SILVER") return "PERAK";
    if (t === "BLUE") return "BIRU";
    if (t === "PLATINUM" || t === "EMAS" || t === "PERAK" || t === "BIRU") return t;
    return "BIRU";
  }

  function renderTierBadge(h, tier, count) {
    var key = tierKey(tier);
    return h(
      "span",
      { className: "phd-tier-badge phd-tier-" + key },
      h("span", { className: "phd-tier-dot", "aria-hidden": "true" }),
      tierLabel(key) + (count != null ? " · " + formatNum(count) : "")
    );
  }

  function renderTierBar(h, counts) {
    var plat = Number(counts.platinum || counts.count_platinum || 0);
    var emas = Number(counts.emas || counts.count_emas || 0);
    var perak = Number(counts.perak || counts.count_perak || 0);
    var biru = Number(counts.biru || counts.count_biru || 0);
    var tot = plat + emas + perak + biru;
    if (tot <= 0) {
      return h("div", { className: "phd-tier-bar" });
    }
    return h(
      "div",
      { className: "phd-tier-bar", title: "Platinum: " + plat + ", Gold: " + emas + ", Silver: " + perak + ", Blue: " + biru },
      plat > 0 ? h("span", { className: "phd-tier-seg-PLATINUM", style: { width: ((plat / tot) * 100).toFixed(2) + "%" } }) : null,
      emas > 0 ? h("span", { className: "phd-tier-seg-EMAS", style: { width: ((emas / tot) * 100).toFixed(2) + "%" } }) : null,
      perak > 0 ? h("span", { className: "phd-tier-seg-PERAK", style: { width: ((perak / tot) * 100).toFixed(2) + "%" } }) : null,
      biru > 0 ? h("span", { className: "phd-tier-seg-BIRU", style: { width: ((biru / tot) * 100).toFixed(2) + "%" } }) : null
    );
  }

  function renderSparkline(h, pts, stroke) {
    var d = pts.map(function (p, i) { return (i === 0 ? "M" : "L") + p[0] + "," + p[1]; }).join(" ");
    var last = pts[pts.length - 1];
    return h(
      "svg",
      { className: "phd-kpi-spark", viewBox: "0 0 72 22", fill: "none", "aria-hidden": "true" },
      h("path", { d: d, stroke: stroke || "#4b6355", strokeWidth: 1.35, strokeLinecap: "round", strokeLinejoin: "round" }),
      h("circle", { cx: last[0], cy: last[1], r: 2.3, fill: stroke || "#035925" })
    );
  }

  function renderKpiIcon(h, kind) {
    var paths = {
      nte: "M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
      kups: "M3 21h18M5 21V7l8-4v18M19 21V11l-6-4",
      kps: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87",
      tier: "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z",
      prod: "M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0"
    };
    return h(
      "span",
      { className: "phd-kpi-icon", "aria-hidden": "true" },
      h(
        "svg",
        { width: 13, height: 13, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" },
        h("path", { d: paths[kind] || paths.kups })
      )
    );
  }

  function computeQuantileBins(values) {
    var pos = values
      .map(function (v) { return Number(v || 0); })
      .filter(function (v) { return v > 0; })
      .sort(function (a, b) { return a - b; });
    if (!pos.length) return [];
    function q(p) {
      return pos[Math.min(pos.length - 1, Math.floor(p * (pos.length - 1)))];
    }
    var raw = [pos[0], q(0.22), q(0.45), q(0.7), q(0.88)];
    var bins = [];
    for (var i = 0; i < raw.length; i++) {
      var val = Math.max(1, Math.round(raw[i]));
      if (!bins.length || val > bins[bins.length - 1]) {
        bins.push(val);
      }
    }
    return bins;
  }

  function getRampColor(val, bins) {
    var v = Number(val || 0);
    if (v <= 0 || !bins.length) return "var(--color-land)";
    var idx = 0;
    while (idx + 1 < bins.length && v >= bins[idx + 1]) idx++;
    var palettes = {
      1: [4],
      2: [2, 5],
      3: [1, 3, 5],
      4: [1, 2, 4, 5],
      5: [1, 2, 3, 4, 5]
    };
    var mapArr = palettes[Math.min(5, bins.length)];
    var step = mapArr[Math.min(mapArr.length - 1, idx)];
    return "var(--color-ramp-" + step + ")";
  }

  function categoryShortLabel(cat) {
    var c = String(cat || "").toUpperCase();
    if (c.indexOf("BUKAN KAYU") !== -1) return "HHBK";
    if (c.indexOf("KAYU") !== -1) return "HHK";
    if (c.indexOf("JASA") !== -1) return "Ekowisata";
    return titleCaseWords(cat);
  }

  var PROV_SHORT_MAP = {
    "aceh": "Aceh",
    "sumatera-utara": "Sumut",
    "sumatera-barat": "Sumbar",
    "riau": "Riau",
    "kepulauan-riau": "Kepri",
    "jambi": "Jambi",
    "sumatera-selatan": "Sumsel",
    "kepulauan-bangka-belitung": "Babel",
    "bengkulu": "Bengkulu",
    "lampung": "Lampung",
    "dki-jakarta": "DKI",
    "jawa-barat": "Jabar",
    "banten": "Banten",
    "jawa-tengah": "Jateng",
    "di-yogyakarta": "DIY",
    "jawa-timur": "Jatim",
    "bali": "Bali",
    "nusa-tenggara-barat": "NTB",
    "nusa-tenggara-timur": "NTT",
    "kalimantan-barat": "Kalbar",
    "kalimantan-tengah": "Kalteng",
    "kalimantan-selatan": "Kalsel",
    "kalimantan-timur": "Kaltim",
    "kalimantan-utara": "Kaltara",
    "sulawesi-utara": "Sulut",
    "gorontalo": "Gorontalo",
    "sulawesi-tengah": "Sulteng",
    "sulawesi-barat": "Sulbar",
    "sulawesi-selatan": "Sulsel",
    "sulawesi-tenggara": "Sultra",
    "maluku": "Maluku",
    "maluku-utara": "Malut",
    "papua": "Papua",
    "papua-barat": "Pabar",
    "papua-barat-daya": "PBD",
    "papua-tengah": "Pateng",
    "papua-pegunungan": "Papeg",
    "papua-selatan": "Pasel"
  };

  function provShortLabel(id, name) {
    if (PROV_SHORT_MAP[id]) return PROV_SHORT_MAP[id];
    var s = String(name || "").trim();
    return s.length <= 7 ? s : s.slice(0, 6);
  }

  function resetScrollContainers() {
    try {
      window.scrollTo(0, 0);
      var nodes = document.querySelectorAll("#root div");
      for (var i = 0; i < nodes.length; i++) {
        if (nodes[i].scrollTop > 0) {
          var oy = window.getComputedStyle(nodes[i]).overflowY;
          if (oy === "auto" || oy === "scroll") {
            nodes[i].scrollTop = 0;
          }
        }
      }
    } catch (_) {}
  }

  /* ============================================================================
   * 1. HALAMAN PETA DATA TERPADU (#/peta)
   * ============================================================================ */
  function PetaTerpaduInner(props) {
    var PHD = window.__PHD__;
    var React = PHD.React;
    var h = React.createElement;
    var SNAP = window.__KUPS_SNAPSHOT__;
    var rootW = props.rootW || 1280;
    var params = props.params || {};
    var isDesktop = rootW >= 1024;

    var initialMetric = params.komoditas
      ? "komoditas"
      : (params.metric || (params.mode === "etalase" ? "etalase" : "nte"));
    var metricState = React.useState(initialMetric);
    var metric = metricState[0];
    var setMetric = metricState[1];

    var kelasState = React.useState("ALL");
    var kelasFilter = kelasState[0];
    var setKelasFilter = kelasState[1];

    var catState = React.useState("ALL");
    var categoryFilter = catState[0];
    var setCategoryFilter = catState[1];

    var selectedState = React.useState(function () {
      return params.prov && PHD.provById[params.prov] ? params.prov : null;
    });
    var selectedSlug = selectedState[0];
    var setSelectedSlug = selectedState[1];

    var hoverState = React.useState(null);
    var hoveredSlug = hoverState[0];
    var setHoveredSlug = hoverState[1];

    var mouseState = React.useState({ x: 240, y: 140 });
    var mousePos = mouseState[0];
    var setMousePos = mouseState[1];

    var overviewState = React.useState(SNAP.overview);
    var overview = overviewState[0];
    var setOverview = overviewState[1];

    var bySlugState = React.useState(SNAP.bySlug);
    var bySlug = bySlugState[0];
    var setBySlug = bySlugState[1];

    var liveStatusState = React.useState("checking");
    var setLiveStatus = liveStatusState[1];

    var komoditasState = React.useState(params.komoditas || "");
    var activeKomoditas = komoditasState[0];
    var setActiveKomoditas = komoditasState[1];

    var commDataState = React.useState(SNAP.commBijiKopi);
    var commData = commDataState[0];
    var setCommData = commDataState[1];

    var rankSearchState = React.useState("");
    var rankSearch = rankSearchState[0];
    var setRankSearch = rankSearchState[1];

    var rankSortState = React.useState("nte");
    var rankSort = rankSortState[0];
    var setRankSort = rankSortState[1];

    var tableTabState = React.useState("provinsi");
    var tableTab = tableTabState[0];
    var setTableTab = tableTabState[1];

    var statsTabState = React.useState("kelas");
    var statsTab = statsTabState[0];
    var setStatsTab = statsTabState[1];

    var showAllProvState = React.useState(false);
    var showAllProv = showAllProvState[0];
    var setShowAllProv = showAllProvState[1];

    var viewState = React.useState({ k: 1, tx: 0, ty: 0 });
    var view = viewState[0];
    var setView = viewState[1];

    var stageRef = React.useRef(null);
    var dragRef = React.useRef(null);

    React.useEffect(function () {
      if (params.prov && PHD.provById[params.prov]) {
        setSelectedSlug(params.prov);
      }
    }, [params.prov]);

    // Live sync overview + GeoJSON map properties from https://kups.ditpps.com
    React.useEffect(function () {
      var cancelled = false;
      Promise.all([fetchKupsApi("/api/overview"), fetchKupsApi("/api/map")])
        .then(function (res) {
          if (cancelled) return;
          if (res[0] && res[0].data && res[0].data.kpi) {
            setOverview(res[0].data);
          }
          if (res[1] && res[1].data && Array.isArray(res[1].data.features)) {
            var nameMap = {};
            PHD.provinces.forEach(function (p) {
              nameMap[p.name.toLowerCase()] = p.id;
            });
            var nextBySlug = Object.assign({}, SNAP.bySlug);
            res[1].data.features.forEach(function (feat) {
              var pr = feat && feat.properties;
              if (!pr || !pr.PROVINSI) return;
              var sl = nameMap[String(pr.PROVINSI).trim().toLowerCase()];
              if (sl) {
                nextBySlug[sl] = Object.assign({}, pr, { slug: sl });
              }
            });
            setBySlug(nextBySlug);
          }
          setLiveStatus("live");
        })
        .catch(function () {
          if (!cancelled) setLiveStatus("snapshot");
        });
      return function () { cancelled = true; };
    }, []);

    // Live commodity distribution fetch whenever activeKomoditas changes
    React.useEffect(function () {
      if (!activeKomoditas) return;
      if (activeKomoditas === "BIJI KOPI" && SNAP.commBijiKopi && !API_CACHE.has("/api/commodities/distribution?komoditas=BIJI%20KOPI")) {
        setCommData(SNAP.commBijiKopi);
      }
      var ctrl = new AbortController();
      fetchKupsApi("/api/commodities/distribution?komoditas=" + encodeURIComponent(activeKomoditas), ctrl.signal)
        .then(function (res) {
          if (res && res.data && res.data.provinces) {
            setCommData(res.data);
            setLiveStatus("live");
          }
        })
        .catch(function () {});
      return function () { ctrl.abort(); };
    }, [activeKomoditas]);

    // Auto-focus map view when selectedSlug changes
    React.useEffect(function () {
      if (!selectedSlug || !PHD.provById[selectedSlug]) {
        setView({ k: 1, tx: 0, ty: 0 });
        return;
      }
      var bb = PHD.provById[selectedSlug].bbox;
      var w = Math.max(bb[2] - bb[0], 18);
      var ht = Math.max(bb[3] - bb[1], 18);
      var availW = isDesktop ? 640 : 940;
      var k = Math.max(1.35, Math.min(4.2, Math.min((availW * 0.58) / w, (360 * 0.52) / ht)));
      var cx = (bb[0] + bb[2]) / 2;
      var cy = (bb[1] + bb[3]) / 2;
      setView({
        k: k,
        tx: availW / 2 - k * cx,
        ty: 185 - k * cy
      });
    }, [selectedSlug, isDesktop]);

    // Build commodity distribution lookup by slug
    var commBySlug = React.useMemo(function () {
      var map = {};
      if (!commData || !Array.isArray(commData.provinces)) return map;
      commData.provinces.forEach(function (row) {
        var key = String(row.normalized_name || row.provinsi || "").trim().toUpperCase();
        var sl = SNAP.dbToSlug[key];
        if (sl) map[sl] = row;
      });
      return map;
    }, [commData]);

    // Compute per-province active metric value (unifying GoKUPS + 295 Produk Etalase, excluding Karbon)
    var metricValues = React.useMemo(function () {
      var vals = {};
      PHD.provinces.forEach(function (p) {
        var d = bySlug[p.id] || {};
        var curated = (PHD.curatedByProv && PHD.curatedByProv[p.id]) || { count: 0 };
        var val = 0;
        if (activeKomoditas) {
          var cr = commBySlug[p.id];
          val = cr ? Number(cr.total_nilai || 0) : 0;
        } else if (kelasFilter !== "ALL") {
          if (kelasFilter === "PLATINUM") val = Number(d.count_platinum || 0);
          else if (kelasFilter === "EMAS") val = Number(d.count_emas || 0);
          else if (kelasFilter === "PERAK") val = Number(d.count_perak || 0);
          else if (kelasFilter === "BIRU") val = Number(d.count_biru || 0);
        } else if (metric === "etalase") {
          val = Number(curated.count || 0);
        } else if (metric === "kups") {
          val = Number(d.total_kups || 0);
        } else if (metric === "gold_plat") {
          val = Number(d.count_emas || 0) + Number(d.count_platinum || 0);
        } else {
          if (categoryFilter === "ALL") {
            val = Number(d.total_nilai_ekonomi || 0);
          } else {
            var tops = (d.top_commodities || []).filter(function (c) {
              return !isCarbonText(c.komoditas) && String(c.kategori || "").toUpperCase() === categoryFilter;
            });
            val = tops.reduce(function (acc, c) { return acc + Number(c.total_nilai || 0); }, 0);
          }
        }
        vals[p.id] = val;
      });
      return vals;
    }, [bySlug, metric, kelasFilter, categoryFilter, activeKomoditas, commBySlug]);

    var bins = React.useMemo(function () {
      return computeQuantileBins(Object.values(metricValues));
    }, [metricValues]);

    var topCommodityOptions = React.useMemo(function () {
      var list = (SNAP.commBijiKopi && SNAP.commBijiKopi.top_commodities) || overview.topCommodities || [];
      return list.filter(function (c) { return !isCarbonText(c.komoditas); });
    }, [overview]);

    var categoriesSummary = React.useMemo(function () {
      var cats = (SNAP.commBijiKopi && SNAP.commBijiKopi.categories) || [];
      return cats.filter(function (c) { return !isCarbonText(c.kategori_komoditas); });
    }, []);

    // Top 10 well-spaced glowing circular hotspot pins on the full-screen map
    var hotspotItems = React.useMemo(function () {
      if (rootW < 720) return [];
      var candidates = PHD.provinces
        .map(function (p) {
          var d = bySlug[p.id] || {};
          var val = metricValues[p.id] || 0;
          var topComm = ((d.top_commodities || []).filter(function (c) { return !isCarbonText(c.komoditas); })[0]);
          var curated = (PHD.curatedByProv && PHD.curatedByProv[p.id]) || { count: 0 };
          var tone = "emerald";
          if (metric === "etalase") tone = curated.count >= 12 ? "emerald" : "teal";
          else if (Number(d.count_platinum || 0) >= 8) tone = "emerald";
          else if (Number(d.count_emas || 0) >= 50) tone = "gold";
          else tone = "teal";
          return {
            id: p.id,
            name: p.name,
            ax: p.anchor[0],
            ay: p.anchor[1],
            val: val,
            tone: tone,
            topLabel: activeKomoditas ? titleCaseWords(activeKomoditas) : (topComm ? titleCaseWords(topComm.komoditas) : p.name)
          };
        })
        .filter(function (x) { return x.val > 0; })
        .sort(function (a, b) { return b.val - a.val; });

      var picked = [];
      for (var i = 0; i < candidates.length && picked.length < 10; i++) {
        var cand = candidates[i];
        var tooClose = picked.some(function (ex) {
          return Math.abs(ex.ax - cand.ax) < 82 && Math.abs(ex.ay - cand.ay) < 42;
        });
        if (!tooClose) picked.push(cand);
      }
      return picked;
    }, [bySlug, metricValues, metric, activeKomoditas, rootW]);

    var totalGoldPlat = React.useMemo(function () {
      var tds = overview.tierDistribution || [];
      var sum = 0;
      tds.forEach(function (t) {
        if (t.kelas === "PLATINUM" || t.kelas === "EMAS") sum += Number(t.count || 0);
      });
      return sum || 1791;
    }, [overview]);

    var filteredProducts = React.useMemo(function () {
      var all = PHD.products || [];
      var q = rankSearch.trim().toLowerCase();
      var list = selectedSlug
        ? all.filter(function (p) { return p.prov === selectedSlug; })
        : all.slice();
      if (kelasFilter !== "ALL") {
        var targetK = kelasFilter === "EMAS" ? "gold" : kelasFilter === "PERAK" ? "silver" : kelasFilter === "BIRU" ? "blue" : "platinum";
        list = list.filter(function (p) { return String(p.kelas || "").toLowerCase() === targetK; });
      }
      if (q) {
        list = list.filter(function (p) {
          return String(p.name || "").toLowerCase().indexOf(q) !== -1 ||
            String(p.kupsName || "").toLowerCase().indexOf(q) !== -1 ||
            String(p.komoditas || "").toLowerCase().indexOf(q) !== -1;
        });
      }
      var rank = { platinum: 4, gold: 3, silver: 2, blue: 1 };
      return list.sort(function (a, b) {
        return (rank[String(b.kelas || "").toLowerCase()] || 0) - (rank[String(a.kelas || "").toLowerCase()] || 0);
      });
    }, [selectedSlug, kelasFilter, rankSearch]);

    var rankingRows = React.useMemo(function () {
      var q = rankSearch.trim().toLowerCase();
      return PHD.provinces
        .map(function (p) {
          var d = bySlug[p.id] || {};
          var curated = (PHD.curatedByProv && PHD.curatedByProv[p.id]) || { count: 0, kupsCount: 0 };
          var topC = ((d.top_commodities || []).filter(function (c) { return !isCarbonText(c.komoditas); })[0]);
          var nte = activeKomoditas
            ? Number((commBySlug[p.id] && commBySlug[p.id].total_nilai) || 0)
            : Number(d.total_nilai_ekonomi || 0);
          var domTier = Number(d.count_platinum || 0) >= 8 ? "PLATINUM" : (Number(d.count_emas || 0) >= 30 ? "EMAS" : (Number(d.count_perak || 0) >= 50 ? "PERAK" : "BIRU"));
          return {
            slug: p.id,
            name: p.name,
            dbProv: d.db_provinsi || "",
            nte: nte,
            totalKups: Number(d.total_kups || 0),
            goldPlat: Number(d.count_platinum || 0) + Number(d.count_emas || 0),
            platinum: Number(d.count_platinum || 0),
            emas: Number(d.count_emas || 0),
            perak: Number(d.count_perak || 0),
            biru: Number(d.count_biru || 0),
            domTier: domTier,
            komoditasCount: Number(d.total_komoditas || 0),
            topComm: topC ? titleCaseWords(topC.komoditas) : "-",
            curatedCount: Number(curated.count || 0)
          };
        })
        .filter(function (r) {
          if (kelasFilter === "PLATINUM" && r.platinum <= 0) return false;
          if (kelasFilter === "EMAS" && r.emas <= 0) return false;
          if (kelasFilter === "PERAK" && r.perak <= 0) return false;
          if (kelasFilter === "BIRU" && r.biru <= 0) return false;
          if (!q) return true;
          return r.name.toLowerCase().indexOf(q) !== -1 || r.topComm.toLowerCase().indexOf(q) !== -1;
        })
        .sort(function (a, b) {
          if (rankSort === "kups") return b.totalKups - a.totalKups || b.nte - a.nte;
          if (rankSort === "gold_plat") return b.goldPlat - a.goldPlat || b.nte - a.nte;
          if (rankSort === "etalase") return b.curatedCount - a.curatedCount || b.nte - a.nte;
          return b.nte - a.nte || b.totalKups - a.totalKups;
        });
    }, [bySlug, rankSearch, rankSort, activeKomoditas, commBySlug, kelasFilter]);

    function formatMetricShort(val) {
      if (kelasFilter !== "ALL") return formatNum(val) + " KUPS";
      if (metric === "etalase" && !activeKomoditas) return formatNum(val) + " produk";
      if ((metric === "kups" || metric === "gold_plat") && !activeKomoditas) return formatNum(val) + " KUPS";
      return formatRpShort(val);
    }

    function zoomBy(factor) {
      setView(function (prev) {
        var nk = Math.max(1, Math.min(6, prev.k * factor));
        if (nk <= 1.02) return { k: 1, tx: 0, ty: 0 };
        var cx = 500;
        var cy = 185;
        var wx = (cx - prev.tx) / prev.k;
        var wy = (cy - prev.ty) / prev.k;
        return { k: nk, tx: cx - nk * wx, ty: cy - nk * wy };
      });
    }

    function resetAllFilters() {
      setMetric("nte");
      setKelasFilter("ALL");
      setCategoryFilter("ALL");
      setActiveKomoditas("");
      setSelectedSlug(null);
      setView({ k: 1, tx: 0, ty: 0 });
    }

    function resetMap() {
      if (selectedSlug) setSelectedSlug(null);
      else setView({ k: 1, tx: 0, ty: 0 });
    }

    function onStagePointerDown(e) {
      if (e.button !== 0 || view.k <= 1.02) return;
      dragRef.current = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty, moved: false };
    }

    function onStagePointerMove(e) {
      var el = stageRef.current;
      if (!el) return;
      var rect = el.getBoundingClientRect();
      setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top, w: rect.width, h: rect.height });
      var drg = dragRef.current;
      if (!drg) return;
      var dx = e.clientX - drg.x;
      var dy = e.clientY - drg.y;
      if (!drg.moved && Math.hypot(dx, dy) > 4) drg.moved = true;
      if (drg.moved) {
        var scale = rect.width > 0 ? rect.width / 1000 : 1;
        setView(function (prev) {
          return { k: prev.k, tx: drg.tx + dx / scale, ty: drg.ty + dy / scale };
        });
      }
    }

    function onStagePointerUp() {
      if (dragRef.current && dragRef.current.moved) {
        setTimeout(function () { dragRef.current = null; }, 30);
      } else {
        dragRef.current = null;
      }
    }

    var selectedProv = selectedSlug ? PHD.provById[selectedSlug] : null;
    var selectedData = selectedSlug ? (bySlug[selectedSlug] || {}) : null;
    var selectedCurated = selectedSlug && PHD.curatedByProv ? (PHD.curatedByProv[selectedSlug] || { count: 0, kupsCount: 0 }) : null;

    var hoveredProv = hoveredSlug && hoveredSlug !== selectedSlug ? PHD.provById[hoveredSlug] : null;
    var hoveredData = hoveredProv ? (bySlug[hoveredSlug] || {}) : null;

    // Render Selected Province Floating Card (Matching Mockup Card)
    function renderSelectedPanel() {
      if (!selectedProv || !selectedData) return null;
      var tops = (selectedData.top_commodities || []).filter(function (c) { return !isCarbonText(c.komoditas); });
      var dbProv = selectedData.db_provinsi || "";
      var goldPlatCount = Number(selectedData.count_platinum || 0) + Number(selectedData.count_emas || 0);
      return h(
        "div",
        { style: { display: "flex", flexDirection: "column", height: "100%", padding: "1rem 1.1rem", gap: "0.75rem", overflowY: "auto" } },
        h(
          "div",
          { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" } },
          h(
            "span",
            {
              style: {
                display: "inline-flex",
                alignItems: "center",
                padding: "0.18rem 0.6rem",
                borderRadius: "999px",
                background: "#e7f3eb",
                color: "var(--color-primary)",
                fontSize: "0.7rem",
                fontWeight: 600
              }
            },
            selectedCurated && selectedCurated.count > 0 ? "Terkurasi Etalase & GoKUPS" : "Data GoKUPS Aktif"
          ),
          h(
            "button",
            {
              type: "button",
              "aria-label": "Tutup panel provinsi",
              onClick: function () { setSelectedSlug(null); },
              style: {
                border: "1px solid var(--border)",
                background: "#ffffff",
                borderRadius: "999px",
                width: "1.65rem",
                height: "1.65rem",
                display: "grid",
                placeItems: "center",
                cursor: "pointer",
                fontSize: "0.82rem",
                color: "var(--muted-foreground)"
              }
            },
            "x"
          )
        ),
        h(
          "div",
          null,
          h("h3", { style: { margin: 0, fontSize: "1.12rem", fontWeight: 700, color: "var(--foreground)" } }, selectedProv.name),
          h(
            "div",
            { style: { marginTop: "0.12rem", fontSize: "0.76rem", color: "var(--muted-foreground)" } },
            formatNum(selectedData.total_kups) + " Unit KUPS · " + formatNum(selectedData.total_komoditas) + " Komoditas"
          )
        ),
        h(
          "div",
          null,
          h(
            "div",
            { style: { fontFamily: "var(--font-display)", fontSize: "1.5rem", fontWeight: 700, color: "var(--foreground)", lineHeight: 1.1, fontVariantNumeric: "tabular-nums" } },
            metric === "etalase"
              ? formatNum(selectedCurated.count) + " Produk"
              : formatRpShort(selectedData.total_nilai_ekonomi)
          ),
          h(
            "div",
            { style: { fontSize: "0.72rem", color: "var(--muted-foreground)", marginTop: "0.12rem" } },
            metric === "etalase" ? "Produk Etalase Terkurasi" : "Nilai Transaksi Ekonomi (NTE)"
          )
        ),
        h(
          "div",
          { style: { display: "flex", flexDirection: "column", gap: "0.28rem", fontSize: "0.76rem", color: "var(--muted-foreground)", paddingTop: "0.35rem", borderTop: "1px solid color-mix(in oklab, var(--border) 65%, transparent)" } },
          h("div", null, h("strong", { style: { color: "var(--foreground)" } }, "Komoditas: "), tops.length ? tops.slice(0, 3).map(function (c) { return titleCaseWords(c.komoditas); }).join(", ") : "-"),
          h("div", null, h("strong", { style: { color: "var(--foreground)" } }, "Kelas: "), formatNum(selectedData.count_platinum) + " Platinum · " + formatNum(selectedData.count_emas) + " Gold (" + formatNum(goldPlatCount) + ")"),
          h("div", null, h("strong", { style: { color: "var(--foreground)" } }, "Etalase: "), formatNum(selectedCurated.count) + " Produk Kurasi")
        ),
        renderTierBar(h, selectedData),
        h(
          "div",
          { style: { display: "flex", flexDirection: "column", gap: "0.4rem", marginTop: "0.15rem" } },
          dbProv
            ? h(
                "button",
                {
                  type: "button",
                  className: "phd-btn phd-btn-primary",
                  style: { width: "100%", justifyContent: "center" },
                  onClick: function () { PHD.go("#/direktori?prov=" + encodeURIComponent(dbProv)); }
                },
                "Lihat Detail KUPS"
              )
            : null,
          h(
            "div",
            { style: { display: "flex", gap: "0.4rem" } },
            selectedCurated && selectedCurated.count > 0
              ? h(
                  "button",
                  {
                    type: "button",
                    className: "phd-btn",
                    style: { flex: 1, justifyContent: "center" },
                    onClick: function () { PHD.go("#/katalog?prov=" + encodeURIComponent(selectedProv.id)); }
                  },
                  "Etalase (" + formatNum(selectedCurated.count) + ")"
                )
              : null,
            dbProv
              ? h(
                  "button",
                  {
                    type: "button",
                    className: "phd-btn",
                    style: { flex: 1, justifyContent: "center" },
                    onClick: function () { PHD.go("#/progres?prov=" + encodeURIComponent(dbProv)); }
                  },
                  "Progres Kelas"
                )
              : null
          )
        )
      );
    }

    var kpi = overview.kpi || SNAP.overview.kpi;
    var tierCounts = { PLATINUM: 0, EMAS: 0, PERAK: 0, BIRU: 0 };
    (overview.tierDistribution || (SNAP.overview && SNAP.overview.tierDistribution) || []).forEach(function (t) {
      var k = String(t.kelas || "").toUpperCase();
      if (tierCounts[k] !== undefined) tierCounts[k] = Number(t.count || 0);
    });
    if (!tierCounts.PLATINUM && !tierCounts.EMAS) {
      tierCounts = { PLATINUM: 143, EMAS: 1648, PERAK: 6469, BIRU: 8562 };
    }

    var stageHeight = Math.round(Math.max(460, Math.min(600, (rootW / 1000) * 400 + 70)));
    var lonLines = [100, 105, 110, 115, 120, 125, 130, 135, 140];
    var latLines = [5, -5, -10];
    var visibleRankingRows = showAllProv || rankSearch.trim() ? rankingRows : rankingRows.slice(0, 6);
    var catTotalNte = categoriesSummary.reduce(function (acc, c) { return acc + Number(c.total_nilai || 0); }, 0) || 1;
    var catColors = ["#035925", "#2d8a4e", "#6ec485", "#94a3b8"];
    var hasActiveFilter = metric !== "nte" || kelasFilter !== "ALL" || categoryFilter !== "ALL" || !!activeKomoditas || !!selectedSlug;

    return h(
      "div",
      { className: "phd-shell is-unified" },
      /* 1. UNIFIED FULL-SCREEN MAP SECTION (MERGED PETA ETALASE + DATA KUPS) */
      h(
        "section",
        { className: "phd-map-hero is-unified", id: "peta", "aria-label": "Peta Sebaran KUPS dan Etalase Produk" },
        h(
          "div",
          {
            ref: stageRef,
            className: "phd-map-stage is-unified",
            style: { height: stageHeight + "px", cursor: view.k > 1.02 ? "grab" : "default" },
            onPointerDown: onStagePointerDown,
            onPointerMove: onStagePointerMove,
            onPointerUp: onStagePointerUp,
            onPointerLeave: function () { setHoveredSlug(null); onStagePointerUp(); }
          },
          /* Floating Overlay Top Bar (Title Pill + Dropdown Filter Pills inside Map) */
          h(
            "div",
            { className: "phd-map-float-top", onPointerDown: function (e) { e.stopPropagation(); } },
            h(
              "div",
              { className: "phd-float-title-pill" },
              h("h1", null, "Sebaran KUPS & Nilai Transaksi (NTE)"),
              h(
                "button",
                {
                  type: "button",
                  className: "phd-float-icon-btn",
                  title: hasActiveFilter ? "Reset semua filter" : "Filter peta aktif",
                  "aria-label": "Reset filter peta",
                  onClick: resetAllFilters
                },
                h(
                  "svg",
                  { width: 14, height: 14, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" },
                  h("line", { x1: 4, y1: 6, x2: 20, y2: 6 }),
                  h("line", { x1: 4, y1: 12, x2: 20, y2: 12 }),
                  h("line", { x1: 4, y1: 18, x2: 20, y2: 18 }),
                  h("circle", { cx: 9, cy: 6, r: 2, fill: "currentColor" }),
                  h("circle", { cx: 15, cy: 12, r: 2, fill: "currentColor" }),
                  h("circle", { cx: 11, cy: 18, r: 2, fill: "currentColor" })
                )
              )
            ),
            h(
              "div",
              { className: "phd-float-filters", role: "group", "aria-label": "Filter peta terpadu" },
              h(
                "select",
                {
                  className: "phd-float-select",
                  "aria-label": "Metrik peta",
                  value: metric,
                  onChange: function (e) {
                    setMetric(e.target.value);
                    setActiveKomoditas("");
                    if (e.target.value === "etalase") setRankSort("etalase");
                    else if (e.target.value === "kups") setRankSort("kups");
                    else if (e.target.value === "gold_plat") setRankSort("gold_plat");
                    else setRankSort("nte");
                  }
                },
                h("option", { value: "nte" }, "Metrik: NTE (Rupiah)"),
                h("option", { value: "kups" }, "Metrik: Jumlah KUPS"),
                h("option", { value: "gold_plat" }, "Metrik: Gold & Platinum"),
                h("option", { value: "etalase" }, "Metrik: Produk Etalase (295)")
              ),
              h(
                "select",
                {
                  className: "phd-float-select",
                  "aria-label": "Filter kelas KUPS",
                  value: kelasFilter,
                  onChange: function (e) { setKelasFilter(e.target.value); }
                },
                h("option", { value: "ALL" }, "Kelas: Semua Kelas"),
                h("option", { value: "PLATINUM" }, "Kelas: Platinum"),
                h("option", { value: "EMAS" }, "Kelas: Gold"),
                h("option", { value: "PERAK" }, "Kelas: Silver"),
                h("option", { value: "BIRU" }, "Kelas: Blue")
              ),
              h(
                "select",
                {
                  className: "phd-float-select",
                  "aria-label": "Filter komoditas",
                  value: activeKomoditas,
                  onChange: function (e) {
                    var v = e.target.value;
                    setActiveKomoditas(v);
                    if (v) setKelasFilter("ALL");
                  }
                },
                h("option", { value: "" }, "Komoditas: Semua"),
                topCommodityOptions.slice(0, 30).map(function (c) {
                  return h("option", { key: c.komoditas, value: c.komoditas }, titleCaseWords(c.komoditas));
                })
              ),
              h(
                "select",
                {
                  className: "phd-float-select",
                  "aria-label": "Filter wilayah provinsi",
                  value: selectedSlug || "",
                  onChange: function (e) { setSelectedSlug(e.target.value || null); }
                },
                h("option", { value: "" }, "Wilayah: Nasional"),
                PHD.provinces
                  .slice()
                  .sort(function (a, b) { return a.name.localeCompare(b.name, "id"); })
                  .map(function (p) {
                    return h("option", { key: p.id, value: p.id }, p.name);
                  })
              ),
              h(
                "select",
                {
                  className: "phd-float-select",
                  "aria-label": "Filter sektor",
                  value: categoryFilter,
                  onChange: function (e) {
                    setCategoryFilter(e.target.value);
                    setActiveKomoditas("");
                  }
                },
                h("option", { value: "ALL" }, "Sektor: Semua"),
                h("option", { value: "HHBK" }, "Sektor: HHBK"),
                h("option", { value: "HHK" }, "Sektor: HHK"),
                h("option", { value: "JASA LINGKUNGAN" }, "Sektor: Jasa Lingkungan")
              )
            )
          ),
          /* Interactive Full-Screen SVG Map */
          h(
            "svg",
            {
              viewBox: "0 -54 1000 476",
              preserveAspectRatio: "xMidYMid meet",
              style: { width: "100%", height: "100%", display: "block" },
              role: "img",
              "aria-label": "Peta interaktif 38 provinsi Perhutanan Sosial Indonesia"
            },
            h(
              "g",
              {
                transform: "translate(" + view.tx.toFixed(2) + " " + view.ty.toFixed(2) + ") scale(" + view.k.toFixed(3) + ")",
                style: { transition: dragRef.current ? "none" : "transform 420ms cubic-bezier(0.32, 0.72, 0, 1)" }
              },
              h("rect", {
                x: -1000,
                y: -400,
                width: 3000,
                height: 1200,
                fill: "transparent",
                onClick: function () {
                  if (!dragRef.current && selectedSlug) setSelectedSlug(null);
                }
              }),
              /* Graticules */
              h(
                "g",
                { "aria-hidden": "true", pointerEvents: "none", opacity: 0.55 },
                lonLines.map(function (lon) {
                  var x = PHD.lonToX(lon);
                  return h("line", { key: "lon-" + lon, x1: x, x2: x, y1: -80, y2: 460, stroke: "rgba(18, 72, 48, 0.1)", strokeWidth: 1, vectorEffect: "non-scaling-stroke" });
                }),
                latLines.map(function (lat) {
                  var y = PHD.latToY(lat);
                  return h("line", { key: "lat-" + lat, x1: -60, x2: 1060, y1: y, y2: y, stroke: "rgba(18, 72, 48, 0.1)", strokeWidth: 1, vectorEffect: "non-scaling-stroke" });
                }),
                h("line", { x1: -60, x2: 1060, y1: PHD.latToY(0), y2: PHD.latToY(0), stroke: "rgba(18, 72, 48, 0.22)", strokeWidth: 1, strokeDasharray: "5 5", vectorEffect: "non-scaling-stroke" })
              ),
              /* 38 Province Paths */
              PHD.provinces.map(function (prov) {
                var fill = getRampColor(metricValues[prov.id], bins);
                var dimmed = selectedSlug && selectedSlug !== prov.id;
                return h("path", {
                  key: prov.id,
                  d: prov.d,
                  "data-prov": prov.id,
                  style: {
                    fill: fill,
                    opacity: dimmed ? 0.48 : 1,
                    cursor: "pointer",
                    transition: "fill 320ms ease, opacity 240ms ease"
                  },
                  stroke: "rgba(255, 255, 255, 0.72)",
                  strokeWidth: 0.9,
                  strokeLinejoin: "round",
                  vectorEffect: "non-scaling-stroke",
                  onPointerEnter: function () { setHoveredSlug(prov.id); },
                  onClick: function (e) {
                    e.stopPropagation();
                    if (dragRef.current && dragRef.current.moved) return;
                    setSelectedSlug(selectedSlug === prov.id ? null : prov.id);
                  }
                });
              }),
              /* Signal highlight halo for hovered / selected province */
              [selectedSlug ? PHD.provById[selectedSlug] : null, hoveredProv].filter(Boolean).map(function (lit) {
                return h(
                  "g",
                  { key: "lit-" + lit.id, pointerEvents: "none" },
                  h("path", {
                    d: lit.d,
                    fill: "none",
                    stroke: "var(--color-signal)",
                    strokeOpacity: 0.85,
                    strokeWidth: 6,
                    strokeLinejoin: "round",
                    vectorEffect: "non-scaling-stroke"
                  }),
                  h("path", {
                    d: lit.d,
                    style: { fill: getRampColor(metricValues[lit.id], bins) },
                    stroke: "var(--color-primary)",
                    strokeWidth: 1.6,
                    strokeLinejoin: "round",
                    vectorEffect: "non-scaling-stroke"
                  })
                );
              })
            )
          ),
          /* Glowing Circular Hotspot Pins (Matching Mockup Map Markers) */
          view.k <= 1.15
            ? h(
                "div",
                { style: { position: "absolute", inset: 0, pointerEvents: "none", zIndex: 16 } },
                hotspotItems.map(function (item) {
                  var leftPct = (item.ax / 1000) * 100;
                  var topPct = ((item.ay + 54) / 476) * 100;
                  if (isDesktop && selectedSlug && leftPct > 64) return null;
                  return h(
                    "button",
                    {
                      key: item.id,
                      type: "button",
                      className: "phd-hotspot is-" + item.tone + (selectedSlug === item.id ? " is-selected" : ""),
                      style: { left: leftPct.toFixed(2) + "%", top: topPct.toFixed(2) + "%" },
                      onPointerEnter: function () { setHoveredSlug(item.id); },
                      onPointerLeave: function () { setHoveredSlug(null); },
                      onClick: function (e) {
                        e.stopPropagation();
                        setSelectedSlug(selectedSlug === item.id ? null : item.id);
                      }
                    },
                    h(
                      "span",
                      { className: "phd-hotspot-ring", "aria-hidden": "true" },
                      h(
                        "span",
                        { className: "phd-hotspot-core" },
                        h(
                          "svg",
                          { width: 12, height: 12, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.3, strokeLinecap: "round", strokeLinejoin: "round" },
                          h("path", { d: "M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" }),
                          h("path", { d: "M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" })
                        )
                      )
                    ),
                    h("span", { className: "phd-hotspot-lbl" }, item.topLabel + " · " + formatMetricShort(item.val))
                  );
                })
              )
            : null,
          /* Reset Pill when zoomed or selected */
          (view.k > 1.05 || selectedSlug)
            ? h(
                "button",
                {
                  type: "button",
                  className: "phd-btn",
                  style: { position: "absolute", top: "4.8rem", left: "1.5rem", zIndex: 32, background: "rgba(255,255,255,0.94)", boxShadow: "0 6px 16px rgba(0,0,0,0.08)" },
                  onClick: resetMap
                },
                "Seluruh Indonesia"
              )
            : null,
          /* Floating Right-edge Vertical Zoom Rail */
          h(
            "div",
            {
              className: "phd-map-zoom is-rail",
              onPointerDown: function (e) { e.stopPropagation(); }
            },
            h("button", { type: "button", "aria-label": "Perbesar peta", onClick: function () { zoomBy(1.5); } }, "+"),
            h("button", { type: "button", "aria-label": "Perkecil peta", onClick: function () { zoomBy(1 / 1.5); } }, "-"),
            h("button", { type: "button", "aria-label": "Reset tampilan peta", onClick: resetMap, style: { fontSize: "0.72rem" } }, "1:1")
          ),
          /* Compact Floating Scale Legend Pill (Bottom-left above KPI Dock) */
          h(
            "div",
            { className: "phd-map-legend-float is-unified", onPointerDown: function (e) { e.stopPropagation(); } },
            h(
              "span",
              { style: { display: "inline-flex", alignItems: "center", gap: "0.28rem" } },
              h("span", { className: "phd-ramp-swatch", style: { background: "var(--color-land)" } }),
              "0"
            ),
            bins.map(function (b, idx) {
              var next = bins[idx + 1];
              var lbl = next ? formatMetricShort(b) : ">= " + formatMetricShort(b);
              return h(
                "span",
                { key: idx, style: { display: "inline-flex", alignItems: "center", gap: "0.28rem", fontVariantNumeric: "tabular-nums" } },
                h("span", { className: "phd-ramp-swatch", style: { background: getRampColor(b, bins) } }),
                lbl
              );
            })
          ),
          /* Cursor-following Hover Card */
          hoveredProv && hoveredData
            ? (function () {
                var boxW = 268;
                var maxW = (mousePos.w || 960) - (isDesktop && selectedProv ? 390 : 16);
                var left = mousePos.x + 18 + boxW > maxW ? Math.max(12, mousePos.x - boxW - 14) : mousePos.x + 18;
                var top = Math.max(76, Math.min((mousePos.h || stageHeight) - 180, mousePos.y - 24));
                var hTops = (hoveredData.top_commodities || []).filter(function (c) { return !isCarbonText(c.komoditas); });
                var hCurated = (PHD.curatedByProv && PHD.curatedByProv[hoveredProv.id]) || { count: 0 };
                return h(
                  "div",
                  { className: "phd-map-hover", style: { left: left + "px", top: top + "px" } },
                  h(
                    "div",
                    { style: { display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "0.5rem" } },
                    h("strong", { style: { fontSize: "0.94rem" } }, hoveredProv.name),
                    h("span", { style: { fontSize: "0.8rem", fontWeight: 700, color: "var(--color-primary)" } }, formatMetricShort(metricValues[hoveredProv.id]))
                  ),
                  h(
                    "div",
                    { style: { marginTop: "0.3rem", fontSize: "0.75rem", color: "var(--muted-foreground)", display: "flex", justifyContent: "space-between" } },
                    h("span", null, formatNum(hoveredData.total_kups) + " KUPS"),
                    h("span", null, formatNum(hCurated.count) + " produk etalase")
                  ),
                  h("div", { style: { marginTop: "0.4rem" } }, renderTierBar(h, hoveredData)),
                  hTops.length > 0
                    ? h(
                        "div",
                        { style: { marginTop: "0.45rem", paddingTop: "0.4rem", borderTop: "1px solid var(--border)", fontSize: "0.73rem", color: "var(--muted-foreground)" } },
                        h("strong", { style: { color: "var(--foreground)" } }, hTops.slice(0, 3).map(function (c) { return titleCaseWords(c.komoditas); }).join(", "))
                      )
                    : null
                );
              })()
            : null,
          /* Desktop Floating Detail Card inside Map */
          isDesktop && selectedProv ? h("aside", { className: "phd-map-panel-desktop is-unified" }, renderSelectedPanel()) : null
        ),
        /* Mobile Inline Selected Province Panel */
        !isDesktop && selectedProv ? h("div", { className: "phd-map-panel-mobile" }, renderSelectedPanel()) : null
      ),

      /* 2. FLOATING 6-CARD KPI DOCK + BOTTOM SPLIT DASHBOARD */
      h(
        "main",
        { className: "phd-container-wide" },
        h(
          "section",
          { className: "phd-kpi-dock", "aria-label": "Ringkasan KPI Nasional" },
          [
            {
              val: formatNum(kpi.total_kups),
              lbl: "Total KUPS",
              pts: [[2, 16], [16, 13], [30, 14], [44, 9], [58, 10], [70, 5]],
              color: "#035925"
            },
            {
              val: formatRpShort(kpi.total_nilai_ekonomi),
              lbl: "Nilai Transaksi (NTE)",
              pts: [[2, 17], [16, 15], [30, 12], [44, 11], [58, 7], [70, 4]],
              color: "#035925"
            },
            {
              val: formatNum(kpi.total_kps),
              lbl: "Lembaga SK",
              pts: [[2, 14], [16, 11], [30, 14], [44, 9], [58, 11], [70, 6]],
              color: "#2d8a4e"
            },
            {
              val: formatNum(PHD.catalog ? PHD.catalog.count : 295),
              lbl: "Produk Etalase Kurasi",
              pts: [[2, 16], [16, 14], [30, 11], [44, 12], [58, 7], [70, 5]],
              color: "#035925"
            },
            {
              val: formatNum(totalGoldPlat),
              lbl: "KUPS Gold & Platinum",
              pts: [[2, 18], [16, 15], [30, 13], [44, 9], [58, 6], [70, 4]],
              color: "#b8860b"
            },
            {
              val: formatNum(kpi.total_komoditas || 170),
              lbl: "Komoditas Aktif",
              pts: [[2, 15], [16, 13], [30, 12], [44, 10], [58, 8], [70, 6]],
              color: "#0f766e"
            }
          ].map(function (item) {
            return h(
              "div",
              { key: item.lbl, className: "phd-kpi-card" },
              h(
                "div",
                { className: "phd-kpi-card-row" },
                h("div", { className: "phd-kpi-card-val" }, item.val),
                renderSparkline(h, item.pts, item.color)
              ),
              h("div", { className: "phd-kpi-card-lbl" }, item.lbl)
            );
          })
        ),

        /* 3. BOTTOM SPLIT: DAFTAR PROVINSI & ETALASE (65%) + DISTRIBUSI KELAS KUPS (35%) */
        h(
          "section",
          { className: "phd-split-grid" },
          /* LEFT: Clean Table / Etalase Switcher */
          h(
            "div",
            { className: "phd-surface-card" },
            h(
              "div",
              { className: "phd-panel-head" },
              h(
                "div",
                { style: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.75rem" } },
                h("h2", { className: "phd-panel-title" }, "Daftar ", h("strong", null, "KUPS & Etalase")),
                h(
                  "div",
                  { className: "phd-seg-group", role: "tablist", "aria-label": "Mode daftar" },
                  h(
                    "button",
                    {
                      type: "button",
                      role: "tab",
                      "aria-selected": tableTab === "provinsi",
                      className: "phd-seg-btn" + (tableTab === "provinsi" ? " is-active" : ""),
                      onClick: function () { setTableTab("provinsi"); }
                    },
                    "Provinsi (" + rankingRows.length + ")"
                  ),
                  h(
                    "button",
                    {
                      type: "button",
                      role: "tab",
                      "aria-selected": tableTab === "etalase",
                      className: "phd-seg-btn" + (tableTab === "etalase" ? " is-active" : ""),
                      onClick: function () { setTableTab("etalase"); }
                    },
                    "Produk Etalase (" + filteredProducts.length + ")"
                  )
                )
              ),
              h(
                "div",
                { style: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.45rem" } },
                h("input", {
                  type: "search",
                  className: "phd-input",
                  style: { width: "178px" },
                  placeholder: tableTab === "provinsi" ? "Cari provinsi..." : "Cari produk / KUPS...",
                  value: rankSearch,
                  onChange: function (e) { setRankSearch(e.target.value); }
                }),
                tableTab === "provinsi"
                  ? h(
                      "select",
                      {
                        className: "phd-select",
                        "aria-label": "Urutkan provinsi",
                        value: rankSort,
                        onChange: function (e) { setRankSort(e.target.value); }
                      },
                      h("option", { value: "nte" }, "NTE (Rupiah)"),
                      h("option", { value: "kups" }, "Unit KUPS"),
                      h("option", { value: "gold_plat" }, "Gold & Platinum"),
                      h("option", { value: "etalase" }, "Produk Etalase")
                    )
                  : null
              )
            ),
            tableTab === "provinsi"
              ? h(
                  React.Fragment,
                  null,
                  h(
                    "div",
                    { className: "phd-table-wrap" },
                    h(
                      "table",
                      { className: "phd-table" },
                      h(
                        "thead",
                        null,
                        h(
                          "tr",
                          null,
                          h("th", null, "Provinsi"),
                          h("th", null, "Komoditas Utama"),
                          h("th", null, "Kelas"),
                          h("th", { className: "phd-num" }, activeKomoditas ? titleCaseWords(activeKomoditas) : "NTE (Rupiah)"),
                          h("th", { className: "phd-num" }, "Etalase"),
                          h("th", { className: "phd-num" }, "Aksi")
                        )
                      ),
                      h(
                        "tbody",
                        null,
                        visibleRankingRows.map(function (row) {
                          var active = selectedSlug === row.slug;
                          return h(
                            "tr",
                            {
                              key: row.slug,
                              className: active ? "is-active" : "",
                              style: { cursor: "pointer" },
                              onClick: function () {
                                setSelectedSlug(active ? null : row.slug);
                                if (stageRef.current) {
                                  stageRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
                                }
                              }
                            },
                            h(
                              "td",
                              { style: { fontWeight: 600 } },
                              row.name,
                              h("div", { style: { fontSize: "0.72rem", fontWeight: 400, color: "var(--muted-foreground)" } }, formatNum(row.totalKups) + " KUPS")
                            ),
                            h("td", { style: { color: "var(--muted-foreground)" } }, row.topComm),
                            h("td", null, renderTierBadge(h, row.domTier)),
                            h("td", { className: "phd-num", style: { fontWeight: 600, color: "var(--color-primary)" } }, formatRpShort(row.nte)),
                            h("td", { className: "phd-num", style: { color: "var(--muted-foreground)" } }, row.curatedCount > 0 ? formatNum(row.curatedCount) + " produk" : "-"),
                            h(
                              "td",
                              { className: "phd-num", onClick: function (e) { e.stopPropagation(); } },
                              row.dbProv
                                ? h(
                                    "button",
                                    {
                                      type: "button",
                                      className: "phd-btn",
                                      style: { padding: "0.24rem 0.72rem", fontSize: "0.75rem" },
                                      onClick: function () { PHD.go("#/direktori?prov=" + encodeURIComponent(row.dbProv)); }
                                    },
                                    "Detail"
                                  )
                                : h("span", { style: { color: "var(--muted-foreground)", fontSize: "0.75rem" } }, "-")
                            )
                          );
                        })
                      )
                    )
                  ),
                  !rankSearch.trim() && rankingRows.length > 6
                    ? h(
                        "div",
                        { style: { padding: "0.68rem 1.25rem", borderTop: "1px solid color-mix(in oklab, var(--border) 65%, transparent)", textAlign: "center" } },
                        h(
                          "button",
                          {
                            type: "button",
                            className: "phd-btn",
                            onClick: function () { setShowAllProv(!showAllProv); }
                          },
                          showAllProv ? "Tampilkan Ringkas" : ("Lihat Semua " + rankingRows.length + " Provinsi")
                        )
                      )
                    : null
                )
              : h(
                  "div",
                  { style: { padding: "1rem 1.25rem 1.25rem" } },
                  filteredProducts.length > 0
                    ? h(
                        "div",
                        { className: "phd-grid-3" },
                        filteredProducts.slice(0, 6).map(function (prod) {
                          return h(PHD.ProductCard, { key: prod.id, p: prod, context: "katalog" });
                        })
                      )
                    : h("div", { style: { textAlign: "center", padding: "1.5rem", color: "var(--muted-foreground)", fontSize: "0.84rem" } }, "Tidak ada produk etalase yang sesuai filter."),
                  h(
                    "div",
                    { style: { marginTop: "0.95rem", textAlign: "center" } },
                    h(
                      "button",
                      {
                        type: "button",
                        className: "phd-btn phd-btn-primary",
                        onClick: function () { PHD.go(selectedProv ? "#/katalog?prov=" + encodeURIComponent(selectedProv.id) : "#/katalog"); }
                      },
                      "Buka Katalog Lengkap (" + formatNum(filteredProducts.length) + " Produk)"
                    )
                  )
                )
          ),

          /* RIGHT: Distribusi Kelas KUPS (Matching Mockup Right Card) */
          h(
            "aside",
            { className: "phd-surface-card" },
            h(
              "div",
              { className: "phd-panel-head" },
              h("h2", { className: "phd-panel-title" }, "Distribusi ", h("strong", null, "Kelas KUPS"))
            ),
            h(
              "div",
              { className: "phd-stats-body" },
              h(
                "div",
                { className: "phd-pill-row" },
                h(
                  "button",
                  {
                    type: "button",
                    className: "phd-pill" + (statsTab === "kelas" ? " is-active" : ""),
                    onClick: function () { setStatsTab("kelas"); }
                  },
                  "Kelas"
                ),
                h(
                  "button",
                  {
                    type: "button",
                    className: "phd-pill" + (statsTab === "komoditas" ? " is-active" : ""),
                    onClick: function () { setStatsTab("komoditas"); }
                  },
                  "Komoditas"
                ),
                h(
                  "button",
                  {
                    type: "button",
                    className: "phd-pill" + (statsTab === "kategori" ? " is-active" : ""),
                    onClick: function () { setStatsTab("kategori"); }
                  },
                  "Sektor"
                )
              ),
              statsTab === "kelas"
                ? h(
                    React.Fragment,
                    null,
                    h(
                      "div",
                      { className: "phd-dist-row" },
                      [
                        { k: "PLATINUM", lbl: "Platinum", val: tierCounts.PLATINUM, color: "var(--color-kelas-platinum)" },
                        { k: "EMAS", lbl: "Gold", val: tierCounts.EMAS, color: "var(--color-kelas-gold)" },
                        { k: "PERAK", lbl: "Silver", val: tierCounts.PERAK, color: "var(--color-kelas-silver)" },
                        { k: "BIRU", lbl: "Blue", val: tierCounts.BIRU, color: "var(--color-kelas-blue)" }
                      ].map(function (st) {
                        return h(
                          "div",
                          { key: st.k, className: "phd-dist-item" },
                          h(
                            "div",
                            { className: "phd-dist-top" },
                            h("span", { className: "phd-tier-dot", style: { background: st.color, width: "0.5rem", height: "0.5rem" } }),
                            h("span", { className: "phd-dist-val" }, formatNum(st.val))
                          ),
                          h("span", { className: "phd-dist-lbl" }, st.lbl)
                        );
                      })
                    ),
                    renderTierBar(h, {
                      platinum: tierCounts.PLATINUM,
                      emas: tierCounts.EMAS,
                      perak: tierCounts.PERAK,
                      biru: tierCounts.BIRU
                    }),
                    h(
                      "div",
                      { style: { display: "flex", gap: "0.45rem", paddingTop: "0.3rem" } },
                      h(
                        "button",
                        { type: "button", className: "phd-btn phd-btn-primary", style: { flex: 1 }, onClick: function () { PHD.go("#/progres"); } },
                        "Progres Kelas"
                      ),
                      h(
                        "button",
                        { type: "button", className: "phd-btn", style: { flex: 1 }, onClick: function () { PHD.go("#/direktori"); } },
                        "Direktori"
                      )
                    )
                  )
                : statsTab === "komoditas"
                  ? h(
                      React.Fragment,
                      null,
                      h(
                        "div",
                        { style: { display: "flex", flexDirection: "column", gap: "0.55rem" } },
                        topCommodityOptions.slice(0, 5).map(function (c) {
                          return h(
                            "button",
                            {
                              key: c.komoditas,
                              type: "button",
                              onClick: function () {
                                setActiveKomoditas(c.komoditas);
                                setKelasFilter("ALL");
                              },
                              style: {
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: "0.5rem",
                                padding: "0.45rem 0.65rem",
                                borderRadius: "0.65rem",
                                border: "1px solid var(--border)",
                                background: activeKomoditas === c.komoditas ? "#eef5f0" : "#ffffff",
                                cursor: "pointer",
                                fontSize: "0.8rem"
                              }
                            },
                            h("span", { style: { fontWeight: 600, color: "var(--foreground)" } }, titleCaseWords(c.komoditas)),
                            h("span", { style: { fontWeight: 600, color: "var(--color-primary)", fontVariantNumeric: "tabular-nums" } }, formatRpShort(c.total_nilai))
                          );
                        })
                      )
                    )
                  : h(
                      React.Fragment,
                      null,
                      h(
                        "div",
                        { style: { display: "flex", flexDirection: "column", gap: "0.7rem" } },
                        categoriesSummary.slice(0, 4).map(function (cat, idx) {
                          var pct = Math.max(2, Math.round((Number(cat.total_nilai || 0) / catTotalNte) * 100));
                          return h(
                            "div",
                            { key: cat.kategori_komoditas || idx },
                            h(
                              "div",
                              { style: { display: "flex", justifyContent: "space-between", fontSize: "0.8rem", marginBottom: "0.26rem" } },
                              h("span", { style: { fontWeight: 500 } }, categoryShortLabel(cat.kategori_komoditas)),
                              h("span", { style: { fontWeight: 600, fontVariantNumeric: "tabular-nums" } }, formatRpShort(cat.total_nilai))
                            ),
                            h(
                              "div",
                              { className: "phd-tier-bar" },
                              h("span", { style: { width: pct + "%", background: catColors[idx % catColors.length] } })
                            )
                          );
                        })
                      ),
                      h(
                        "div",
                        { style: { display: "flex", gap: "0.45rem", paddingTop: "0.25rem" } },
                        h(
                          "button",
                          { type: "button", className: "phd-btn phd-btn-primary", style: { flex: 1 }, onClick: function () { PHD.go("#/katalog"); } },
                          "Buka Katalog"
                        )
                      )
                    )
            )
          )
        )
      )
    );
  }

  /* ============================================================================
   * 2. HALAMAN DIREKTORI KUPS & TRACEABILITY SK (#/direktori)
   * ============================================================================ */
  function DirektoriPageInner(props) {
    var PHD = window.__PHD__;
    var React = PHD.React;
    var h = React.createElement;
    var SNAP = window.__KUPS_SNAPSHOT__;
    var params = props.params || {};
    var proto = PHD.useProto ? PHD.useProto() : {};

    var tabState = React.useState(params.tab === "unit" ? "unit" : "lembaga");
    var tab = tabState[0];
    var setTab = tabState[1];

    var viewModeState = React.useState("table");
    var viewMode = viewModeState[0];
    var setViewMode = viewModeState[1];

    var searchInputState = React.useState(params.q || "");
    var searchInput = searchInputState[0];
    var setSearchInput = searchInputState[1];

    var searchQueryState = React.useState(params.q || "");
    var searchQuery = searchQueryState[0];
    var setSearchQuery = searchQueryState[1];

    var provState = React.useState(params.prov || "");
    var prov = provState[0];
    var setProv = provState[1];

    var kelasState = React.useState(params.kelas || "");
    var kelas = kelasState[0];
    var setKelas = kelasState[1];

    var skemaState = React.useState("");
    var skema = skemaState[0];
    var setSkema = skemaState[1];

    var kategoriState = React.useState("");
    var kategori = kategoriState[0];
    var setKategori = kategoriState[1];

    var sortByState = React.useState("total_nilai");
    var sortBy = sortByState[0];
    var setSortBy = sortByState[1];

    var pageState = React.useState(1);
    var page = pageState[0];
    var setPage = pageState[1];

    var payloadState = React.useState(tab === "unit" ? SNAP.leaderboardDefault : SNAP.lembagaDefault);
    var payload = payloadState[0];
    var setPayload = payloadState[1];

    var loadingState = React.useState(false);
    var loading = loadingState[0];
    var setLoading = loadingState[1];

    var liveState = React.useState(true);
    var isLive = liveState[0];
    var setIsLive = liveState[1];

    var detailState = React.useState(null);
    var activeDetail = detailState[0];
    var setActiveDetail = detailState[1];

    React.useEffect(function () {
      if (params.prov !== undefined) {
        setProv(params.prov || "");
        setPage(1);
      }
    }, [params.prov]);

    // Debounce search input
    React.useEffect(function () {
      var t = setTimeout(function () {
        setSearchQuery(searchInput.trim());
        setPage(1);
      }, 280);
      return function () { clearTimeout(t); };
    }, [searchInput]);

    // Fetch live directory data
    React.useEffect(function () {
      var ctrl = new AbortController();
      setLoading(true);
      var qs = new URLSearchParams();
      qs.set("sortBy", sortBy);
      qs.set("page", String(page));
      qs.set("limit", "15");
      if (searchQuery) qs.set("search", searchQuery);
      if (prov) qs.set("provinsi", prov);
      if (skema) qs.set("skema", skema);
      if (kelas) qs.set("kelas", kelas);
      if (tab === "unit" && kategori) qs.set("kategori", kategori);

      var endpoint = (tab === "unit" ? "/api/leaderboard?" : "/api/lembaga?") + qs.toString();
      fetchKupsApi(endpoint, ctrl.signal)
        .then(function (res) {
          if (res && res.data && Array.isArray(res.data.data)) {
            setPayload(res.data);
            setIsLive(true);
          }
          setLoading(false);
        })
        .catch(function (err) {
          if (err && err.name === "AbortError") return;
          // Local filter fallback over snapshot when offline
          var base = tab === "unit" ? SNAP.leaderboardDefault : SNAP.lembagaDefault;
          var filtered = (base.data || []).filter(function (item) {
            if (prov && String(item.provinsi || "").toUpperCase() !== prov.toUpperCase()) return false;
            if (skema && String(item.skema || "").toUpperCase() !== skema.toUpperCase()) return false;
            if (kelas) {
              if (tab === "unit" && String(item.kelas || "").toUpperCase() !== kelas.toUpperCase()) return false;
              if (tab === "lembaga" && !(item.kups_list || []).some(function (k) { return String(k.kelas || "").toUpperCase() === kelas.toUpperCase(); })) return false;
            }
            if (searchQuery) {
              var hay = JSON.stringify(item).toLowerCase();
              if (hay.indexOf(searchQuery.toLowerCase()) === -1) return false;
            }
            return true;
          });
          setPayload({ data: filtered, meta: { total: filtered.length, page: 1, limit: 15, totalPages: 1 } });
          setIsLive(false);
          setLoading(false);
        });
      return function () { ctrl.abort(); };
    }, [tab, searchQuery, prov, kelas, skema, kategori, sortBy, page]);

    var rows = (payload && payload.data) || [];
    var meta = (payload && payload.meta) || { total: rows.length, page: 1, limit: 15, totalPages: 1 };
    var kpi = SNAP.overview.kpi;

    function resetFilters() {
      setSearchInput("");
      setSearchQuery("");
      setProv("");
      setKelas("");
      setSkema("");
      setKategori("");
      setSortBy("total_nilai");
      setPage(1);
    }

    var csvHref = tab === "unit"
      ? API_BASE + "/api/export/leaderboard.csv"
      : API_BASE + "/api/export/lembaga.csv";

    return h(
      "div",
      { className: "phd-shell" },
      h(
        "main",
        { className: "phd-container" },
        h(
          "div",
          { className: "phd-page-top" },
          h("h1", { className: "phd-page-title" }, h("strong", null, "Direktori"), " KUPS"),
          h(
            "div",
            { className: "phd-seg-group", role: "tablist" },
            h(
              "button",
              {
                type: "button",
                role: "tab",
                "aria-selected": tab === "lembaga",
                className: "phd-seg-btn" + (tab === "lembaga" ? " is-active" : ""),
                onClick: function () { setTab("lembaga"); setPage(1); }
              },
              "Lembaga SK (" + formatNum(kpi.total_kps) + ")"
            ),
            h(
              "button",
              {
                type: "button",
                role: "tab",
                "aria-selected": tab === "unit",
                className: "phd-seg-btn" + (tab === "unit" ? " is-active" : ""),
                onClick: function () { setTab("unit"); setPage(1); }
              },
              "Unit KUPS Aktif (4.036)"
            )
          )
        ),
        h(
          "section",
          { className: "phd-kpi-strip is-4", style: { marginTop: 0, marginBottom: "1rem" } },
          [
            { icon: "kps", val: formatNum(kpi.total_kps), lbl: "Lembaga SK", pts: [[2, 15], [22, 12], [44, 10], [70, 6]], color: "#035925" },
            { icon: "kups", val: formatNum(kpi.total_kups), lbl: "Unit KUPS", pts: [[2, 16], [22, 14], [44, 9], [70, 5]], color: "#035925" },
            { icon: "tier", val: "4.036", lbl: "Aktif Transaksi", pts: [[2, 17], [22, 13], [44, 11], [70, 6]], color: "#2d8a4e" },
            { icon: "nte", val: formatRpShort(kpi.total_nilai_ekonomi), lbl: "Nilai Ekonomi", pts: [[2, 16], [22, 14], [44, 8], [70, 4]], color: "#035925" }
          ].map(function (item) {
            return h(
              "div",
              { key: item.lbl, className: "phd-kpi-cell" },
              h("div", { className: "phd-kpi-top" }, renderKpiIcon(h, item.icon), renderSparkline(h, item.pts, item.color)),
              h("div", { className: "phd-kpi-bottom" }, h("div", { className: "phd-kpi-val" }, item.val), h("div", { className: "phd-kpi-lbl" }, item.lbl))
            );
          })
        ),
        h(
          "section",
          { className: "phd-surface-card" },
          /* Filter Toolbar */
          h(
            "div",
            { className: "phd-toolbar" },
            h(
              "div",
              { style: { display: "flex", flexWrap: "wrap", gap: "0.5rem", flex: 1 } },
              h("input", {
                type: "search",
                className: "phd-input",
                style: { minWidth: "240px", flex: "1 1 240px" },
                placeholder: tab === "lembaga" ? "Cari nama lembaga, KUPS, nomor SK, kabupaten..." : "Cari nama unit KUPS, lembaga, komoditas...",
                value: searchInput,
                onChange: function (e) { setSearchInput(e.target.value); }
              }),
              h(
                "select",
                {
                  className: "phd-select",
                  "aria-label": "Filter Provinsi",
                  value: prov,
                  onChange: function (e) { setProv(e.target.value); setPage(1); }
                },
                h("option", { value: "" }, "Semua Provinsi (37 Aktif)"),
                (SNAP.provinces || []).map(function (p) {
                  return h("option", { key: p.provinsi, value: p.provinsi }, titleCaseWords(p.provinsi));
                })
              ),
              h(
                "select",
                {
                  className: "phd-select",
                  "aria-label": "Filter Kelas KUPS",
                  value: kelas,
                  onChange: function (e) { setKelas(e.target.value); setPage(1); }
                },
                h("option", { value: "" }, "Semua Kelas KUPS"),
                h("option", { value: "PLATINUM" }, "Kelas Platinum"),
                h("option", { value: "EMAS" }, "Kelas Gold (Emas)"),
                h("option", { value: "PERAK" }, "Kelas Silver (Perak)"),
                h("option", { value: "BIRU" }, "Kelas Blue (Biru)")
              ),
              h(
                "select",
                {
                  className: "phd-select",
                  "aria-label": "Filter Skema Perhutanan Sosial",
                  value: skema,
                  onChange: function (e) { setSkema(e.target.value); setPage(1); }
                },
                h("option", { value: "" }, "Semua Skema PS"),
                h("option", { value: "HUTAN DESA" }, "Hutan Desa (HD)"),
                h("option", { value: "HUTAN KEMASYARAKATAN" }, "Hutan Kemasyarakatan (HKm)"),
                h("option", { value: "HUTAN TANAMAN RAKYAT" }, "Hutan Tanaman Rakyat (HTR)"),
                h("option", { value: "KEMITRAAN KEHUTANAN" }, "Kemitraan Kehutanan (KK)"),
                h("option", { value: "HUTAN ADAT" }, "Hutan Adat (HA)")
              ),
              tab === "unit"
                ? h(
                    "select",
                    {
                      className: "phd-select",
                      "aria-label": "Filter Sektor Komoditas",
                      value: kategori,
                      onChange: function (e) { setKategori(e.target.value); setPage(1); }
                    },
                    h("option", { value: "" }, "Semua Sektor Non-Karbon"),
                    h("option", { value: "HASIL HUTAN bukan KAYU" }, "HHBK (Bukan Kayu)"),
                    h("option", { value: "HASIL HUTAN KAYU" }, "HHK (Kayu)"),
                    h("option", { value: "JASA LINGKUNGAN" }, "Jasa Lingkungan / Ekowisata")
                  )
                : null
            ),
            h(
              "div",
              { style: { display: "flex", alignItems: "center", gap: "0.45rem", flexShrink: 0 } },
              (searchQuery || prov || kelas || skema || kategori)
                ? h("button", { type: "button", className: "phd-btn", onClick: resetFilters }, "Reset Filter")
                : null,
              h(
                "a",
                { href: csvHref, target: "_blank", rel: "noreferrer", className: "phd-btn" },
                "Unduh CSV"
              )
            )
          ),
          /* Sub-bar: Result count, view toggle, sort */
          h(
            "div",
            { className: "phd-toolbar-sub" },
            h(
              "div",
              { style: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.6rem", fontSize: "0.82rem", color: "var(--muted-foreground)" } },
              h(
                "span",
                null,
                loading ? "Memuat..." : (formatNum(rows.length) + " dari " + formatNum(meta.total) + (tab === "lembaga" ? " lembaga" : " unit KUPS"))
              )
            ),
            h(
              "div",
              { style: { display: "flex", alignItems: "center", gap: "0.45rem" } },
              h(
                "select",
                {
                  className: "phd-select",
                  "aria-label": "Urutkan direktori",
                  value: sortBy,
                  onChange: function (e) { setSortBy(e.target.value); setPage(1); }
                },
                h("option", { value: "total_nilai" }, "Urut: Nilai Ekonomi Tertinggi"),
                tab === "lembaga"
                  ? h("option", { value: "luas_total" }, "Urut: Luas Kelola (Ha) Terluas")
                  : h("option", { value: "transaksi_count" }, "Urut: Frekuensi Transaksi")
              ),
              h(
                "button",
                {
                  type: "button",
                  className: "phd-pill" + (viewMode === "table" ? " is-active" : ""),
                  onClick: function () { setViewMode("table"); }
                },
                "Tabel"
              ),
              h(
                "button",
                {
                  type: "button",
                  className: "phd-pill" + (viewMode === "cards" ? " is-active" : ""),
                  onClick: function () { setViewMode("cards"); }
                },
                "Kartu"
              )
            )
          ),

          /* Data Content: Table OR Cards */
          rows.length === 0 && !loading
            ? h(
                "div",
                { style: { padding: "3rem 1.5rem", textAlign: "center" } },
                h("p", { style: { margin: 0, fontSize: "1rem", fontWeight: 600 } }, "Tidak ditemukan data KUPS yang cocok dengan filter ini."),
                h("p", { style: { margin: "0.35rem 0 1rem", fontSize: "0.86rem", color: "var(--muted-foreground)" } }, "Coba ubah kata kunci pencarian atau reset filter wilayah dan kelas."),
                h("button", { type: "button", className: "phd-btn phd-btn-primary", onClick: resetFilters }, "Tampilkan Semua Data")
              )
            : viewMode === "table"
              ? h(
                  "div",
                  { className: "phd-table-wrap", style: { opacity: loading ? 0.6 : 1, transition: "opacity 160ms ease" } },
                  tab === "lembaga"
                    ? h(
                        "table",
                        { className: "phd-table" },
                        h(
                          "thead",
                          null,
                          h(
                            "tr",
                            null,
                            h("th", null, "Lembaga Pemegang SK (KPS)"),
                            h("th", null, "Nomor SK & Skema PS"),
                            h("th", { className: "phd-num" }, "Luas Kelola (Ha)"),
                            h("th", null, "Wilayah & Balai PS"),
                            h("th", null, "Unit KUPS Binaan"),
                            h("th", { className: "phd-num" }, "Nilai Ekonomi (NTE)"),
                            h("th", null, "Detail")
                          )
                        ),
                        h(
                          "tbody",
                          null,
                          rows.map(function (item) {
                            var kupsList = item.kups_list || [];
                            return h(
                              "tr",
                              {
                                key: item.id || item.nama_lembaga,
                                style: { cursor: "pointer" },
                                onClick: function () { setActiveDetail({ kind: "lembaga", item: item }); }
                              },
                              h(
                                "td",
                                null,
                                h("div", { style: { fontWeight: 600 } }, titleCaseWords(item.nama_lembaga)),
                                h(
                                  "div",
                                  { style: { fontSize: "0.75rem", color: "var(--muted-foreground)", marginTop: "0.15rem" } },
                                  (item.total_anggota ? formatNum(item.total_anggota) + " anggota KK · " : "") + formatNum(item.jumlah_kups || kupsList.length) + " unit KUPS"
                                )
                              ),
                              h(
                                "td",
                                null,
                                h("div", { style: { fontFamily: "monospace", fontSize: "0.76rem", fontWeight: 600 } }, item.surat_keputusan || "-"),
                                h("div", { style: { fontSize: "0.75rem", color: "var(--muted-foreground)", marginTop: "0.15rem" } }, titleCaseWords(item.skema))
                              ),
                              h("td", { className: "phd-num", style: { fontWeight: 600 } }, formatHa(item.luas_total)),
                              h(
                                "td",
                                null,
                                h("div", { style: { fontWeight: 500 } }, titleCaseWords(item.kabupaten) + ", " + titleCaseWords(item.provinsi)),
                                h("div", { style: { fontSize: "0.74rem", color: "var(--muted-foreground)", marginTop: "0.12rem" } }, item.nama_balai || "-")
                              ),
                              h(
                                "td",
                                null,
                                h(
                                  "div",
                                  { style: { display: "flex", flexWrap: "wrap", gap: "0.3rem" } },
                                  kupsList.slice(0, 3).map(function (k, ki) {
                                    return h("span", { key: k.id || ki }, renderTierBadge(h, k.kelas));
                                  }),
                                  kupsList.length > 3
                                    ? h("span", { style: { fontSize: "0.74rem", color: "var(--muted-foreground)", alignSelf: "center" } }, "+" + (kupsList.length - 3))
                                    : null
                                )
                              ),
                              h("td", { className: "phd-num", style: { fontWeight: 700, color: "var(--color-primary)" } }, formatRpShort(item.total_nilai)),
                              h(
                                "td",
                                null,
                                h("button", { type: "button", className: "phd-btn", style: { padding: "0.26rem 0.65rem", fontSize: "0.76rem" } }, "Traceability")
                              )
                            );
                          })
                        )
                      )
                    : h(
                        "table",
                        { className: "phd-table" },
                        h(
                          "thead",
                          null,
                          h(
                            "tr",
                            null,
                            h("th", null, "Nama Unit Usaha KUPS"),
                            h("th", null, "Kelas"),
                            h("th", null, "Lembaga Induk & Skema"),
                            h("th", null, "Wilayah"),
                            h("th", null, "Komoditas Tercatat"),
                            h("th", { className: "phd-num" }, "Transaksi"),
                            h("th", { className: "phd-num" }, "Nilai Ekonomi (NTE)")
                          )
                        ),
                        h(
                          "tbody",
                          null,
                          rows.map(function (item, idx) {
                            var komClean = String(item.komoditas_list || "-")
                              .split(",")
                              .map(function (s) { return s.trim(); })
                              .filter(function (s) { return s && !isCarbonText(s); })
                              .map(titleCaseWords)
                              .join(", ");
                            return h(
                              "tr",
                              {
                                key: (item.kups_nama || "u") + "-" + idx,
                                style: { cursor: "pointer" },
                                onClick: function () { setActiveDetail({ kind: "unit", item: item }); }
                              },
                              h("td", { style: { fontWeight: 600 } }, titleCaseWords(item.kups_nama)),
                              h("td", null, renderTierBadge(h, item.kelas)),
                              h(
                                "td",
                                null,
                                h("div", { style: { fontWeight: 500 } }, titleCaseWords(item.nama_lembaga)),
                                h("div", { style: { fontSize: "0.74rem", color: "var(--muted-foreground)" } }, titleCaseWords(item.skema))
                              ),
                              h("td", null, titleCaseWords(item.kabupaten) + ", " + titleCaseWords(item.provinsi)),
                              h("td", { style: { maxWidth: "230px" } }, komClean || "-"),
                              h("td", { className: "phd-num" }, formatNum(item.transaksi_count) + "x"),
                              h("td", { className: "phd-num", style: { fontWeight: 700, color: "var(--color-primary)" } }, formatRpShort(item.total_nilai))
                            );
                          })
                        )
                      )
                )
              : h(
                  "div",
                  { style: { padding: "1.25rem", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "1rem" } },
                  rows.map(function (item, idx) {
                    if (tab === "lembaga") {
                      return h(
                        "article",
                        {
                          key: item.id || idx,
                          className: "phd-card is-clickable",
                          onClick: function () { setActiveDetail({ kind: "lembaga", item: item }); }
                        },
                        h(
                          "div",
                          { style: { display: "flex", justifyContent: "space-between", gap: "0.5rem", alignItems: "flex-start" } },
                          h("span", { className: "phd-claim-tag" }, titleCaseWords(item.skema)),
                          h("strong", { style: { color: "var(--color-primary)", fontSize: "0.95rem" } }, formatRpShort(item.total_nilai))
                        ),
                        h("h3", { style: { margin: "0.6rem 0 0.2rem", fontSize: "1.02rem", fontWeight: 600 } }, titleCaseWords(item.nama_lembaga)),
                        h("div", { style: { fontSize: "0.78rem", color: "var(--muted-foreground)" } }, titleCaseWords(item.kabupaten) + ", " + titleCaseWords(item.provinsi) + " · " + (item.nama_balai || "-")),
                        h(
                          "div",
                          { style: { marginTop: "0.75rem", padding: "0.55rem 0.7rem", borderRadius: "0.65rem", background: "var(--color-neutral-2)", fontSize: "0.76rem" } },
                          h("div", null, "SK: ", h("strong", { style: { fontFamily: "monospace" } }, item.surat_keputusan || "-")),
                          h("div", { style: { marginTop: "0.2rem" } }, "Luas Areal: ", h("strong", null, formatHa(item.luas_total)), " · Unit KUPS: ", h("strong", null, formatNum(item.jumlah_kups)))
                        )
                      );
                    }
                    return h(
                      "article",
                      {
                        key: (item.kups_nama || "k") + idx,
                        className: "phd-card is-clickable",
                        onClick: function () { setActiveDetail({ kind: "unit", item: item }); }
                      },
                      h(
                        "div",
                        { style: { display: "flex", justifyContent: "space-between", alignItems: "center" } },
                        renderTierBadge(h, item.kelas),
                        h("strong", { style: { color: "var(--color-primary)" } }, formatRpShort(item.total_nilai))
                      ),
                      h("h3", { style: { margin: "0.6rem 0 0.2rem", fontSize: "1rem", fontWeight: 600 } }, titleCaseWords(item.kups_nama)),
                      h("div", { style: { fontSize: "0.78rem", color: "var(--muted-foreground)" } }, "Induk: " + titleCaseWords(item.nama_lembaga)),
                      h("div", { style: { marginTop: "0.5rem", fontSize: "0.78rem" } }, titleCaseWords(item.kabupaten) + ", " + titleCaseWords(item.provinsi))
                    );
                  })
                ),

          /* Pagination Footer */
          h(
            "div",
            { className: "phd-legend-bar" },
            h(
              "span",
              { style: { color: "var(--muted-foreground)" } },
              "Halaman " + formatNum(meta.page || page) + " dari " + formatNum(meta.totalPages || 1) + " · Sumber: API Terpadu GoKUPS Ditjen PS"
            ),
            h(
              "div",
              { style: { display: "flex", alignItems: "center", gap: "0.45rem" } },
              h(
                "button",
                {
                  type: "button",
                  className: "phd-btn",
                  disabled: page <= 1 || loading,
                  onClick: function () { setPage(function (p) { return Math.max(1, p - 1); }); }
                },
                "Sebelumnya"
              ),
              h(
                "button",
                {
                  type: "button",
                  className: "phd-btn",
                  disabled: page >= (meta.totalPages || 1) || loading,
                  onClick: function () { setPage(function (p) { return p + 1; }); }
                },
                "Berikutnya"
              )
            )
          )
        )
      ),

      /* Slide-Over Detail & Traceability Drawer */
      activeDetail
        ? (function () {
            var d = activeDetail.item;
            var isLembaga = activeDetail.kind === "lembaga";
            var provSlug = SNAP.dbToSlug[String(d.provinsi || "").trim().toUpperCase()] || "";
            var sheetSt = proto && proto.sheetStyle ? proto.sheetStyle(540) : undefined;
            return h(
              "div",
              {
                className: "phd-drawer-backdrop",
                onClick: function () { setActiveDetail(null); }
              },
              h(
                "aside",
                {
                  className: "phd-drawer-panel",
                  style: sheetSt,
                  onClick: function (e) { e.stopPropagation(); }
                },
                h(
                  "div",
                  { className: "phd-drawer-head" },
                  h(
                    "div",
                    null,
                    h("span", { className: "phd-claim-tag" }, isLembaga ? "Traceability Lembaga Pemegang SK" : "Profil Unit Usaha KUPS"),
                    h("h2", { style: { margin: "0.4rem 0 0", fontSize: "1.25rem", fontWeight: 600 } }, titleCaseWords(isLembaga ? d.nama_lembaga : d.kups_nama)),
                    h("p", { style: { margin: "0.2rem 0 0", fontSize: "0.84rem", color: "var(--muted-foreground)" } }, titleCaseWords(d.kabupaten) + ", " + titleCaseWords(d.provinsi))
                  ),
                  h("button", { type: "button", className: "phd-btn", onClick: function () { setActiveDetail(null); } }, "Tutup")
                ),
                h(
                  "div",
                  { className: "phd-drawer-body" },
                  isLembaga
                    ? h(
                        React.Fragment,
                        null,
                        h(
                          "div",
                          { className: "phd-kv-grid" },
                          h("div", { className: "phd-kv-box" }, h("div", { className: "phd-kv-lbl" }, "Luas Areal Kelola (Traceability)"), h("div", { className: "phd-kv-val" }, formatHa(d.luas_total))),
                          h("div", { className: "phd-kv-box" }, h("div", { className: "phd-kv-lbl" }, "Akumulasi Nilai Ekonomi"), h("div", { className: "phd-kv-val", style: { color: "var(--color-primary)" } }, formatRpFull(d.total_nilai))),
                          h("div", { className: "phd-kv-box" }, h("div", { className: "phd-kv-lbl" }, "Skema Perhutanan Sosial"), h("div", { className: "phd-kv-val" }, titleCaseWords(d.skema))),
                          h("div", { className: "phd-kv-box" }, h("div", { className: "phd-kv-lbl" }, "Anggota Pengelola"), h("div", { className: "phd-kv-val" }, formatNum(d.total_anggota) + " KK (" + formatNum(d.anggota_pria) + " L / " + formatNum(d.anggota_wanita) + " P)"))
                        ),
                        h(
                          "div",
                          { className: "phd-card", style: { marginTop: "1rem", background: "var(--color-neutral-2)" } },
                          h("div", { style: { fontSize: "0.75rem", color: "var(--muted-foreground)" } }, "Surat Keputusan (SK) Resmi Kemenhut"),
                          h("div", { style: { marginTop: "0.2rem", fontFamily: "monospace", fontWeight: 700, fontSize: "0.9rem", wordBreak: "break-all" } }, d.surat_keputusan || "-"),
                          h("div", { style: { marginTop: "0.6rem", fontSize: "0.8rem" } }, "Balai Pembina: ", h("strong", null, d.nama_balai || "-"), d.seksi_wilayah ? " (" + d.seksi_wilayah + ")" : ""),
                          d.kecamatan ? h("div", { style: { marginTop: "0.25rem", fontSize: "0.8rem", color: "var(--muted-foreground)" } }, "Kecamatan: " + titleCaseWords(d.kecamatan) + (d.desa ? ", Desa " + titleCaseWords(d.desa) : "")) : null
                        ),
                        h("h3", { style: { margin: "1.35rem 0 0.65rem", fontSize: "1rem", fontWeight: 600 } }, "Daftar Unit Usaha KUPS Binaan (" + formatNum((d.kups_list || []).length) + " Unit)"),
                        h(
                          "div",
                          { style: { display: "flex", flexDirection: "column", gap: "0.6rem" } },
                          (d.kups_list || []).map(function (k, ki) {
                            return h(
                              "div",
                              { key: k.id || ki, className: "phd-card", style: { padding: "0.85rem 1rem" } },
                              h(
                                "div",
                                { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" } },
                                h("strong", { style: { fontSize: "0.9rem" } }, titleCaseWords(k.nama_kups)),
                                renderTierBadge(h, k.kelas)
                              ),
                              h(
                                "div",
                                { style: { marginTop: "0.45rem", display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "0.5rem", fontSize: "0.8rem", color: "var(--muted-foreground)" } },
                                h("span", null, "Komoditas: ", h("strong", { style: { color: "var(--foreground)" } }, k.komoditas && !isCarbonText(k.komoditas) ? titleCaseWords(k.komoditas) : "Dalam pemetaan kurasi")),
                                h("span", { style: { fontWeight: 600, color: "var(--color-primary)" } }, formatRpFull(k.nilai_ekonomi))
                              ),
                              h(
                                "div",
                                { style: { marginTop: "0.25rem", fontSize: "0.75rem", color: "var(--muted-foreground)" } },
                                formatNum(k.produk_count) + " produk tercatat · " + formatNum(k.potensi_count) + " potensi · " + formatNum(k.transaksi_count) + " transaksi"
                              )
                            );
                          })
                        )
                      )
                    : h(
                        React.Fragment,
                        null,
                        h("div", { style: { marginBottom: "0.9rem" } }, renderTierBadge(h, d.kelas)),
                        h(
                          "div",
                          { className: "phd-kv-grid" },
                          h("div", { className: "phd-kv-box" }, h("div", { className: "phd-kv-lbl" }, "Nilai Transaksi Ekonomi"), h("div", { className: "phd-kv-val", style: { color: "var(--color-primary)" } }, formatRpFull(d.total_nilai))),
                          h("div", { className: "phd-kv-box" }, h("div", { className: "phd-kv-lbl" }, "Frekuensi Transaksi"), h("div", { className: "phd-kv-val" }, formatNum(d.transaksi_count) + " transaksi")),
                          h("div", { className: "phd-kv-box" }, h("div", { className: "phd-kv-lbl" }, "Lembaga Pemegang SK"), h("div", { className: "phd-kv-val" }, titleCaseWords(d.nama_lembaga))),
                          h("div", { className: "phd-kv-box" }, h("div", { className: "phd-kv-lbl" }, "Skema PS"), h("div", { className: "phd-kv-val" }, titleCaseWords(d.skema)))
                        ),
                        h(
                          "div",
                          { className: "phd-card", style: { marginTop: "1rem", background: "var(--color-neutral-2)" } },
                          h("div", { style: { fontSize: "0.76rem", color: "var(--muted-foreground)" } }, "Komoditas & Sektor Usaha"),
                          h("div", { style: { marginTop: "0.25rem", fontWeight: 600 } }, titleCaseWords(d.komoditas_list || "-")),
                          h("div", { style: { marginTop: "0.2rem", fontSize: "0.8rem", color: "var(--muted-foreground)" } }, categoryShortLabel(d.kategori_list))
                        )
                      ),
                  h(
                    "div",
                    { style: { marginTop: "1.4rem", paddingTop: "1rem", borderTop: "1px solid var(--border)", display: "flex", flexWrap: "wrap", gap: "0.5rem" } },
                    provSlug
                      ? h(
                          "button",
                          {
                            type: "button",
                            className: "phd-btn phd-btn-primary",
                            onClick: function () { setActiveDetail(null); PHD.go("#/katalog?prov=" + encodeURIComponent(provSlug)); }
                          },
                          "Lihat Produk Etalase Kurasi Provinsi Ini"
                        )
                      : null,
                    provSlug
                      ? h(
                          "button",
                          {
                            type: "button",
                            className: "phd-btn",
                            onClick: function () { setActiveDetail(null); PHD.go("#/peta?prov=" + encodeURIComponent(provSlug)); }
                          },
                          "Sorot di Peta Data"
                        )
                      : null
                  )
                )
              )
            );
          })()
        : null
    );
  }

  /* ============================================================================
   * 3. HALAMAN PROGRES KELAS KUPS & 15 KRITERIA (#/progres)
   * ============================================================================ */
  function ProgresPageInner(props) {
    var PHD = window.__PHD__;
    var React = PHD.React;
    var h = React.createElement;
    var SNAP = window.__KUPS_SNAPSHOT__;
    var params = props.params || {};
    var proto = PHD.useProto ? PHD.useProto() : {};

    var subTabState = React.useState(params.tab || "radar");
    var subTab = subTabState[0];
    var setSubTab = subTabState[1];

    var targetTierState = React.useState(params.target || "EMAS");
    var targetTier = targetTierState[0];
    var setTargetTier = targetTierState[1];

    var provState = React.useState(params.prov || "");
    var prov = provState[0];
    var setProv = provState[1];

    var searchInputState = React.useState("");
    var searchInput = searchInputState[0];
    var setSearchInput = searchInputState[1];

    var searchQueryState = React.useState("");
    var searchQuery = searchQueryState[0];
    var setSearchQuery = searchQueryState[1];

    var pageState = React.useState(1);
    var page = pageState[0];
    var setPage = pageState[1];

    var progresDataState = React.useState(SNAP.progresTier);
    var progresData = progresDataState[0];
    var setProgresData = progresDataState[1];

    var readinessState = React.useState(SNAP.readiness[targetTier] || SNAP.readiness.EMAS);
    var readinessData = readinessState[0];
    var setReadinessData = readinessState[1];

    var loadingState = React.useState(false);
    var loading = loadingState[0];
    var setLoading = loadingState[1];

    var criteriaTierFilterState = React.useState("ALL");
    var criteriaTierFilter = criteriaTierFilterState[0];
    var setCriteriaTierFilter = criteriaTierFilterState[1];

    var candDetailState = React.useState(null);
    var candDetail = candDetailState[0];
    var setCandDetail = candDetailState[1];

    React.useEffect(function () {
      if (params.prov !== undefined) {
        setProv(params.prov || "");
        setPage(1);
      }
    }, [params.prov]);

    React.useEffect(function () {
      var t = setTimeout(function () {
        setSearchQuery(searchInput.trim());
        setPage(1);
      }, 280);
      return function () { clearTimeout(t); };
    }, [searchInput]);

    React.useEffect(function () {
      var cancelled = false;
      fetchKupsApi("/api/progres-tier")
        .then(function (res) {
          if (!cancelled && res && res.data && res.data.summary) {
            setProgresData(res.data);
          }
        })
        .catch(function () {});
      return function () { cancelled = true; };
    }, []);

    React.useEffect(function () {
      if (subTab !== "radar") return;
      var ctrl = new AbortController();
      setLoading(true);
      var qs = new URLSearchParams();
      qs.set("targetTier", targetTier);
      qs.set("page", String(page));
      qs.set("limit", "12");
      if (prov) qs.set("provinsi", prov);
      if (searchQuery) qs.set("search", searchQuery);

      fetchKupsApi("/api/progres-tier/readiness?" + qs.toString(), ctrl.signal)
        .then(function (res) {
          if (res && res.data && Array.isArray(res.data.candidates)) {
            setReadinessData(res.data);
          }
          setLoading(false);
        })
        .catch(function (err) {
          if (err && err.name === "AbortError") return;
          var snapBase = SNAP.readiness[targetTier] || SNAP.readiness.EMAS;
          var cands = (snapBase.candidates || []).filter(function (c) {
            if (prov && String(c.provinsi || "").toUpperCase() !== prov.toUpperCase()) return false;
            if (searchQuery && JSON.stringify(c).toLowerCase().indexOf(searchQuery.toLowerCase()) === -1) return false;
            return true;
          });
          setReadinessData({
            pipelineStats: snapBase.pipelineStats,
            candidates: cands,
            meta: { total: cands.length, page: 1, limit: 12, totalPages: 1 }
          });
          setLoading(false);
        });
      return function () { ctrl.abort(); };
    }, [subTab, targetTier, prov, searchQuery, page]);

    var summary = (progresData && progresData.summary) || SNAP.progresTier.summary;
    var pStats = (readinessData && readinessData.pipelineStats) || SNAP.readiness.PERAK.pipelineStats;
    var candidates = (readinessData && readinessData.candidates) || [];
    var rMeta = (readinessData && readinessData.meta) || { total: candidates.length, page: 1, totalPages: 1 };

    var tierCards = [
      {
        key: "PLATINUM",
        title: "Kelas Platinum",
        count: summary.platinum,
        pct: "0,9%",
        syarat: "Verifikasi Faktual Pusat & Balai",
        note: "Prioritas Utama Etalase Pesona Hub (Pasar Nasional & Ekspor)"
      },
      {
        key: "EMAS",
        title: "Kelas Gold (Emas)",
        count: summary.emas,
        pct: "9,8%",
        syarat: "Memenuhi Syarat Kumulatif 1 s/d 15",
        note: "Prioritas Utama Etalase Pesona Hub (Kemitraan & Offtaker)"
      },
      {
        key: "PERAK",
        title: "Kelas Silver (Perak)",
        count: summary.perak,
        pct: "38,5%",
        syarat: "Memenuhi Syarat Kumulatif 1 s/d 7",
        note: "Unit usaha operasional & pasar lokal, kandidat kurasi menuju Gold"
      },
      {
        key: "BIRU",
        title: "Kelas Blue (Biru)",
        count: summary.biru,
        pct: "50,9%",
        syarat: "Memenuhi Syarat Dasar 1 s/d 3",
        note: "Inisiasi kelembagaan SK, pemetaan potensi, dan dokumen RKPS"
      }
    ];

    return h(
      "div",
      { className: "phd-shell" },
      h(
        "main",
        { className: "phd-container" },
        h(
          "div",
          { className: "phd-page-top" },
          h("h1", { className: "phd-page-title" }, h("strong", null, "Progres"), " Kelas KUPS"),
          h(
            "div",
            { className: "phd-seg-group", role: "tablist" },
            [
              { id: "radar", label: "Radar Naik Kelas" },
              { id: "kriteria", label: "15 Kriteria" },
              { id: "provinsi", label: "Per Provinsi" }
            ].map(function (t) {
              return h(
                "button",
                {
                  key: t.id,
                  type: "button",
                  role: "tab",
                  "aria-selected": subTab === t.id,
                  className: "phd-seg-btn" + (subTab === t.id ? " is-active" : ""),
                  onClick: function () { setSubTab(t.id); }
                },
                t.label
              );
            })
          )
        ),
        h(
          "section",
          { className: "phd-kpi-strip is-4", style: { marginTop: 0, marginBottom: "1rem" } },
          [
            { key: "PLATINUM", lbl: "Platinum (0,9%)", val: formatNum(summary.platinum), color: "var(--color-kelas-platinum)", pts: [[2, 16], [24, 14], [48, 10], [70, 6]] },
            { key: "EMAS", lbl: "Gold (9,8%)", val: formatNum(summary.emas), color: "var(--color-kelas-gold)", pts: [[2, 17], [24, 13], [48, 9], [70, 5]] },
            { key: "PERAK", lbl: "Silver (38,5%)", val: formatNum(summary.perak), color: "var(--color-kelas-silver)", pts: [[2, 15], [24, 12], [48, 11], [70, 7]] },
            { key: "BIRU", lbl: "Blue (50,9%)", val: formatNum(summary.biru), color: "var(--color-kelas-blue)", pts: [[2, 12], [24, 13], [48, 14], [70, 15]] }
          ].map(function (tc) {
            return h(
              "div",
              { key: tc.key, className: "phd-kpi-cell" },
              h(
                "div",
                { className: "phd-kpi-top" },
                renderTierBadge(h, tc.key),
                renderSparkline(h, tc.pts, tc.color)
              ),
              h(
                "div",
                { className: "phd-kpi-bottom" },
                h("div", { className: "phd-kpi-val" }, tc.val),
                h("div", { className: "phd-kpi-lbl" }, tc.lbl)
              )
            );
          })
        ),

        /* SUB-TAB 1: RADAR KESIAPAN NAIK KELAS */
        subTab === "radar"
          ? h(
              React.Fragment,
              null,
              /* 3 Clickable Pipeline Cards */
              h(
                "section",
                { className: "phd-grid-3", style: { marginBottom: "1rem" } },
                [
                  {
                    target: "PERAK",
                    from: "BIRU",
                    headline: formatNum(pStats.biru_to_perak.sangat_siap) + " Sangat Siap",
                    sub: formatNum(pStats.biru_to_perak.potensial) + " potensial · " + formatNum(pStats.biru_to_perak.total) + " Blue"
                  },
                  {
                    target: "EMAS",
                    from: "PERAK",
                    headline: formatNum(pStats.perak_to_emas.sangat_siap) + " Sangat Siap",
                    sub: formatNum(pStats.perak_to_emas.potensial) + " potensial · " + formatNum(pStats.perak_to_emas.total) + " Silver"
                  },
                  {
                    target: "PLATINUM",
                    from: "EMAS",
                    headline: formatNum(pStats.emas_to_platinum.kandidat_audit) + " Kandidat Audit",
                    sub: "Dari " + formatNum(pStats.emas_to_platinum.total) + " Gold"
                  }
                ].map(function (pl) {
                  var active = targetTier === pl.target;
                  return h(
                    "div",
                    {
                      key: pl.target,
                      className: "phd-card is-clickable" + (active ? " is-selected" : ""),
                      onClick: function () { setTargetTier(pl.target); setPage(1); }
                    },
                    h(
                      "div",
                      { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" } },
                      h(
                        "div",
                        { style: { display: "flex", alignItems: "center", gap: "0.35rem" } },
                        renderTierBadge(h, pl.from),
                        h("span", { style: { fontSize: "0.78rem", color: "var(--muted-foreground)" } }, "ke"),
                        renderTierBadge(h, pl.target)
                      )
                    ),
                    h("div", { style: { marginTop: "0.65rem", fontSize: "1.3rem", fontWeight: 600, color: "var(--color-primary)" } }, pl.headline),
                    h("div", { style: { marginTop: "0.18rem", fontSize: "0.78rem", color: "var(--muted-foreground)" } }, pl.sub)
                  );
                })
              ),

              /* Candidates Table Card */
              h(
                "section",
                { className: "phd-surface-card", style: { boxShadow: "none" } },
                h(
                  "div",
                  { className: "phd-toolbar" },
                  h(
                    "div",
                    { style: { display: "flex", flexWrap: "wrap", gap: "0.5rem", flex: 1 } },
                    h("input", {
                      type: "search",
                      className: "phd-input",
                      style: { minWidth: "230px", flex: "1 1 230px" },
                      placeholder: "Cari kandidat KUPS, lembaga, SK, komoditas...",
                      value: searchInput,
                      onChange: function (e) { setSearchInput(e.target.value); }
                    }),
                    h(
                      "select",
                      {
                        className: "phd-select",
                        "aria-label": "Filter Provinsi Nominasi",
                        value: prov,
                        onChange: function (e) { setProv(e.target.value); setPage(1); }
                      },
                      h("option", { value: "" }, "Semua Provinsi"),
                      (SNAP.provinces || []).map(function (p) {
                        return h("option", { key: p.provinsi, value: p.provinsi }, titleCaseWords(p.provinsi));
                      })
                    )
                  ),
                  h(
                    "div",
                    { style: { display: "flex", gap: "0.45rem" } },
                    (prov || searchQuery)
                      ? h("button", { type: "button", className: "phd-btn", onClick: function () { setProv(""); setSearchInput(""); setSearchQuery(""); setPage(1); } }, "Reset")
                      : null,
                    h("a", { href: API_BASE + "/api/export/readiness.csv", target: "_blank", rel: "noreferrer", className: "phd-btn" }, "Unduh CSV Nominasi")
                  )
                ),
                h(
                  "div",
                  { className: "phd-toolbar-sub" },
                  h(
                    "span",
                    { style: { fontSize: "0.84rem" } },
                    loading ? "Memuat daftar nominasi KUPS..." : ("Daftar Nominasi Menuju " + tierLabel(targetTier) + " · " + formatNum(rMeta.total) + " KUPS teridentifikasi")
                  ),
                  h("span", { style: { fontSize: "0.76rem", color: "var(--muted-foreground)" } }, "Indikator Bukti: SK (Kelembagaan), POT (Potensi), RKPS, PROD (Produk), RP (Nilai Transaksi)")
                ),
                h(
                  "div",
                  { className: "phd-table-wrap", style: { opacity: loading ? 0.6 : 1 } },
                  h(
                    "table",
                    { className: "phd-table" },
                    h(
                      "thead",
                      null,
                      h(
                        "tr",
                        null,
                        h("th", null, "Unit KUPS & Lembaga KPS"),
                        h("th", null, "Wilayah & Balai PS"),
                        h("th", null, "Target Kelas"),
                        h("th", null, "Checklist 5 Bukti"),
                        h("th", { className: "phd-num" }, "Nilai Ekonomi (NTE)"),
                        h("th", null, "Status Kesiapan"),
                        h("th", null, "Rincian")
                      )
                    ),
                    h(
                      "tbody",
                      null,
                      candidates.map(function (c) {
                        var ck = c.checklist || {};
                        return h(
                          "tr",
                          {
                            key: c.id || c.nama_kups,
                            style: { cursor: "pointer" },
                            onClick: function () { setCandDetail(c); }
                          },
                          h(
                            "td",
                            null,
                            h("div", { style: { fontWeight: 600 } }, titleCaseWords(c.nama_kups)),
                            h("div", { style: { fontSize: "0.75rem", color: "var(--muted-foreground)", marginTop: "0.12rem" } }, titleCaseWords(c.nama_lembaga) + " · " + titleCaseWords(c.skema))
                          ),
                          h(
                            "td",
                            null,
                            h("div", null, titleCaseWords(c.kabupaten) + ", " + titleCaseWords(c.provinsi)),
                            h("div", { style: { fontSize: "0.74rem", color: "var(--muted-foreground)" } }, c.nama_balai || "-")
                          ),
                          h(
                            "td",
                            null,
                            h(
                              "div",
                              { style: { display: "inline-flex", alignItems: "center", gap: "0.3rem" } },
                              renderTierBadge(h, c.kelas_sekarang),
                              h("span", { style: { fontSize: "0.75rem", color: "var(--muted-foreground)" } }, "->"),
                              renderTierBadge(h, c.target_kelas)
                            )
                          ),
                          h(
                            "td",
                            null,
                            h(
                              "div",
                              { className: "phd-check-row" },
                              [
                                ["SK", ck.kelembagaan_sk],
                                ["POT", ck.potensi],
                                ["RKPS", ck.rkps],
                                ["PROD", ck.produk],
                                ["RP", ck.nilai_ekonomi]
                              ].map(function (pair) {
                                return h("span", { key: pair[0], className: "phd-check-chip " + (pair[1] ? "is-ok" : "is-miss") }, pair[0]);
                              })
                            )
                          ),
                          h("td", { className: "phd-num", style: { fontWeight: 700, color: "var(--color-primary)" } }, formatRpShort(c.total_nilai)),
                          h(
                            "td",
                            null,
                            h(
                              "span",
                              { className: "phd-claim-tag" + (c.status_rekomendasi === "SANGAT_SIAP" ? "" : " is-warn") },
                              String(c.status_rekomendasi || "POTENSIAL").replace(/_/g, " ")
                            )
                          ),
                          h(
                            "td",
                            null,
                            h("button", { type: "button", className: "phd-btn", style: { padding: "0.25rem 0.65rem", fontSize: "0.76rem" } }, "Bukti & Volume")
                          )
                        );
                      })
                    )
                  )
                ),
                h(
                  "div",
                  { className: "phd-legend-bar" },
                  h("span", { style: { color: "var(--muted-foreground)" } }, "Halaman " + formatNum(rMeta.page || page) + " dari " + formatNum(rMeta.totalPages || 1)),
                  h(
                    "div",
                    { style: { display: "flex", gap: "0.45rem" } },
                    h("button", { type: "button", className: "phd-btn", disabled: page <= 1 || loading, onClick: function () { setPage(function (p) { return Math.max(1, p - 1); }); } }, "Sebelumnya"),
                    h("button", { type: "button", className: "phd-btn", disabled: page >= (rMeta.totalPages || 1) || loading, onClick: function () { setPage(function (p) { return p + 1; }); } }, "Berikutnya")
                  )
                )
              )
            )
          : null,

        /* SUB-TAB 2: 15 KRITERIA & ANALISIS BOTTLENECK */
        subTab === "kriteria"
          ? h(
              React.Fragment,
              null,
              h(
                "section",
                { className: "phd-grid-3", style: { marginBottom: "1.5rem" } },
                (progresData.bottlenecks || []).map(function (b, idx) {
                  return h(
                    "div",
                    { key: idx, className: "phd-card" },
                    h(
                      "div",
                      { style: { display: "flex", justifyContent: "space-between", alignItems: "center" } },
                      h(
                        "div",
                        { style: { display: "flex", alignItems: "center", gap: "0.35rem" } },
                        renderTierBadge(h, b.from),
                        h("span", { style: { fontSize: "0.78rem", color: "var(--muted-foreground)" } }, "ke"),
                        renderTierBadge(h, b.to)
                      ),
                      h("span", { className: "phd-claim-tag is-warn" }, formatNum(b.affectedKups) + " KUPS")
                    ),
                    h("h3", { style: { margin: "0.7rem 0 0.35rem", fontSize: "1rem", fontWeight: 600 } }, b.label),
                    h("p", { style: { margin: 0, fontSize: "0.82rem", color: "var(--muted-foreground)", lineHeight: 1.5 } }, b.gapDescription),
                    h(
                      "ul",
                      { style: { margin: "0.7rem 0 0", paddingLeft: "1.1rem", fontSize: "0.8rem", display: "flex", flexDirection: "column", gap: "0.3rem" } },
                      (b.keyHurdles || []).map(function (kh, ki) {
                        return h("li", { key: ki }, kh);
                      })
                    )
                  );
                })
              ),
              h(
                "section",
                { className: "phd-surface-card", style: { boxShadow: "none" } },
                h(
                  "div",
                  { className: "phd-toolbar" },
                  h(
                    "div",
                    { className: "phd-pill-row" },
                    [
                      { id: "ALL", label: "Semua 15 Kriteria (SK 32/2022)" },
                      { id: "BIRU", label: "Syarat 1-3: Kelas Biru" },
                      { id: "PERAK", label: "Syarat 4-7: Kelas Perak" },
                      { id: "EMAS", label: "Syarat 8-15: Kelas Gold (Emas)" }
                    ].map(function (f) {
                      return h(
                        "button",
                        {
                          key: f.id,
                          type: "button",
                          className: "phd-pill" + (criteriaTierFilter === f.id ? " is-active" : ""),
                          onClick: function () { setCriteriaTierFilter(f.id); }
                        },
                        f.label
                      );
                    })
                  ),
                  h("a", { href: API_BASE + "/api/export/progres-tier.csv", target: "_blank", rel: "noreferrer", className: "phd-btn" }, "Unduh CSV Progres Kelas")
                ),
                h(
                  "div",
                  { className: "phd-table-wrap" },
                  h(
                    "table",
                    { className: "phd-table" },
                    h(
                      "thead",
                      null,
                      h(
                        "tr",
                        null,
                        h("th", null, "No"),
                        h("th", null, "Kelas"),
                        h("th", null, "Kriteria"),
                        h("th", null, "Indikator Bukti Verifikasi"),
                        h("th", null, "Metode Verifikasi"),
                        h("th", { className: "phd-num" }, "Gap Pemenuhan")
                      )
                    ),
                    h(
                      "tbody",
                      null,
                      (progresData.criteria15 || [])
                        .filter(function (cr) { return criteriaTierFilter === "ALL" || cr.tier === criteriaTierFilter; })
                        .map(function (cr) {
                          var gap = Number(cr.gap_percentage || 0);
                          return h(
                            "tr",
                            { key: cr.id || cr.number },
                            h("td", { style: { fontWeight: 700 } }, "#" + cr.number),
                            h("td", null, renderTierBadge(h, cr.tier)),
                            h(
                              "td",
                              { style: { maxWidth: "380px" } },
                              h("div", { style: { fontWeight: 600 } }, cr.syarat),
                              h("div", { style: { fontSize: "0.78rem", color: "var(--muted-foreground)", marginTop: "0.15rem" } }, cr.penjelasan)
                            ),
                            h("td", { style: { maxWidth: "280px", fontSize: "0.82rem" } }, cr.indikator_bukti),
                            h("td", null, h("span", { className: "phd-claim-tag is-rec" }, cr.status_verifikasi)),
                            h(
                              "td",
                              { className: "phd-num", style: { minWidth: "130px" } },
                              h("div", { style: { fontWeight: 600 } }, gap + "% belum terpenuhi"),
                              h(
                                "div",
                                { className: "phd-tier-bar", style: { marginTop: "0.3rem" } },
                                h("span", { style: { width: Math.max(0, 100 - gap) + "%", background: "var(--color-primary)" } })
                              )
                            )
                          );
                        })
                    )
                  )
                )
              )
            )
          : null,

        /* SUB-TAB 3: REKAPITULASI KELAS 38 PROVINSI */
        subTab === "provinsi"
          ? h(
              "section",
              { className: "phd-surface-card", style: { boxShadow: "none" } },
              h(
                "div",
                { className: "phd-toolbar" },
                h("div", { style: { fontWeight: 600 } }, "Rekapitulasi Distribusi Kelas KUPS per Provinsi"),
                h("a", { href: API_BASE + "/api/export/progres-tier.csv", target: "_blank", rel: "noreferrer", className: "phd-btn" }, "Unduh CSV Rekap Provinsi")
              ),
              h(
                "div",
                { className: "phd-table-wrap" },
                h(
                  "table",
                  { className: "phd-table" },
                  h(
                    "thead",
                    null,
                    h(
                      "tr",
                      null,
                      h("th", null, "#"),
                      h("th", null, "Provinsi"),
                      h("th", { className: "phd-num" }, "Total KUPS"),
                      h("th", { className: "phd-num" }, "Platinum"),
                      h("th", { className: "phd-num" }, "Gold (Emas)"),
                      h("th", { className: "phd-num" }, "Silver (Perak)"),
                      h("th", { className: "phd-num" }, "Blue (Biru)"),
                      h("th", null, "Proporsi Kelas"),
                      h("th", { className: "phd-num" }, "Nilai Ekonomi (NTE)")
                    )
                  ),
                  h(
                    "tbody",
                    null,
                    (progresData.provinces || []).map(function (pr, idx) {
                      return h(
                        "tr",
                        {
                          key: pr.provinsi || idx,
                          style: { cursor: "pointer" },
                          onClick: function () {
                            setProv(pr.provinsi);
                            setSubTab("radar");
                          }
                        },
                        h("td", { style: { color: "var(--muted-foreground)" } }, idx + 1),
                        h("td", { style: { fontWeight: 600 } }, titleCaseWords(pr.provinsi)),
                        h("td", { className: "phd-num", style: { fontWeight: 600 } }, formatNum(pr.total_kups)),
                        h("td", { className: "phd-num" }, formatNum(pr.count_platinum)),
                        h("td", { className: "phd-num", style: { fontWeight: 600, color: "var(--color-primary)" } }, formatNum(pr.count_emas)),
                        h("td", { className: "phd-num" }, formatNum(pr.count_perak)),
                        h("td", { className: "phd-num" }, formatNum(pr.count_biru)),
                        h("td", { style: { minWidth: "160px" } }, renderTierBar(h, pr)),
                        h("td", { className: "phd-num", style: { fontWeight: 600 } }, formatRpShort(pr.total_nilai_ekonomi))
                      );
                    })
                  )
                )
              )
            )
          : null
      ),

      /* Candidate Detail Drawer (Volume per Native Satuan + 5 Checklist + Rekomendasi) */
      candDetail
        ? (function () {
            var ck = candDetail.checklist || {};
            var sheetSt = proto && proto.sheetStyle ? proto.sheetStyle(560) : undefined;
            var txList = (candDetail.transaksi_list || []).filter(function (t) { return !isCarbonText(t.komoditas); });
            return h(
              "div",
              { className: "phd-drawer-backdrop", onClick: function () { setCandDetail(null); } },
              h(
                "aside",
                { className: "phd-drawer-panel", style: sheetSt, onClick: function (e) { e.stopPropagation(); } },
                h(
                  "div",
                  { className: "phd-drawer-head" },
                  h(
                    "div",
                    null,
                    h(
                      "div",
                      { style: { display: "flex", alignItems: "center", gap: "0.35rem" } },
                      renderTierBadge(h, candDetail.kelas_sekarang),
                      h("span", { style: { fontSize: "0.78rem", color: "var(--muted-foreground)" } }, "menuju"),
                      renderTierBadge(h, candDetail.target_kelas)
                    ),
                    h("h2", { style: { margin: "0.45rem 0 0", fontSize: "1.2rem", fontWeight: 600 } }, titleCaseWords(candDetail.nama_kups)),
                    h("p", { style: { margin: "0.2rem 0 0", fontSize: "0.82rem", color: "var(--muted-foreground)" } }, titleCaseWords(candDetail.nama_lembaga) + " · " + titleCaseWords(candDetail.kabupaten) + ", " + titleCaseWords(candDetail.provinsi))
                  ),
                  h("button", { type: "button", className: "phd-btn", onClick: function () { setCandDetail(null); } }, "Tutup")
                ),
                h(
                  "div",
                  { className: "phd-drawer-body" },
                  h(
                    "div",
                    { className: "phd-card", style: { background: "color-mix(in oklab, var(--color-primary) 7%, #ffffff)", borderColor: "color-mix(in oklab, var(--color-primary) 24%, transparent)" } },
                    h("div", { style: { fontSize: "0.75rem", fontWeight: 700, color: "var(--color-primary)", textTransform: "uppercase" } }, "Rekomendasi Verifikasi Balai PS"),
                    h("p", { style: { margin: "0.3rem 0 0", fontSize: "0.86rem", lineHeight: 1.5 } }, candDetail.rekomendasi_tindakan || "-")
                  ),
                  h(
                    "div",
                    { className: "phd-kv-grid", style: { marginTop: "0.9rem" } },
                    h("div", { className: "phd-kv-box" }, h("div", { className: "phd-kv-lbl" }, "Nilai Transaksi Ekonomi"), h("div", { className: "phd-kv-val", style: { color: "var(--color-primary)" } }, formatRpFull(candDetail.total_nilai))),
                    h("div", { className: "phd-kv-box" }, h("div", { className: "phd-kv-lbl" }, "Skor Bukti Sistem"), h("div", { className: "phd-kv-val" }, formatNum(ck.skor || 0) + "/100 (" + formatNum(candDetail.transaksi_count) + " transaksi)")),
                    h("div", { className: "phd-kv-box" }, h("div", { className: "phd-kv-lbl" }, "Balai PS Pembina"), h("div", { className: "phd-kv-val" }, candDetail.nama_balai || "-")),
                    h("div", { className: "phd-kv-box" }, h("div", { className: "phd-kv-lbl" }, "Dokumen RKPS & Skema"), h("div", { className: "phd-kv-val" }, (candDetail.dokumen_rkps || "-") + " · " + titleCaseWords(candDetail.skema)))
                  ),
                  h(
                    "div",
                    { className: "phd-card", style: { marginTop: "0.9rem" } },
                    h("div", { style: { fontSize: "0.75rem", color: "var(--muted-foreground)" } }, "Nomor SK Perhutanan Sosial & SK KUPS"),
                    h("div", { style: { marginTop: "0.2rem", fontFamily: "monospace", fontSize: "0.82rem", fontWeight: 600, wordBreak: "break-all" } }, candDetail.surat_keputusan || candDetail.sk_kups || "-")
                  ),
                  txList.length > 0
                    ? h(
                        React.Fragment,
                        null,
                        h(
                          "div",
                          { style: { display: "flex", justifyContent: "space-between", alignItems: "baseline", margin: "1.25rem 0 0.55rem" } },
                          h("h3", { style: { margin: 0, fontSize: "0.96rem", fontWeight: 600 } }, "Rincian Produksi Terjual & Nilai Ekonomi"),
                          h("span", { style: { fontSize: "0.72rem", color: "var(--muted-foreground)" } }, "Satuan asli per produk (tidak dijumlah silang)")
                        ),
                        h(
                          "div",
                          { style: { display: "flex", flexDirection: "column", gap: "0.5rem" } },
                          txList.map(function (tx, ti) {
                            return h(
                              "div",
                              { key: ti, className: "phd-card", style: { padding: "0.75rem 0.95rem", background: "var(--color-neutral-2)" } },
                              h(
                                "div",
                                { style: { display: "flex", justifyContent: "space-between", gap: "0.5rem", fontWeight: 600, fontSize: "0.86rem" } },
                                h("span", null, titleCaseWords(tx.hasil_produk || tx.komoditas)),
                                h("span", { style: { color: "var(--color-primary)" } }, formatRpFull(tx.nilai_ekonomi_rupiah))
                              ),
                              h(
                                "div",
                                { style: { marginTop: "0.25rem", fontSize: "0.78rem", color: "var(--muted-foreground)", display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "0.4rem" } },
                                h("span", null, "Volume terjual: ", h("strong", { style: { color: "var(--foreground)" } }, tx.volume || "-")),
                                h("span", null, "Periode: " + (tx.periode || "-") + (tx.pemasaran ? " · Pasar: " + tx.pemasaran : ""))
                              )
                            );
                          })
                        )
                      )
                    : null
                )
              )
            );
          })()
        : null
    );
  }

  window.__PHD_PAGES__ = {
    PetaPage: function PetaPageWrapper(props) {
      var React = window.__PHD__ && window.__PHD__.React;
      if (React) React.useEffect(function () { resetScrollContainers(); }, []);
      return PetaTerpaduInner(props);
    },
    DirektoriPage: function DirektoriPageWrapper(props) {
      var React = window.__PHD__ && window.__PHD__.React;
      if (React) React.useEffect(function () { resetScrollContainers(); }, []);
      return DirektoriPageInner(props);
    },
    ProgresPage: function ProgresPageWrapper(props) {
      var React = window.__PHD__ && window.__PHD__.React;
      if (React) React.useEffect(function () { resetScrollContainers(); }, []);
      return ProgresPageInner(props);
    }
  };
})();
