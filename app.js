/* Safe Zone การเงิน — 3-Tab Toolkit (Checklist • Tax Calc • Welfare Gap) & 0-Baht Counter */
(function () {
  const COUNTER_NAMESPACE = "safezone-peet2208-2569";
  const COUNTER_BASE = "https://abacus.jasoncameron.dev";
  const STORAGE_KEY = "safezone_tax2569_checked_v1";
  const SESSION_HIT_KEY = "safezone_session_counted_v1";
  const VALID_TABS = ["checklist", "tax", "health"];

  const params = new URLSearchParams(window.location.search);
  const isOwnerStats = params.get("stats") === "1";
  const srcParam = (params.get("src") || "").toLowerCase();
  const trackedTabsInSession = new Set();

  function formatTHB(num) {
    return Math.round(num).toLocaleString("th-TH");
  }

  function safeNum(val) {
    const n = parseFloat(val);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  function safeFetch(url) {
    return fetch(url, { mode: "cors", cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
  }

  function trackEvent(metricKey) {
    if (isOwnerStats) return;
    const url = `${COUNTER_BASE}/hit/${COUNTER_NAMESPACE}/${metricKey}`;
    try {
      fetch(url, { mode: "cors", method: "GET", keepalive: true, cache: "no-store" }).catch(() => {});
    } catch (_) {
      fetch(url, { mode: "cors", cache: "no-store" }).catch(() => {});
    }
  }

  function recordPageVisit() {
    if (isOwnerStats) return;
    try {
      if (sessionStorage.getItem(SESSION_HIT_KEY)) return;
      sessionStorage.setItem(SESSION_HIT_KEY, "1");
    } catch (_) {}
    safeFetch(`${COUNTER_BASE}/hit/${COUNTER_NAMESPACE}/scans`);
    if (srcParam === "car") {
      safeFetch(`${COUNTER_BASE}/hit/${COUNTER_NAMESPACE}/car_scans`);
    }
  }

  function trackTabView(tabName) {
    if (isOwnerStats) return;
    if (tabName !== "tax" && tabName !== "health") return;
    if (trackedTabsInSession.has(tabName)) return;
    trackedTabsInSession.add(tabName);
    trackEvent(`tab_${tabName}`);
  }

  async function loadOwnerStats() {
    const panel = document.getElementById("owner-stats-panel");
    if (!panel) return;
    panel.classList.add("is-visible");

    const metrics = [
      { key: "car_scans", el: "stat-car-scans" },
      { key: "scans", el: "stat-total-scans" },
      { key: "saves", el: "stat-saves" },
      { key: "fb_follow", el: "stat-fb-follow" },
      { key: "fb_chat", el: "stat-fb-chat" },
      { key: "tab_tax", el: "stat-tab-tax" },
      { key: "tab_health", el: "stat-tab-health" },
    ];

    await Promise.all(
      metrics.map(async ({ key, el }) => {
        const node = document.getElementById(el);
        if (!node) return;
        const data = await safeFetch(`${COUNTER_BASE}/get/${COUNTER_NAMESPACE}/${key}`);
        node.textContent = data && typeof data.value === "number" ? data.value.toLocaleString("th-TH") : "0";
      })
    );
  }

  function showToast(msg) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("is-shown");
    window.clearTimeout(toast._timer);
    toast._timer = window.setTimeout(() => {
      toast.classList.remove("is-shown");
    }, 2400);
  }

  /* ============================================================
     Tab Navigation + URL ?tab= Deep-Linking
     ============================================================ */
  function initTabs() {
    const tabBtns = Array.from(document.querySelectorAll(".tab-btn"));
    const tabPanels = Array.from(document.querySelectorAll(".tab-panel"));
    const tabNav = document.querySelector(".tab-nav");

    function activateTab(tabName, options) {
      const target = VALID_TABS.includes(tabName) ? tabName : "checklist";
      const opts = options || {};

      tabBtns.forEach((btn) => {
        const active = btn.getAttribute("data-tab") === target;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
      });

      tabPanels.forEach((panel) => {
        const active = panel.id === `panel-${target}`;
        panel.hidden = !active;
        panel.classList.toggle("is-active", active);
      });

      if (opts.updateUrl) {
        const nextUrl = new URL(window.location.href);
        if (target === "checklist" && !nextUrl.searchParams.has("tab")) {
          // Keep clean root / ?src=car URL when user returns to default tab
        } else {
          nextUrl.searchParams.set("tab", target);
        }
        window.history.replaceState({}, "", nextUrl.toString());
      }

      if (opts.scrollIfNeeded && tabNav && window.scrollY > tabNav.offsetTop) {
        window.scrollTo({ top: Math.max(0, tabNav.offsetTop - 10), behavior: "smooth" });
      }

      trackTabView(target);
    }

    tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const tabName = btn.getAttribute("data-tab") || "checklist";
        activateTab(tabName, { updateUrl: true, scrollIfNeeded: true });
      });
    });

    const initialTab = (params.get("tab") || "checklist").toLowerCase();
    activateTab(initialTab, { updateUrl: false, scrollIfNeeded: false });
  }

  /* ============================================================
     Tab 1: Interactive 2569 Tax Checklist
     ============================================================ */
  function initChecklist() {
    const boxes = Array.from(document.querySelectorAll(".check-box"));
    const progressText = document.getElementById("progress-text");
    const progressFill = document.getElementById("progress-fill");
    const resetBtn = document.getElementById("reset-checklist-btn");

    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    } catch (_) {
      saved = {};
    }

    function updateProgress() {
      const total = boxes.length;
      const done = boxes.filter((b) => b.checked).length;
      if (progressText) progressText.textContent = `เช็กแล้ว ${done} / ${total} รายการ`;
      if (progressFill) {
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;
        progressFill.style.width = `${pct}%`;
      }
    }

    boxes.forEach((box) => {
      if (saved[box.id]) box.checked = true;
      box.addEventListener("change", () => {
        saved[box.id] = box.checked;
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
        } catch (_) {}
        updateProgress();
      });
    });

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        boxes.forEach((box) => {
          box.checked = false;
        });
        saved = {};
        try {
          localStorage.removeItem(STORAGE_KEY);
        } catch (_) {}
        updateProgress();
        showToast("รีเซ็ตช่องติ๊กเรียบร้อยแล้วครับ");
      });
    }

    updateProgress();
  }

  /* ============================================================
     Preset Chips Helper (Shared for Tabs 2 & 3)
     ============================================================ */
  function syncPresetsFor(inputEl) {
    if (!inputEl) return;
    const row = document.querySelector(`.preset-row[data-target="${inputEl.id}"]`);
    if (!row) return;
    const curVal = String(Math.round(safeNum(inputEl.value)));
    row.querySelectorAll(".preset-chip").forEach((chip) => {
      chip.classList.toggle("is-selected", chip.getAttribute("data-val") === curVal);
    });
  }

  function bindPresetChips(onChange) {
    document.querySelectorAll(".preset-row").forEach((row) => {
      const targetId = row.getAttribute("data-target");
      const inputEl = targetId ? document.getElementById(targetId) : null;
      if (!inputEl) return;

      row.querySelectorAll(".preset-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
          inputEl.value = chip.getAttribute("data-val") || "0";
          syncPresetsFor(inputEl);
          onChange();
        });
      });

      inputEl.addEventListener("input", () => {
        syncPresetsFor(inputEl);
        onChange();
      });
    });
  }

  /* ============================================================
     Tab 2: 30-Second Thai 2569 Personal Income Tax Calculator
     ============================================================ */
  function calcThaiProgressiveTax(netIncome) {
    const n = Math.max(0, netIncome);
    const brackets = [
      { limit: 150000, rate: 0.0 },
      { limit: 300000, rate: 0.05 },
      { limit: 500000, rate: 0.1 },
      { limit: 750000, rate: 0.15 },
      { limit: 1000000, rate: 0.2 },
      { limit: 2000000, rate: 0.25 },
      { limit: 5000000, rate: 0.3 },
      { limit: Infinity, rate: 0.35 },
    ];
    let tax = 0;
    let prev = 0;
    let marginalRate = 0;
    for (const b of brackets) {
      if (n > prev) {
        const portion = Math.min(n, b.limit) - prev;
        tax += portion * b.rate;
        marginalRate = b.rate;
        prev = b.limit;
      } else {
        break;
      }
    }
    return { tax: Math.round(tax), marginalRate };
  }

  function initTaxCalculator() {
    const salaryEl = document.getElementById("tax-salary");
    const bonusEl = document.getElementById("tax-bonus");
    const insEl = document.getElementById("tax-existing-ins");
    const otherEl = document.getElementById("tax-other-deduct");
    const sliderEl = document.getElementById("tax-sim-slider");

    if (!salaryEl || !bonusEl || !insEl || !otherEl || !sliderEl) return;

    const autoSummaryEl = document.getElementById("tax-auto-summary");
    const bracketPillEl = document.getElementById("tax-bracket-pill");
    const taxDueEl = document.getElementById("res-tax-due");
    const netIncomeEl = document.getElementById("res-net-income");
    const insQuotaEl = document.getElementById("res-ins-quota");
    const maxSavedEl = document.getElementById("res-max-saved");
    const simAmtEl = document.getElementById("tax-sim-amount");
    const simResEl = document.getElementById("tax-sim-result");
    const adviceEl = document.getElementById("tax-advice-note");

    function updateTaxCalc() {
      const monthlySalary = safeNum(salaryEl.value);
      const annualBonus = safeNum(bonusEl.value);
      const existingInsRaw = safeNum(insEl.value);
      const existingInsCapped = Math.min(existingInsRaw, 100000);
      const otherDeduct = safeNum(otherEl.value);

      const annualIncome = monthlySalary * 12 + annualBonus;
      const expenseDeduct = Math.min(annualIncome * 0.5, 100000);
      const personalDeduct = 60000;
      // 2569 Social Security Sec. 33 cap: 17,500 THB/mo * 5% * 12 = 10,500 THB/yr
      const ssoDeduct = Math.round(Math.min(Math.min(monthlySalary, 17500) * 0.05 * 12, 10500));

      const totalDeduct = personalDeduct + ssoDeduct + existingInsCapped + otherDeduct;
      const netIncome = Math.max(0, annualIncome - expenseDeduct - totalDeduct);
      const baseResult = calcThaiProgressiveTax(netIncome);

      const remainingInsQuota = Math.max(0, 100000 - existingInsCapped);
      const afterFullQuota = calcThaiProgressiveTax(Math.max(0, netIncome - remainingInsQuota));
      const maxTaxSaved = Math.max(0, baseResult.tax - afterFullQuota.tax);

      // Keep slider max synced to remaining legal insurance deduction quota
      sliderEl.max = String(remainingInsQuota);
      if (safeNum(sliderEl.value) > remainingInsQuota) {
        sliderEl.value = String(remainingInsQuota);
      }
      const simAdd = Math.min(safeNum(sliderEl.value), remainingInsQuota);
      const afterSim = calcThaiProgressiveTax(Math.max(0, netIncome - simAdd));
      const simSaved = Math.max(0, baseResult.tax - afterSim.tax);

      if (autoSummaryEl) {
        autoSummaryEl.textContent = `ค่าใช้จ่าย ${formatTHB(expenseDeduct)} + ส่วนตัว ${formatTHB(personalDeduct)} + ประกันสังคม ${formatTHB(ssoDeduct)} บ.`;
      }

      const pctText = Math.round(baseResult.marginalRate * 100);
      if (bracketPillEl) {
        bracketPillEl.textContent = pctText === 0 ? "ฐานภาษี 0% (ยกเว้น)" : `ฐานภาษี ${pctText}%`;
        bracketPillEl.classList.toggle("is-zero", pctText === 0);
      }
      if (taxDueEl) taxDueEl.textContent = `${formatTHB(baseResult.tax)} บ.`;
      if (netIncomeEl) netIncomeEl.textContent = `เงินได้สุทธิ ${formatTHB(netIncome)} บ.`;
      if (insQuotaEl) insQuotaEl.textContent = `${formatTHB(remainingInsQuota)} บ.`;
      if (maxSavedEl) maxSavedEl.textContent = `${formatTHB(maxTaxSaved)} บ./ปี`;
      if (simAmtEl) simAmtEl.textContent = `${formatTHB(simAdd)} บ./ปี`;

      if (simResEl) {
        if (remainingInsQuota === 0) {
          simResEl.innerHTML = "คุณใช้โควตาประกันชีวิต + สุขภาพครบ 100,000 บ. แล้วครับ (สามารถดูกลุ่มเกษียณ RMF / Thai ESG เพิ่มเติมได้ในแท็บเช็กลิสต์)";
        } else if (baseResult.tax === 0) {
          simResEl.innerHTML = "ปีนี้คุณยัง <strong>ไม่ต้องเสียภาษี (0 บ.)</strong> จึงยังไม่ต้องซื้อประกันเพื่อลดหย่อนภาษีครับ";
        } else {
          simResEl.innerHTML = `ช่วยลดภาษีได้ประมาณ <strong>${formatTHB(simSaved)} บาท</strong> (ภาษีที่ต้องจ่ายเหลือ ${formatTHB(afterSim.tax)} บ.)`;
        }
      }

      if (adviceEl) {
        if (baseResult.tax === 0) {
          adviceEl.textContent =
            "💡 ปีนี้รายได้สุทธิของคุณอยู่ในเกณฑ์ยกเว้นภาษี (0%) ยังไม่ต้องรีบซื้อประกันเพื่อลดหย่อนภาษีครับ แต่สามารถโฟกัสเงินฉุกเฉินและปิดความเสี่ยงอุบัติเหตุ/สุขภาพตามความจำเป็นได้";
        } else if (remainingInsQuota === 0) {
          adviceEl.textContent =
            "💡 โควตาประกันชีวิต + สุขภาพ 100,000 บ. เต็มแล้วครับ หากต้องการลดหย่อนเพิ่ม แนะนำดูสิทธิ์ประกันชีวิตแบบบำนาญ, RMF หรือกองทุน Thai ESG เพิ่มเติมในแท็บเช็กลิสต์ภาษีครับ";
        } else {
          adviceEl.textContent =
            `💡 คุณยังมีโควตาประกันชีวิต 10 ปี+ และประกันสุขภาพตนเอง (สุขภาพไม่เกิน 25,000 บ.) เหลืออีก ${formatTHB(remainingInsQuota)} บ. หากวางแผนให้พอดีกับงบ จะช่วยทั้งปิดความเสี่ยงและประหยัดภาษีได้สูงสุด ${formatTHB(maxTaxSaved)} บ./ปีครับ`;
        }
      }
    }

    insEl.addEventListener("input", updateTaxCalc);
    otherEl.addEventListener("input", updateTaxCalc);
    sliderEl.addEventListener("input", updateTaxCalc);

    return updateTaxCalc;
  }

  /* ============================================================
     Tab 3: Company Group Welfare Gap Checker
     ============================================================ */
  const HEALTH_SCENARIOS = {
    general: {
      title: "แอดมิตทั่วไป (3 คืน)",
      nights: 3,
      roomPerNight: 4500,
      medicalCost: 45000,
    },
    surgery: {
      title: "ผ่าตัดทั่วไป (4 คืน)",
      nights: 4,
      roomPerNight: 5500,
      medicalCost: 125000,
    },
    critical: {
      title: "เคสใหญ่ / โรคร้าย (7 คืน)",
      nights: 7,
      roomPerNight: 7500,
      medicalCost: 380000,
    },
  };

  function initHealthGapChecker() {
    const roomEl = document.getElementById("hlth-room");
    const limitEl = document.getElementById("hlth-limit");
    const scenarioBtns = Array.from(document.querySelectorAll(".scenario-btn"));
    if (!roomEl || !limitEl || scenarioBtns.length === 0) return;

    let currentScenarioKey = "surgery";

    const caseTitleEl = document.getElementById("hlth-case-title");
    const gapBadgeEl = document.getElementById("hlth-gap-badge");
    const barCoveredEl = document.getElementById("hlth-bar-covered");
    const barGapEl = document.getElementById("hlth-bar-gap");
    const pctCoveredEl = document.getElementById("hlth-pct-covered");
    const pctGapEl = document.getElementById("hlth-pct-gap");
    const resCoveredEl = document.getElementById("res-hlth-covered");
    const resTotalEl = document.getElementById("res-hlth-total");
    const resGapEl = document.getElementById("res-hlth-gap");
    const resGapSplitEl = document.getElementById("res-hlth-gap-split");
    const adviceEl = document.getElementById("hlth-advice-note");

    function updateHealthGap() {
      const groupRoom = safeNum(roomEl.value);
      const groupLimit = safeNum(limitEl.value);
      const sc = HEALTH_SCENARIOS[currentScenarioKey] || HEALTH_SCENARIOS.surgery;

      const estRoomTotal = sc.roomPerNight * sc.nights;
      const coveredRoom = Math.min(groupRoom, sc.roomPerNight) * sc.nights;
      const roomGap = Math.max(0, estRoomTotal - coveredRoom);

      const coveredMed = Math.min(groupLimit, sc.medicalCost);
      const medGap = Math.max(0, sc.medicalCost - coveredMed);

      const totalCost = estRoomTotal + sc.medicalCost;
      const totalCovered = coveredRoom + coveredMed;
      const totalGap = roomGap + medGap;

      const coveredPct = totalCost > 0 ? Math.round((totalCovered / totalCost) * 100) : 0;
      const gapPct = Math.max(0, 100 - coveredPct);

      if (caseTitleEl) caseTitleEl.textContent = `เคสจำลอง: ${sc.title}`;
      if (gapBadgeEl) {
        gapBadgeEl.textContent = totalGap === 0 ? "ครอบคลุมครบ" : `มีส่วนต่าง ${gapPct}%`;
        gapBadgeEl.classList.toggle("is-safe", totalGap === 0);
      }
      if (barCoveredEl) barCoveredEl.style.width = `${coveredPct}%`;
      if (barGapEl) barGapEl.style.width = `${gapPct}%`;
      if (pctCoveredEl) pctCoveredEl.textContent = `${coveredPct}%`;
      if (pctGapEl) pctGapEl.textContent = `${gapPct}%`;

      if (resCoveredEl) resCoveredEl.textContent = `${formatTHB(totalCovered)} บ.`;
      if (resTotalEl) resTotalEl.textContent = `จากค่าใช้จ่ายจำลอง ${formatTHB(totalCost)} บ.`;
      if (resGapEl) resGapEl.textContent = `${formatTHB(totalGap)} บ.`;
      if (resGapSplitEl) {
        resGapSplitEl.textContent = `ค่าห้อง ${formatTHB(roomGap)} + ค่ารักษา ${formatTHB(medGap)} บ.`;
      }

      if (adviceEl) {
        if (totalGap === 0) {
          adviceEl.textContent =
            "💡 วงเงินประกันกลุ่มบริษัทครอบคลุมเคสจำลองนี้ได้ครบครับ แนะนำลองกดเช็กเคสผ่าตัดหรือเคสใหญ่เพิ่มเติม เพื่อดูว่าสวัสดิการเดิมรับมือค่ารักษาหนักๆ ไหวแค่ไหน";
        } else if (totalGap <= 30000) {
          adviceEl.textContent =
            `💡 เคสนี้มีส่วนต่างประมาณ ${formatTHB(totalGap)} บาท ซึ่งยังพอรับมือได้ด้วยเงินสำรองฉุกเฉินครับ แต่หากเป็นเคสผ่าตัดหรือโรคร้ายแรงส่วนต่างอาจสูงขึ้นมาก ลองกดสลับดูเคสอื่นเพื่อวางแผนล่วงหน้าได้ครับ`;
        } else {
          adviceEl.textContent =
            `💡 หากเจอเคสลักษณะนี้ อาจมีส่วนต่างที่ต้องสำรองจ่ายเองราว ${formatTHB(totalGap)} บาท (ค่าห้อง ${formatTHB(roomGap)} บ. + ค่ารักษา ${formatTHB(medGap)} บ.) การเตรียมเงินสำรองฉุกเฉิน หรือมีประกันสุขภาพเหมาจ่ายมาช่วยเติมเต็มส่วนเกินจากสวัสดิการบริษัท จะช่วยปกป้องเงินเก็บได้มากขึ้นครับ`;
        }
      }
    }

    scenarioBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        currentScenarioKey = btn.getAttribute("data-scenario") || "surgery";
        scenarioBtns.forEach((b) => b.classList.toggle("is-selected", b === btn));
        updateHealthGap();
      });
    });

    return updateHealthGap;
  }

  /* ============================================================
     Tracked Clicks + Secret 5-Tap Footer Stats
     ============================================================ */
  function initTrackedClicks() {
    document.querySelectorAll("[data-track]").forEach((el) => {
      el.addEventListener("click", () => {
        const metric = el.getAttribute("data-track");
        if (metric) trackEvent(metric);
        if (metric === "saves") {
          showToast("กำลังเปิด/บันทึกเช็กลิสต์ภาษี 2569 ครับ");
        }
      });
    });

    const refreshBtn = document.getElementById("refresh-stats-btn");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", () => {
        loadOwnerStats();
        showToast("อัปเดตยอดล่าสุดแล้วครับ");
      });
    }

    const footerTrigger = document.getElementById("footer-secret-stats");
    if (footerTrigger) {
      let taps = 0;
      let lastTap = 0;
      footerTrigger.addEventListener("click", () => {
        const now = Date.now();
        if (now - lastTap > 1500) taps = 0;
        lastTap = now;
        taps += 1;
        if (taps >= 5) {
          taps = 0;
          loadOwnerStats();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    initChecklist();
    const updateTax = initTaxCalculator();
    const updateHealth = initHealthGapChecker();
    bindPresetChips(() => {
      if (updateTax) updateTax();
      if (updateHealth) updateHealth();
    });
    if (updateTax) updateTax();
    if (updateHealth) updateHealth();

    initTabs();
    initTrackedClicks();
    recordPageVisit();
    if (isOwnerStats) {
      loadOwnerStats();
    }
  });
})();
