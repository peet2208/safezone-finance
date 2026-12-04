/* Safe Zone การเงิน — Interactive Checklist & 0-Baht Scan/Click Counter */
(function () {
  const COUNTER_NAMESPACE = "safezone-peet2208-2569";
  const COUNTER_BASE = "https://abacus.jasoncameron.dev";
  const STORAGE_KEY = "safezone_tax2569_checked_v1";
  const SESSION_HIT_KEY = "safezone_session_counted_v1";

  const params = new URLSearchParams(window.location.search);
  const isOwnerStats = params.get("stats") === "1";
  const srcParam = (params.get("src") || "").toLowerCase();

  function safeFetch(url) {
    return fetch(url, { mode: "cors", cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
  }

  function trackEvent(metricKey) {
    if (isOwnerStats) return;
    const url = `${COUNTER_BASE}/hit/${COUNTER_NAMESPACE}/${metricKey}`;
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon(url);
      } else {
        fetch(url, { mode: "cors", keepalive: true }).catch(() => {});
      }
    } catch (_) {
      fetch(url, { mode: "cors" }).catch(() => {});
    }
  }

  // Record visit once per session (skip when owner opens ?stats=1)
  function recordPageVisit() {
    if (isOwnerStats) return;
    try {
      if (sessionStorage.getItem(SESSION_HIT_KEY)) return;
      sessionStorage.setItem(SESSION_HIT_KEY, "1");
    } catch (_) {
      // ignore private-mode storage error
    }
    safeFetch(`${COUNTER_BASE}/hit/${COUNTER_NAMESPACE}/scans`);
    if (srcParam === "car") {
      safeFetch(`${COUNTER_BASE}/hit/${COUNTER_NAMESPACE}/car_scans`);
    }
  }

  // Load owner stats without incrementing counters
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
    ];

    await Promise.all(
      metrics.map(async ({ key, el }) => {
        const node = document.getElementById(el);
        if (!node) return;
        const data = await safeFetch(`${COUNTER_BASE}/get/${COUNTER_NAMESPACE}/${key}`);
        if (data && typeof data.value === "number") {
          node.textContent = data.value.toLocaleString("th-TH");
        } else {
          node.textContent = "0";
        }
      })
    );
  }

  // Interactive checklist state + localStorage persistence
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
      if (progressText) {
        progressText.textContent = `เช็กแล้ว ${done} / ${total} รายการ`;
      }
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

    // Secret 5-tap on footer brand lets owner open stats right on mobile without typing ?stats=1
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
    initTrackedClicks();
    recordPageVisit();
    if (isOwnerStats) {
      loadOwnerStats();
    }
  });
})();
