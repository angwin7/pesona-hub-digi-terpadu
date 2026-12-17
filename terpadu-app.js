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
    if (t === "EMAS" || t === "GOLD") return "Gold (Emas)";
    if (t === "PERAK" || t === "SILVER") return "Silver (Perak)";
    if (t === "BIRU" || t === "BLUE") return "Blue (Biru)";
    return tier || "-";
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
    if (c.indexOf("KAYU") !== -1) return "HHK (Kayu)";
    if (c.indexOf("JASA") !== -1) return "Jasling / Ekowisata";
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

    var modeState = React.useState(params.mode === "etalase" ? "etalase" : "terpadu");
    var mode = modeState[0];
    var setMode = modeState[1];

    var metricState = React.useState(params.komoditas ? "komoditas" : (params.metric || "nte"));
    var metric = metricState[0];
    var setMetric = metricState[1];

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
    var liveStatus = liveStatusState[0];
    var setLiveStatus = liveStatusState[1];

    var komoditasState = React.useState(params.komoditas || "BIJI KOPI");
    var activeKomoditas = komoditasState[0];
    var setActiveKomoditas = komoditasState[1];

    var commDataState = React.useState(SNAP.commBijiKopi);
    var commData = commDataState[0];
    var setCommData = commDataState[1];

    var commLoadingState = React.useState(false);
    var commLoading = commLoadingState[0];
    var setCommLoading = commLoadingState[1];

    var rankSearchState = React.useState("");
    var rankSearch = rankSearchState[0];
    var setRankSearch = rankSearchState[1];

    var rankSortState = React.useState("nte");
    var rankSort = rankSortState[0];
    var setRankSort = rankSortState[1];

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
      if (metric !== "komoditas") return;
      if (activeKomoditas === "BIJI KOPI" && SNAP.commBijiKopi && !API_CACHE.has("/api/commodities/distribution?komoditas=BIJI%20KOPI")) {
        setCommData(SNAP.commBijiKopi);
      }
      var ctrl = new AbortController();
      setCommLoading(true);
      fetchKupsApi("/api/commodities/distribution?komoditas=" + encodeURIComponent(activeKomoditas), ctrl.signal)
        .then(function (res) {
          if (res && res.data && res.data.provinces) {
            setCommData(res.data);
            setLiveStatus("live");
          }
          setCommLoading(false);
        })
        .catch(function (err) {
          if (err && err.name === "AbortError") return;
          setCommLoading(false);
        });
      return function () { ctrl.abort(); };
    }, [metric, activeKomoditas]);

    // Auto-focus map view when selectedSlug changes
    React.useEffect(function () {
      if (!selectedSlug || !PHD.provById[selectedSlug]) {
        setView({ k: 1, tx: 0, ty: 0 });
        return;
      }
      var bb = PHD.provById[selectedSlug].bbox;
      var w = Math.max(bb[2] - bb[0], 16);
      var ht = Math.max(bb[3] - bb[1], 16);
      var availW = isDesktop ? 680 : 940;
      var k = Math.max(1.35, Math.min(4.6, Math.min((availW * 0.62) / w, (381.7 * 0.56) / ht)));
      var cx = (bb[0] + bb[2]) / 2;
      var cy = (bb[1] + bb[3]) / 2;
      setView({
        k: k,
        tx: availW / 2 - k * cx,
        ty: 381.7 / 2 - k * cy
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

    // Compute per-province active metric value (excluding Karbon)
    var metricValues = React.useMemo(function () {
      var vals = {};
      PHD.provinces.forEach(function (p) {
        var d = bySlug[p.id] || {};
        var val = 0;
        if (metric === "komoditas") {
          var cr = commBySlug[p.id];
          val = cr ? Number(cr.total_nilai || 0) : 0;
        } else if (metric === "kups") {
          val = Number(d.total_kups || 0);
        } else if (metric === "gold_plat") {
          val = Number(d.count_emas || 0) + Number(d.count_platinum || 0);
        } else {
          // NTE Rupiah (filter by category if selected)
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
    }, [bySlug, metric, categoryFilter, commBySlug]);

    var bins = React.useMemo(function () {
      return computeQuantileBins(Object.values(metricValues));
    }, [metricValues]);

    // Top commodities list without carbon
    var topCommodityOptions = React.useMemo(function () {
      var list = (SNAP.commBijiKopi && SNAP.commBijiKopi.top_commodities) || overview.topCommodities || [];
      return list.filter(function (c) { return !isCarbonText(c.komoditas); });
    }, [overview]);

    var categoriesSummary = React.useMemo(function () {
      var cats = (SNAP.commBijiKopi && SNAP.commBijiKopi.categories) || [];
      return cats.filter(function (c) { return !isCarbonText(c.kategori_komoditas); });
    }, []);

    // Top 12 provinces for clean non-overlapping floating flag pills on desktop
    var flagItems = React.useMemo(function () {
      if (rootW < 760) return [];
      var candidates = PHD.provinces
        .map(function (p) {
          var d = bySlug[p.id] || {};
          var val = metricValues[p.id] || 0;
          var topComm = ((d.top_commodities || []).filter(function (c) { return !isCarbonText(c.komoditas); })[0]);
          return {
            id: p.id,
            name: p.name,
            ax: p.anchor[0],
            ay: p.anchor[1],
            val: val,
            topLabel: metric === "komoditas" ? titleCaseWords(activeKomoditas) : (topComm ? titleCaseWords(topComm.komoditas) : p.name)
          };
        })
        .filter(function (x) { return x.val > 0; })
        .sort(function (a, b) { return b.val - a.val; });

      var picked = [];
      for (var i = 0; i < candidates.length && picked.length < 11; i++) {
        var cand = candidates[i];
        var tooClose = picked.some(function (ex) {
          return Math.abs(ex.ax - cand.ax) < 76 && Math.abs(ex.ay - cand.ay) < 34;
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

    // Curated Etalase products matching selected province (or featured Gold/Platinum products nationally)
    var showcasedProducts = React.useMemo(function () {
      var all = PHD.products || [];
      if (selectedSlug) {
        return all.filter(function (p) { return p.prov === selectedSlug; }).slice(0, 8);
      }
      return all
        .slice()
        .sort(function (a, b) {
          var rank = { platinum: 4, gold: 3, silver: 2, blue: 1 };
          return (rank[String(b.kelas || "").toLowerCase()] || 0) - (rank[String(a.kelas || "").toLowerCase()] || 0);
        })
        .slice(0, 8);
    }, [selectedSlug]);

    // Sorted 38-province ranking rows
    var rankingRows = React.useMemo(function () {
      var q = rankSearch.trim().toLowerCase();
      return PHD.provinces
        .map(function (p) {
          var d = bySlug[p.id] || {};
          var curated = (PHD.curatedByProv && PHD.curatedByProv[p.id]) || { count: 0, kupsCount: 0 };
          var topC = ((d.top_commodities || []).filter(function (c) { return !isCarbonText(c.komoditas); })[0]);
          var nte = metric === "komoditas"
            ? Number((commBySlug[p.id] && commBySlug[p.id].total_nilai) || 0)
            : Number(d.total_nilai_ekonomi || 0);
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
            komoditasCount: Number(d.total_komoditas || 0),
            topComm: topC ? titleCaseWords(topC.komoditas) : "-",
            curatedCount: Number(curated.count || 0)
          };
        })
        .filter(function (r) {
          if (!q) return true;
          return r.name.toLowerCase().indexOf(q) !== -1 || r.topComm.toLowerCase().indexOf(q) !== -1;
        })
        .sort(function (a, b) {
          if (rankSort === "kups") return b.totalKups - a.totalKups || b.nte - a.nte;
          if (rankSort === "gold_plat") return b.goldPlat - a.goldPlat || b.nte - a.nte;
          if (rankSort === "etalase") return b.curatedCount - a.curatedCount || b.nte - a.nte;
          return b.nte - a.nte || b.totalKups - a.totalKups;
        });
    }, [bySlug, rankSearch, rankSort, metric, commBySlug]);

    function formatMetricShort(val) {
      if (metric === "kups" || metric === "gold_plat") return formatNum(val) + " KUPS";
      return formatRpShort(val);
    }

    function zoomBy(factor) {
      setView(function (prev) {
        var nk = Math.max(1, Math.min(6, prev.k * factor));
        if (nk <= 1.02) return { k: 1, tx: 0, ty: 0 };
        var cx = 500;
        var cy = 190.85;
        var wx = (cx - prev.tx) / prev.k;
        var wy = (cy - prev.ty) / prev.k;
        return { k: nk, tx: cx - nk * wx, ty: cy - nk * wy };
      });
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

    // Render Selected Province Detail Content (shared desktop floating & mobile inline)
    function renderSelectedPanel() {
      if (!selectedProv || !selectedData) return null;
      var tops = (selectedData.top_commodities || []).filter(function (c) { return !isCarbonText(c.komoditas); });
      var dbProv = selectedData.db_provinsi || "";
      return h(
        "div",
        { style: { display: "flex", flexDirection: "column", height: "100%" } },
        h(
          "div",
          { style: { padding: "1rem 1.15rem", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.75rem" } },
          h(
            "div",
            null,
            h("span", { className: "phd-claim-tag" }, "Kode Prov " + (selectedData.KODE_PROV || "-")),
            h("h3", { style: { margin: "0.35rem 0 0", fontSize: "1.2rem", fontWeight: 600 } }, selectedProv.name),
            h(
              "p",
              { style: { margin: "0.15rem 0 0", fontSize: "0.8rem", color: "var(--muted-foreground)" } },
              selectedData.total_kups > 0
                ? formatNum(selectedData.total_komoditas) + " komoditas tercatat · " + formatNum(selectedCurated.count) + " produk di etalase kurasi"
                : "Belum ada KUPS perhutanan sosial tercatat di API GoKUPS"
            )
          ),
          h(
            "button",
            {
              type: "button",
              className: "phd-btn",
              style: { padding: "0.28rem 0.65rem", fontSize: "0.78rem" },
              onClick: function () { setSelectedSlug(null); }
            },
            "Tutup"
          )
        ),
        h(
          "div",
          { style: { padding: "1rem 1.15rem", overflowY: "auto", flex: 1, display: "flex", flexDirection: "column", gap: "1rem" } },
          h(
            "div",
            { className: "phd-kv-grid" },
            h(
              "div",
              { className: "phd-kv-box" },
              h("div", { className: "phd-kv-lbl" }, "Nilai Ekonomi (NTE)"),
              h("div", { className: "phd-kv-val", style: { color: "var(--color-primary)" } }, formatRpShort(selectedData.total_nilai_ekonomi))
            ),
            h(
              "div",
              { className: "phd-kv-box" },
              h("div", { className: "phd-kv-lbl" }, "Total Unit KUPS"),
              h("div", { className: "phd-kv-val" }, formatNum(selectedData.total_kups) + " unit")
            )
          ),
          h(
            "div",
            null,
            h(
              "div",
              { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.45rem", fontSize: "0.78rem", fontWeight: 600 } },
              h("span", null, "Sebaran 4 Kelas KUPS"),
              h("span", { style: { color: "var(--color-primary)" } }, formatNum(Number(selectedData.count_platinum || 0) + Number(selectedData.count_emas || 0)) + " Gold & Platinum")
            ),
            renderTierBar(h, selectedData),
            h(
              "div",
              { style: { display: "flex", flexWrap: "wrap", gap: "0.35rem", marginTop: "0.55rem" } },
              renderTierBadge(h, "PLATINUM", selectedData.count_platinum || 0),
              renderTierBadge(h, "EMAS", selectedData.count_emas || 0),
              renderTierBadge(h, "PERAK", selectedData.count_perak || 0),
              renderTierBadge(h, "BIRU", selectedData.count_biru || 0)
            )
          ),
          tops.length > 0
            ? h(
                "div",
                null,
                h("div", { style: { fontSize: "0.78rem", fontWeight: 600, marginBottom: "0.45rem" } }, "Komoditas Unggulan (NTE Rupiah)"),
                h(
                  "div",
                  { style: { display: "flex", flexDirection: "column", gap: "0.38rem" } },
                  tops.slice(0, 5).map(function (c) {
                    return h(
                      "button",
                      {
                        key: c.komoditas,
                        type: "button",
                        onClick: function () {
                          setMetric("komoditas");
                          setActiveKomoditas(c.komoditas);
                        },
                        style: {
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "0.5rem",
                          padding: "0.45rem 0.65rem",
                          borderRadius: "0.65rem",
                          border: "1px solid var(--border)",
                          background: "var(--color-neutral-2)",
                          cursor: "pointer",
                          textAlign: "left",
                          fontSize: "0.8rem"
                        }
                      },
                      h(
                        "span",
                        { style: { fontWeight: 500 } },
                        titleCaseWords(c.komoditas),
                        h("span", { style: { marginLeft: "0.4rem", fontSize: "0.72rem", color: "var(--muted-foreground)" } }, "(" + categoryShortLabel(c.kategori) + ")")
                      ),
                      h("span", { style: { fontWeight: 600, fontVariantNumeric: "tabular-nums", color: "var(--color-primary)" } }, formatRpShort(c.total_nilai))
                    );
                  })
                )
              )
            : null,
          h(
            "div",
            { style: { display: "flex", flexDirection: "column", gap: "0.45rem", marginTop: "auto", paddingTop: "0.4rem" } },
            dbProv
              ? h(
                  "button",
                  {
                    type: "button",
                    className: "phd-btn phd-btn-primary",
                    onClick: function () { PHD.go("#/direktori?prov=" + encodeURIComponent(dbProv)); }
                  },
                  "Lihat Direktori SK & Luas Lahan " + selectedProv.name
                )
              : null,
            dbProv
              ? h(
                  "button",
                  {
                    type: "button",
                    className: "phd-btn",
                    onClick: function () { PHD.go("#/progres?prov=" + encodeURIComponent(dbProv)); }
                  },
                  "Cek Nominasi KUPS Siap Naik Kelas"
                )
              : null,
            selectedCurated && selectedCurated.count > 0
              ? h(
                  "button",
                  {
                    type: "button",
                    className: "phd-btn",
                    onClick: function () { PHD.go("#/katalog?prov=" + encodeURIComponent(selectedProv.id)); }
                  },
                  "Buka " + formatNum(selectedCurated.count) + " Produk Kurasi di Katalog"
                )
              : null
          )
        )
      );
    }

    var kpi = overview.kpi || SNAP.overview.kpi;
    var heroSection = h(
      "div",
      { className: "phd-hero" },
      h(
        "section",
        { className: "phd-hero-inner" },
        h(
          "div",
          { className: "phd-hero-top" },
          h(
            "span",
            { className: "phd-hero-badge" },
            h("span", { className: "phd-dot-signal", "aria-hidden": "true" }),
            "Peta Data Terpadu · GoKUPS x Pesona Hub Digi"
          ),
          h(
            "span",
            { className: "phd-live-pill" },
            "SUDAH DIKETAHUI · ",
            liveStatus === "live" ? "Tersambung Live API kups.ditpps.com" : "Data Terverifikasi GoKUPS Ditjen PS"
          )
        ),
        h(
          "div",
          { className: "phd-hero-grid" },
          h(
            "div",
            { className: "phd-hero-copy" },
            h("h1", { className: "phd-hero-title" }, "Data KUPS & Produk Perhutanan Sosial, dari Aceh sampai Papua."),
            h(
              "p",
              { className: "phd-hero-desc" },
              "Mengintegrasikan data populasi 16.822 KUPS pemegang SK resmi, Nilai Transaksi Ekonomi (Rupiah), dan progres 4 kelas KUPS dengan 295 produk kurasi siap kerja sama di etalase Pesona Hub Digi."
            ),
            h(
              "div",
              { className: "phd-mode-bar", role: "tablist", "aria-label": "Mode peta data" },
              h(
                "button",
                {
                  type: "button",
                  role: "tab",
                  "aria-selected": mode === "terpadu",
                  className: "phd-mode-btn" + (mode === "terpadu" ? " is-active" : ""),
                  onClick: function () { setMode("terpadu"); }
                },
                "Data Nasional GoKUPS (16.822 KUPS · Rp 6,03 T)"
              ),
              h(
                "button",
                {
                  type: "button",
                  role: "tab",
                  "aria-selected": mode === "etalase",
                  className: "phd-mode-btn" + (mode === "etalase" ? " is-active" : ""),
                  onClick: function () { setMode("etalase"); }
                },
                "Peta Etalase Produk Kurasi (295 Produk)"
              )
            )
          ),
          h(
            "dl",
            { className: "phd-hero-kpis" },
            h(
              "div",
              null,
              h("dt", { className: "phd-hero-kpi-val" }, formatRpShort(kpi.total_nilai_ekonomi)),
              h("dd", { className: "phd-hero-kpi-lbl" }, "Nilai Transaksi Ekonomi")
            ),
            h(
              "div",
              null,
              h("dt", { className: "phd-hero-kpi-val" }, formatNum(kpi.total_kups)),
              h("dd", { className: "phd-hero-kpi-lbl" }, "Unit KUPS · " + formatNum(kpi.total_kps) + " SK")
            ),
            h(
              "div",
              null,
              h("dt", { className: "phd-hero-kpi-val" }, formatNum(totalGoldPlat)),
              h("dd", { className: "phd-hero-kpi-lbl" }, "KUPS Gold & Platinum")
            ),
            h(
              "div",
              null,
              h("dt", { className: "phd-hero-kpi-val" }, formatNum(PHD.catalog ? PHD.catalog.count : 295)),
              h("dd", { className: "phd-hero-kpi-lbl" }, "Produk Kurasi Etalase")
            )
          )
        )
      )
    );

    if (mode === "etalase") {
      return h(
        React.Fragment,
        null,
        heroSection,
        h(
          "div",
          { style: { marginTop: "-2rem" } },
          h(PHD.OrigPetaPage, { rootW: rootW, params: params })
        )
      );
    }

    var stageHeight = Math.round(Math.max(320, Math.min(520, (Math.min(rootW, 1256) / 1000) * 381.7 + 56)));
    var lonLines = [100, 105, 110, 115, 120, 125, 130, 135, 140];
    var latLines = [5, -5, -10];

    return h(
      React.Fragment,
      null,
      heroSection,
      h(
        "main",
        { className: "phd-main" },
        /* 1. ELEVATED MAP CARD */
        h(
          "section",
          { className: "phd-surface-card", "aria-label": "Peta Sebaran KUPS dan Nilai Ekonomi 38 Provinsi" },
          /* Primary lens toolbar */
          h(
            "div",
            { className: "phd-toolbar" },
            h(
              "div",
              { className: "phd-pill-row", role: "group", "aria-label": "Lensa indikator peta" },
              [
                { id: "nte", label: "Nilai Ekonomi (NTE Rp)" },
                { id: "kups", label: "Populasi KUPS (16.822)" },
                { id: "gold_plat", label: "Kelas Gold & Platinum (" + formatNum(totalGoldPlat) + ")" },
                { id: "komoditas", label: "Sebaran Komoditas Live" }
              ].map(function (item) {
                return h(
                  "button",
                  {
                    key: item.id,
                    type: "button",
                    className: "phd-pill" + (metric === item.id ? " is-active" : ""),
                    onClick: function () { setMetric(item.id); }
                  },
                  item.label
                );
              })
            ),
            h(
              "div",
              { style: { display: "flex", alignItems: "center", gap: "0.5rem", flexShrink: 0 } },
              h(
                "select",
                {
                  className: "phd-select",
                  "aria-label": "Pilih provinsi",
                  value: selectedSlug || "",
                  onChange: function (e) { setSelectedSlug(e.target.value || null); }
                },
                h("option", { value: "" }, "Semua Provinsi (38)"),
                PHD.provinces
                  .slice()
                  .sort(function (a, b) { return a.name.localeCompare(b.name, "id"); })
                  .map(function (p) {
                    var cnt = (bySlug[p.id] && bySlug[p.id].total_kups) || 0;
                    return h("option", { key: p.id, value: p.id }, p.name + " (" + formatNum(cnt) + " KUPS)");
                  })
              )
            )
          ),
          /* Secondary filter bar: Category OR Live Commodity distribution */
          metric !== "komoditas"
            ? h(
                "div",
                { className: "phd-toolbar-sub" },
                h(
                  "div",
                  { className: "phd-pill-row" },
                  h(
                    "button",
                    {
                      type: "button",
                      className: "phd-pill" + (categoryFilter === "ALL" ? " is-active" : ""),
                      onClick: function () { setCategoryFilter("ALL"); }
                    },
                    "Semua Sektor Non-Karbon"
                  ),
                  categoriesSummary.map(function (cat) {
                    var key = String(cat.kategori_komoditas || "").toUpperCase();
                    return h(
                      "button",
                      {
                        key: key,
                        type: "button",
                        className: "phd-pill" + (categoryFilter === key ? " is-active" : ""),
                        onClick: function () { setCategoryFilter(categoryFilter === key ? "ALL" : key); }
                      },
                      categoryShortLabel(cat.kategori_komoditas),
                      h("span", { className: "phd-pill-count" }, formatRpShort(cat.total_nilai) + " · " + cat.komoditas_count + " komoditas")
                    );
                  })
                ),
                h("span", { className: "phd-claim-tag" }, "SUDAH DIKETAHUI · Fokus HHBK, HHK & Ekowisata (Karbon di SIREMI)")
              )
            : h(
                "div",
                { className: "phd-toolbar-sub" },
                h(
                  "div",
                  { className: "phd-pill-row" },
                  ["BIJI KOPI", "TBS", "JAGUNG", "GETAH", "MADU", "KAKAO", "GULA AREN", "WISATA ALAM"].map(function (kom) {
                    return h(
                      "button",
                      {
                        key: kom,
                        type: "button",
                        className: "phd-pill" + (activeKomoditas === kom ? " is-active" : ""),
                        onClick: function () { setActiveKomoditas(kom); }
                      },
                      titleCaseWords(kom)
                    );
                  }),
                  h(
                    "select",
                    {
                      className: "phd-select",
                      "aria-label": "Pilih komoditas lainnya",
                      value: activeKomoditas,
                      onChange: function (e) { setActiveKomoditas(e.target.value); }
                    },
                    topCommodityOptions.map(function (c) {
                      return h(
                        "option",
                        { key: c.komoditas, value: c.komoditas },
                        titleCaseWords(c.komoditas) + " (" + formatRpShort(c.total_nilai) + ")"
                      );
                    })
                  )
                ),
                commData && commData.summary
                  ? h(
                      "div",
                      { style: { fontSize: "0.8rem", color: "var(--muted-foreground)" } },
                      commLoading ? "Memuat sebaran komoditas..." : (
                        titleCaseWords(commData.summary.komoditas) + ": " +
                        formatRpShort(commData.summary.total_nilai) + " di " +
                        formatNum(commData.summary.provinsi_count) + " provinsi (" +
                        formatNum(commData.summary.lembaga_count) + " KPS)"
                      )
                    )
                  : null
              ),
          /* Interactive SVG Map Stage */
          h(
            "div",
            {
              ref: stageRef,
              className: "phd-map-stage",
              style: { height: stageHeight + "px", cursor: view.k > 1.02 ? "grab" : "default" },
              onPointerDown: onStagePointerDown,
              onPointerMove: onStagePointerMove,
              onPointerUp: onStagePointerUp,
              onPointerLeave: function () { setHoveredSlug(null); onStagePointerUp(); }
            },
            h(
              "svg",
              {
                viewBox: "0 -24 1000 420",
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
                  { "aria-hidden": "true", pointerEvents: "none" },
                  lonLines.map(function (lon) {
                    var x = PHD.lonToX(lon);
                    return h("line", { key: "lon-" + lon, x1: x, x2: x, y1: -60, y2: 430, stroke: "var(--color-graticule)", strokeWidth: 1, vectorEffect: "non-scaling-stroke" });
                  }),
                  latLines.map(function (lat) {
                    var y = PHD.latToY(lat);
                    return h("line", { key: "lat-" + lat, x1: -60, x2: 1060, y1: y, y2: y, stroke: "var(--color-graticule)", strokeWidth: 1, vectorEffect: "non-scaling-stroke" });
                  }),
                  h("line", { x1: -60, x2: 1060, y1: PHD.latToY(0), y2: PHD.latToY(0), stroke: "var(--color-land-edge)", strokeWidth: 1, strokeDasharray: "5 5", vectorEffect: "non-scaling-stroke" })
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
                    stroke: "var(--color-land-edge)",
                    strokeWidth: 0.85,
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
                      strokeWidth: 6.5,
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
            /* Floating Province Flag Pills (when unzoomed) */
            view.k <= 1.15
              ? h(
                  "div",
                  { style: { position: "absolute", inset: 0, pointerEvents: "none", zIndex: 15 } },
                  flagItems.map(function (item) {
                    var leftPct = (item.ax / 1000) * 100;
                    var topPct = ((item.ay + 24) / 420) * 100;
                    if (isDesktop && selectedSlug && leftPct > 68) return null;
                    return h(
                      "button",
                      {
                        key: item.id,
                        type: "button",
                        className: "phd-map-flag" + (selectedSlug === item.id ? " is-selected" : ""),
                        style: { left: leftPct.toFixed(2) + "%", top: topPct.toFixed(2) + "%" },
                        onPointerEnter: function () { setHoveredSlug(item.id); },
                        onPointerLeave: function () { setHoveredSlug(null); },
                        onClick: function (e) {
                          e.stopPropagation();
                          setSelectedSlug(selectedSlug === item.id ? null : item.id);
                        }
                      },
                      h("span", { className: "phd-map-flag-dot" }, provShortLabel(item.id, item.name)),
                      h("span", null, item.topLabel),
                      h("span", { style: { opacity: 0.78, fontVariantNumeric: "tabular-nums" } }, formatMetricShort(item.val))
                    );
                  })
                )
              : null,
            /* Reset pill when zoomed or selected */
            (view.k > 1.05 || selectedSlug)
              ? h(
                  "button",
                  {
                    type: "button",
                    className: "phd-btn",
                    style: { position: "absolute", top: "0.9rem", left: "0.9rem", zIndex: 32, background: "rgba(255,255,255,0.94)", boxShadow: "0 4px 12px rgba(0,0,0,0.08)" },
                    onClick: resetMap
                  },
                  "Seluruh Indonesia"
                )
              : null,
            /* Helper hint bottom-left */
            !selectedSlug && !hoveredProv && rootW >= 720
              ? h(
                  "div",
                  {
                    style: {
                      position: "absolute",
                      left: "1rem",
                      bottom: "1rem",
                      zIndex: 20,
                      pointerEvents: "none",
                      borderRadius: "999px",
                      border: "1px solid var(--border)",
                      background: "rgba(255,255,255,0.88)",
                      padding: "0.35rem 0.85rem",
                      fontSize: "0.8rem",
                      color: "var(--muted-foreground)"
                    }
                  },
                  "Arahkan kursor ke provinsi untuk ringkasan NTE & kelas KUPS, klik untuk detail wilayah"
                )
              : null,
            /* Zoom Buttons */
            h(
              "div",
              {
                className: "phd-map-zoom",
                style: { right: isDesktop && selectedProv ? "384px" : "16px" },
                onPointerDown: function (e) { e.stopPropagation(); }
              },
              h("button", { type: "button", "aria-label": "Perbesar peta", onClick: function () { zoomBy(1.5); } }, "+"),
              h("button", { type: "button", "aria-label": "Perkecil peta", onClick: function () { zoomBy(1 / 1.5); } }, "-"),
              h("button", { type: "button", "aria-label": "Reset tampilan peta", onClick: resetMap, style: { fontSize: "0.78rem" } }, "1:1")
            ),
            /* Cursor-following Hover Card */
            hoveredProv && hoveredData
              ? (function () {
                  var boxW = 296;
                  var maxW = (mousePos.w || 960) - (isDesktop && selectedProv ? 388 : 16);
                  var left = mousePos.x + 20 + boxW > maxW ? Math.max(12, mousePos.x - boxW - 16) : mousePos.x + 20;
                  var top = Math.max(12, Math.min((mousePos.h || stageHeight) - 190, mousePos.y - 24));
                  var hTops = (hoveredData.top_commodities || []).filter(function (c) { return !isCarbonText(c.komoditas); });
                  var hCurated = (PHD.curatedByProv && PHD.curatedByProv[hoveredProv.id]) || { count: 0 };
                  return h(
                    "div",
                    { className: "phd-map-hover", style: { left: left + "px", top: top + "px" } },
                    h(
                      "div",
                      { style: { display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "0.5rem" } },
                      h("strong", { style: { fontSize: "0.98rem" } }, hoveredProv.name),
                      h("span", { style: { fontSize: "0.82rem", fontWeight: 700, color: "var(--color-primary)" } }, formatMetricShort(metricValues[hoveredProv.id]))
                    ),
                    h(
                      "div",
                      { style: { marginTop: "0.4rem", fontSize: "0.78rem", color: "var(--muted-foreground)", display: "flex", justifyContent: "space-between" } },
                      h("span", null, formatNum(hoveredData.total_kups) + " Unit KUPS"),
                      h("span", null, formatNum(hCurated.count) + " Produk Etalase")
                    ),
                    h("div", { style: { marginTop: "0.5rem" } }, renderTierBar(h, hoveredData)),
                    h(
                      "div",
                      { style: { marginTop: "0.45rem", display: "flex", justifyContent: "space-between", fontSize: "0.72rem", color: "var(--muted-foreground)" } },
                      h("span", null, "Plat: " + formatNum(hoveredData.count_platinum)),
                      h("span", null, "Gold: " + formatNum(hoveredData.count_emas)),
                      h("span", null, "Perak: " + formatNum(hoveredData.count_perak)),
                      h("span", null, "Biru: " + formatNum(hoveredData.count_biru))
                    ),
                    hTops.length > 0
                      ? h(
                          "div",
                          { style: { marginTop: "0.55rem", paddingTop: "0.5rem", borderTop: "1px solid var(--border)", fontSize: "0.75rem" } },
                          "Unggulan: ",
                          h("strong", null, hTops.slice(0, 3).map(function (c) { return titleCaseWords(c.komoditas); }).join(", "))
                        )
                      : null
                  );
                })()
              : null,
            /* Desktop Floating Right Detail Panel */
            isDesktop && selectedProv ? h("aside", { className: "phd-map-panel-desktop" }, renderSelectedPanel()) : null
          ),
          /* Legend Footer */
          h(
            "div",
            { className: "phd-legend-bar" },
            h(
              "div",
              { style: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.6rem" } },
              h("span", { style: { fontWeight: 600 } }, "Skala Peta:"),
              h(
                "span",
                { style: { display: "inline-flex", alignItems: "center", gap: "0.3rem" } },
                h("span", { className: "phd-ramp-swatch", style: { background: "var(--color-land)" } }),
                "0"
              ),
              bins.map(function (b, idx) {
                var next = bins[idx + 1];
                var lbl = next ? formatMetricShort(b) + " s/d " + formatMetricShort(next) : ">= " + formatMetricShort(b);
                return h(
                  "span",
                  { key: idx, style: { display: "inline-flex", alignItems: "center", gap: "0.3rem" } },
                  h("span", { className: "phd-ramp-swatch", style: { background: getRampColor(b, bins) } }),
                  lbl
                );
              })
            ),
            h(
              "span",
              { style: { color: "var(--muted-foreground)", fontSize: "0.78rem" } },
              "Catatan satuan: Peringkat lintas komoditas memakai NTE (Rupiah) agar tidak menjumlahkan Kg, Liter, dan Tiket."
            )
          ),
          /* Mobile Inline Selected Province Panel */
          !isDesktop && selectedProv ? h("div", { className: "phd-map-panel-mobile" }, renderSelectedPanel()) : null
        ),

        /* 2. ETALASE PRODUK KURASI (Integrasi langsung dengan ProductCard & Ajukan Kerja Sama) */
        h(
          "section",
          { className: "phd-section" },
          h(
            "div",
            { className: "phd-section-head" },
            h(
              "div",
              null,
              h("span", { className: "phd-claim-tag" }, "SUDAH DIKETAHUI · Kurasi Wajib Sebelum Tayang"),
              h(
                "h2",
                { className: "phd-section-title", style: { marginTop: "0.35rem" } },
                selectedProv
                  ? "Etalase Produk Kurasi di " + selectedProv.name
                  : "Produk Unggulan KUPS Gold & Platinum Siap Kerja Sama"
              ),
              h(
                "p",
                { className: "phd-section-sub" },
                selectedProv
                  ? "Produk yang telah lolos kurasi foto & profil oleh Balai PS / Pendamping di provinsi ini. Klik kartu untuk detail atau Ajukan Kerja Sama."
                  : "Contoh produk terkurasi dari KUPS kelas Gold dan Platinum di Pesona Hub Digi. Klik kartu produk untuk membuka detail dan alur Ajukan Kerja Sama."
              )
            ),
            h(
              "div",
              { style: { display: "flex", gap: "0.5rem" } },
              selectedProv
                ? h(
                    "button",
                    { type: "button", className: "phd-btn", onClick: function () { setSelectedSlug(null); } },
                    "Tampilkan Nasional"
                  )
                : null,
              h(
                "button",
                {
                  type: "button",
                  className: "phd-btn phd-btn-primary",
                  onClick: function () {
                    PHD.go(selectedProv ? "#/katalog?prov=" + encodeURIComponent(selectedProv.id) : "#/katalog");
                  }
                },
                "Buka Katalog Lengkap (295 Produk)"
              )
            )
          ),
          showcasedProducts.length > 0
            ? h(
                "div",
                { className: "phd-product-grid" },
                showcasedProducts.map(function (prod) {
                  return h(PHD.ProductCard, { key: prod.id, p: prod, context: "katalog" });
                })
              )
            : h(
                "div",
                { className: "phd-card", style: { textAlign: "center", padding: "2rem" } },
                h("p", { style: { margin: 0, fontWeight: 500 } }, "Belum ada produk etalase terkurasi di provinsi ini pada sampel katalog saat ini."),
                h(
                  "p",
                  { style: { margin: "0.4rem 0 1rem", fontSize: "0.86rem", color: "var(--muted-foreground)" } },
                  "Data populasi KUPS dari GoKUPS tetap tersedia lengkap dan siap dikurasi oleh Admin Balai / Pendamping di CMS."
                ),
                selectedData && selectedData.db_provinsi
                  ? h(
                      "button",
                      {
                        type: "button",
                        className: "phd-btn phd-btn-primary",
                        onClick: function () { PHD.go("#/direktori?prov=" + encodeURIComponent(selectedData.db_provinsi)); }
                      },
                      "Telusuri " + formatNum(selectedData.total_kups) + " KUPS GoKUPS di " + selectedProv.name
                    )
                  : null
              )
        ),

        /* 3. TABEL PERINGKAT NASIONAL 38 PROVINSI */
        h(
          "section",
          { className: "phd-section" },
          h(
            "div",
            { className: "phd-section-head" },
            h(
              "div",
              null,
              h("h2", { className: "phd-section-title" }, "Peringkat & Sebaran Data 38 Provinsi"),
              h(
                "p",
                { className: "phd-section-sub" },
                "Klik baris provinsi untuk menyorot peta, atau buka Direktori SK untuk melihat daftar lembaga KPS dan luasan lahan (hektare)."
              )
            ),
            h(
              "div",
              { style: { display: "flex", flexWrap: "wrap", gap: "0.5rem" } },
              h("input", {
                type: "search",
                className: "phd-input",
                placeholder: "Cari provinsi atau komoditas...",
                value: rankSearch,
                onChange: function (e) { setRankSearch(e.target.value); }
              }),
              h(
                "select",
                {
                  className: "phd-select",
                  "aria-label": "Urutkan tabel provinsi",
                  value: rankSort,
                  onChange: function (e) { setRankSort(e.target.value); }
                },
                h("option", { value: "nte" }, "Urut: Nilai Ekonomi (NTE)"),
                h("option", { value: "kups" }, "Urut: Total Populasi KUPS"),
                h("option", { value: "gold_plat" }, "Urut: KUPS Gold & Platinum"),
                h("option", { value: "etalase" }, "Urut: Produk Etalase Kurasi")
              )
            )
          ),
          h(
            "div",
            { className: "phd-surface-card", style: { boxShadow: "none" } },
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
                    h("th", { className: "phd-num" }, metric === "komoditas" ? "NTE " + titleCaseWords(activeKomoditas) : "Nilai Ekonomi (NTE)"),
                    h("th", { className: "phd-num" }, "Total KUPS"),
                    h("th", null, "Komposisi Kelas (Plat / Gold / Perak / Biru)"),
                    h("th", null, "Komoditas Utama"),
                    h("th", { className: "phd-num" }, "Etalase Kurasi"),
                    h("th", null, "Aksi")
                  )
                ),
                h(
                  "tbody",
                  null,
                  rankingRows.map(function (row, idx) {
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
                            stageRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
                          }
                        }
                      },
                      h("td", { style: { color: "var(--muted-foreground)", fontWeight: 600 } }, idx + 1),
                      h("td", { style: { fontWeight: 600 } }, row.name),
                      h("td", { className: "phd-num", style: { fontWeight: 600, color: "var(--color-primary)" } }, formatRpShort(row.nte)),
                      h("td", { className: "phd-num" }, formatNum(row.totalKups)),
                      h(
                        "td",
                        { style: { minWidth: "210px" } },
                        renderTierBar(h, row),
                        h(
                          "div",
                          { style: { marginTop: "0.28rem", fontSize: "0.73rem", color: "var(--muted-foreground)" } },
                          row.platinum + " Plat · " + row.emas + " Gold · " + row.perak + " Perak · " + row.biru + " Biru"
                        )
                      ),
                      h("td", null, row.topComm),
                      h("td", { className: "phd-num" }, formatNum(row.curatedCount) + " produk"),
                      h(
                        "td",
                        { onClick: function (e) { e.stopPropagation(); } },
                        row.dbProv
                          ? h(
                              "button",
                              {
                                type: "button",
                                className: "phd-btn",
                                style: { padding: "0.26rem 0.65rem", fontSize: "0.76rem" },
                                onClick: function () { PHD.go("#/direktori?prov=" + encodeURIComponent(row.dbProv)); }
                              },
                              "Direktori SK"
                            )
                          : h("span", { style: { color: "var(--muted-foreground)", fontSize: "0.76rem" } }, "-")
                      )
                    );
                  })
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
      React.Fragment,
      null,
      /* Canopy Hero */
      h(
        "div",
        { className: "phd-hero" },
        h(
          "section",
          { className: "phd-hero-inner" },
          h(
            "div",
            { className: "phd-hero-top" },
            h(
              "span",
              { className: "phd-hero-badge" },
              h("span", { className: "phd-dot-signal", "aria-hidden": "true" }),
              "Direktori KUPS & Traceability SK · Sinkronisasi GoKUPS"
            ),
            h(
              "span",
              { className: "phd-live-pill" },
              "SUDAH DIKETAHUI · ",
              isLive ? "Query Live Database GoKUPS Ditjen PS" : "Mode Snapshot Offline"
            )
          ),
          h(
            "div",
            { className: "phd-hero-grid" },
            h(
              "div",
              { className: "phd-hero-copy" },
              h("h1", { className: "phd-hero-title" }, "Direktori Lembaga Pemegang SK & Unit Usaha KUPS."),
              h(
                "p",
                { className: "phd-hero-desc" },
                "Seluruh profil kelompok usaha, Nomor SK Perhutanan Sosial, skema kelola, Balai PS pembina, dan luas areal (hektare) untuk mendukung informasi traceability di Pesona Hub Digi tanpa input KUPS manual."
              ),
              h(
                "div",
                { className: "phd-mode-bar", role: "tablist" },
                h(
                  "button",
                  {
                    type: "button",
                    role: "tab",
                    "aria-selected": tab === "lembaga",
                    className: "phd-mode-btn" + (tab === "lembaga" ? " is-active" : ""),
                    onClick: function () { setTab("lembaga"); setPage(1); }
                  },
                  "Lembaga Pemegang SK / KPS (" + formatNum(kpi.total_kps) + ")"
                ),
                h(
                  "button",
                  {
                    type: "button",
                    role: "tab",
                    "aria-selected": tab === "unit",
                    className: "phd-mode-btn" + (tab === "unit" ? " is-active" : ""),
                    onClick: function () { setTab("unit"); setPage(1); }
                  },
                  "Leaderboard Unit KUPS Aktif Transaksi (4.036)"
                )
              )
            ),
            h(
              "dl",
              { className: "phd-hero-kpis" },
              h("div", null, h("dt", { className: "phd-hero-kpi-val" }, formatNum(kpi.total_kps)), h("dd", { className: "phd-hero-kpi-lbl" }, "Lembaga KPS Ber-SK")),
              h("div", null, h("dt", { className: "phd-hero-kpi-val" }, formatNum(kpi.total_kups)), h("dd", { className: "phd-hero-kpi-lbl" }, "Total Unit KUPS")),
              h("div", null, h("dt", { className: "phd-hero-kpi-val" }, "4.036"), h("dd", { className: "phd-hero-kpi-lbl" }, "KUPS Aktif Transaksi")),
              h("div", null, h("dt", { className: "phd-hero-kpi-val" }, formatRpShort(kpi.total_nilai_ekonomi)), h("dd", { className: "phd-hero-kpi-lbl" }, "Total Nilai Ekonomi"))
            )
          )
        )
      ),
      /* Main Elevated Card */
      h(
        "main",
        { className: "phd-main" },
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
                "Unduh CSV Resmi"
              )
            )
          ),
          /* Sub-bar: Result count, view toggle, sort */
          h(
            "div",
            { className: "phd-toolbar-sub" },
            h(
              "div",
              { style: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.6rem", fontSize: "0.84rem" } },
              h(
                "span",
                null,
                loading ? "Memuat data GoKUPS..." : ("Menampilkan " + formatNum(rows.length) + " dari total " + formatNum(meta.total) + (tab === "lembaga" ? " Lembaga Pemegang SK" : " Unit KUPS Aktif"))
              ),
              h("span", { className: "phd-claim-tag is-rec" }, "REKOMENDASI · Traceability SK & Luas Areal (Ha)")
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
      React.Fragment,
      null,
      /* Canopy Hero */
      h(
        "div",
        { className: "phd-hero" },
        h(
          "section",
          { className: "phd-hero-inner" },
          h(
            "div",
            { className: "phd-hero-top" },
            h(
              "span",
              { className: "phd-hero-badge" },
              h("span", { className: "phd-dot-signal", "aria-hidden": "true" }),
              "Progres Kelas KUPS · SK Dirjen PS No. 32/2022"
            ),
            h("span", { className: "phd-live-pill" }, "SUDAH DIKETAHUI · Prioritas Awal Etalase: KUPS Gold & Platinum")
          ),
          h(
            "div",
            { className: "phd-hero-grid" },
            h(
              "div",
              { className: "phd-hero-copy" },
              h("h1", { className: "phd-hero-title" }, "Monitoring Klasifikasi, 15 Kriteria, & Radar Naik Kelas."),
              h(
                "p",
                { className: "phd-hero-desc" },
                "Memetakan 1.719 KUPS Perak yang sudah siap naik ke Gold (Emas) untuk memperluas pasokan etalase Pesona Hub Digi, lengkap dengan checklist 5 indikator bukti dan rincian transaksi per satuan komoditas."
              ),
              h(
                "div",
                { className: "phd-mode-bar", role: "tablist" },
                [
                  { id: "radar", label: "Radar KUPS Siap Naik Kelas" },
                  { id: "kriteria", label: "15 Kriteria & Analisis Bottleneck" },
                  { id: "provinsi", label: "Rekapitulasi Kelas 38 Provinsi" }
                ].map(function (t) {
                  return h(
                    "button",
                    {
                      key: t.id,
                      type: "button",
                      role: "tab",
                      "aria-selected": subTab === t.id,
                      className: "phd-mode-btn" + (subTab === t.id ? " is-active" : ""),
                      onClick: function () { setSubTab(t.id); }
                    },
                    t.label
                  );
                })
              )
            ),
            h(
              "dl",
              { className: "phd-hero-kpis" },
              h("div", null, h("dt", { className: "phd-hero-kpi-val" }, formatNum(summary.platinum)), h("dd", { className: "phd-hero-kpi-lbl" }, "Platinum (0,9%)")),
              h("div", null, h("dt", { className: "phd-hero-kpi-val" }, formatNum(summary.emas)), h("dd", { className: "phd-hero-kpi-lbl" }, "Gold / Emas (9,8%)")),
              h("div", null, h("dt", { className: "phd-hero-kpi-val" }, formatNum(summary.perak)), h("dd", { className: "phd-hero-kpi-lbl" }, "Silver / Perak (38,5%)")),
              h("div", null, h("dt", { className: "phd-hero-kpi-val" }, formatNum(summary.biru)), h("dd", { className: "phd-hero-kpi-lbl" }, "Blue / Biru (50,9%)"))
            )
          )
        )
      ),

      h(
        "main",
        { className: "phd-main" },
        /* 4 Tier Overview Cards */
        h(
          "section",
          { className: "phd-grid-4", style: { marginBottom: "1.5rem" } },
          tierCards.map(function (tc) {
            var isEtalaseFocus = tc.key === "PLATINUM" || tc.key === "EMAS";
            return h(
              "div",
              { key: tc.key, className: "phd-surface-card", style: { padding: "1.15rem 1.25rem" } },
              h(
                "div",
                { style: { display: "flex", justifyContent: "space-between", alignItems: "center" } },
                renderTierBadge(h, tc.key),
                h("span", { style: { fontSize: "0.78rem", fontWeight: 600, color: "var(--muted-foreground)" } }, tc.pct + " nasional")
              ),
              h("div", { style: { marginTop: "0.65rem", fontSize: "1.85rem", fontWeight: 700, fontVariantNumeric: "tabular-nums" } }, formatNum(tc.count) + " KUPS"),
              h("div", { style: { marginTop: "0.2rem", fontSize: "0.78rem", fontWeight: 600, color: isEtalaseFocus ? "var(--color-primary)" : "var(--foreground)" } }, tc.syarat),
              h("p", { style: { margin: "0.4rem 0 0", fontSize: "0.78rem", color: "var(--muted-foreground)", lineHeight: 1.45 } }, tc.note)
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
                { className: "phd-grid-3", style: { marginBottom: "1.5rem" } },
                [
                  {
                    target: "PERAK",
                    from: "BIRU",
                    title: "Pipeline Blue (Biru) ke Silver (Perak)",
                    headline: formatNum(pStats.biru_to_perak.sangat_siap) + " Sangat Siap",
                    sub: formatNum(pStats.biru_to_perak.potensial) + " potensial dari " + formatNum(pStats.biru_to_perak.total) + " KUPS Biru",
                    desc: "Telah memenuhi SK, potensi, RKPS, produk, dan mulai mencatat nilai transaksi ekonomi."
                  },
                  {
                    target: "EMAS",
                    from: "PERAK",
                    title: "Pipeline Silver (Perak) ke Gold (Emas)",
                    headline: formatNum(pStats.perak_to_emas.sangat_siap) + " Sangat Siap Masuk Gold",
                    sub: formatNum(pStats.perak_to_emas.potensial) + " potensial dari " + formatNum(pStats.perak_to_emas.total) + " KUPS Perak",
                    desc: "Kandidat prioritas untuk dikurasi Balai PS / Pendamping agar layak tayang di etalase Pesona Hub Digi."
                  },
                  {
                    target: "PLATINUM",
                    from: "EMAS",
                    title: "Pipeline Gold (Emas) ke Audit Platinum",
                    headline: formatNum(pStats.emas_to_platinum.kandidat_audit) + " Kandidat Layak Audit",
                    sub: "Dari " + formatNum(pStats.emas_to_platinum.total) + " KUPS kelas Gold saat ini",
                    desc: "Memiliki rekam transaksi ekonomi tinggi & pasar lintas provinsi/ekspor, siap verifikasi faktual Dirjen PS."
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
                        h("span", { style: { fontSize: "0.8rem", color: "var(--muted-foreground)" } }, "ke"),
                        renderTierBadge(h, pl.target)
                      ),
                      active ? h("span", { className: "phd-claim-tag" }, "Aktif") : null
                    ),
                    h("div", { style: { marginTop: "0.75rem", fontSize: "1.35rem", fontWeight: 700, color: "var(--color-primary)" } }, pl.headline),
                    h("div", { style: { marginTop: "0.15rem", fontSize: "0.8rem", fontWeight: 500 } }, pl.sub),
                    h("p", { style: { margin: "0.45rem 0 0", fontSize: "0.78rem", color: "var(--muted-foreground)", lineHeight: 1.45 } }, pl.desc)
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
                        h("th", null, "Kriteria & Penjelasan (SK Dirjen PS No. 32/2022)"),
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
