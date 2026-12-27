// Esp32-Energy-Collector card: BLE devices (JK BMS and Atorch), daily charts,
// commands with Done/Error status, config + scan editor, event journal, custom names.

const COLLECTOR_DEVICE_TYPES = ['esp32-energy-collector'];
const COLLECTOR_CMD_TIMEOUT_LONG_MS = 330 * 1000;
const COLLECTOR_CMD_TIMEOUT_SHORT_MS = 60 * 1000;
const COLLECTOR_CHART_GAP_MS = 20 * 60 * 1000;
const COLLECTOR_EVENTS_LIMIT = 30;
const COLLECTOR_EVENTS_DAYS = 7;

const JK_BALANCE_ACTIONS = ['Вимк', 'Заряд', 'Розряд'];

// BMS settings fields: [key, label, unit, digits]. JK_SWITCH marks an on/off permission,
// which is not the current MOS or balancer state (that is last.chg, last.dsg, last.balAct).
const JK_SWITCH = 'switch';
const JK_SETTINGS_GROUPS = [
  {
    title: 'Батарея',
    fields: [
      ['cellCount', 'Кількість комірок'],
      ['capacity', 'Номінальна ємність', 'Ah', 1],
      ['addr', 'Адреса пристрою']
    ]
  },
  {
    title: 'Напруга комірок',
    fields: [
      ['cellOvp', 'Захист від перезаряду (OVP)', 'V', 3],
      ['cellOvpr', 'Відновлення після OVP', 'V', 3],
      ['cellUvp', 'Захист від розряду (UVP)', 'V', 3],
      ['cellUvpr', 'Відновлення після UVP', 'V', 3],
      ['powerOff', 'Вимкнення BMS', 'V', 3],
      ['soc100', 'Напруга SOC 100%', 'V', 3],
      ['soc0', 'Напруга SOC 0%', 'V', 3],
      ['rcv', 'Напруга заряду (RCV)', 'V', 3],
      ['rfv', 'Напруга підтримки (RFV)', 'V', 3],
      ['smartSleepV', 'Напруга Smart Sleep', 'V', 3]
    ]
  },
  {
    title: 'Балансування',
    fields: [
      ['balSw', 'Балансир', JK_SWITCH],
      ['balStart', 'Початок балансування', 'V', 3],
      ['balTrig', 'Різниця для балансування', 'V', 3],
      ['maxBalI', 'Макс. струм балансування', 'A', 1]
    ]
  },
  {
    title: 'Струм і коротке замикання',
    fields: [
      ['chgSw', 'Заряд дозволено', JK_SWITCH],
      ['dsgSw', 'Розряд дозволено', JK_SWITCH],
      ['maxChgI', 'Макс. струм заряду', 'A', 1],
      ['chgOcpDelay', 'Затримка захисту заряду', 'с'],
      ['chgOcpRec', 'Відновлення заряду', 'с'],
      ['maxDsgI', 'Макс. струм розряду', 'A', 1],
      ['dsgOcpDelay', 'Затримка захисту розряду', 'с'],
      ['dsgOcpRec', 'Відновлення розряду', 'с'],
      ['scpDelayUs', 'Затримка захисту від КЗ', 'мкс'],
      ['scpRec', 'Відновлення після КЗ', 'с'],
      ['precharge', 'Час передзаряду', 'с']
    ]
  },
  {
    title: 'Температура',
    fields: [
      ['chgOtp', 'Перегрів при заряді', '°C', 1],
      ['chgOtpRec', 'Перегрів при заряді: відновлення', '°C', 1],
      ['chgUtp', 'Холод при заряді', '°C', 1],
      ['chgUtpRec', 'Холод при заряді: відновлення', '°C', 1],
      ['dsgOtp', 'Перегрів при розряді', '°C', 1],
      ['dsgOtpRec', 'Перегрів при розряді: відновлення', '°C', 1],
      ['dsgUtp', 'Холод при розряді', '°C', 1],
      ['dsgUtpRec', 'Холод при розряді: відновлення', '°C', 1],
      ['mosOtp', 'Перегрів MOS', '°C', 1],
      ['mosOtpRec', 'Перегрів MOS: відновлення', '°C', 1],
      ['heatStart', 'Увімкнення підігріву', '°C', 1],
      ['heatStop', 'Вимкнення підігріву', '°C', 1]
    ]
  },
  {
    title: 'Інше',
    fields: [
      ['smartSleepH', 'Smart Sleep', 'год']
    ],
    withCtrl: true
  }
];

// Bits of settings.ctrl: [bit, label, text when set, text when clear].
// Bits 1 and 7 are inverted (set = disabled); bits 10-15 are reserved.
const JK_CTRL_BITS = [
  [0, 'Підігрів', 'Увімк', 'Вимк'],
  [1, 'Датчики температури', 'Вимк', 'Увімк'],
  [2, 'GPS heartbeat', 'Увімк', 'Вимк'],
  [3, 'Порт', 'RS485', 'CAN'],
  [4, 'Дисплей завжди увімкнено', 'Увімк', 'Вимк'],
  [5, 'Спеціальний зарядний пристрій', 'Увімк', 'Вимк'],
  [6, 'Smart Sleep', 'Увімк', 'Вимк'],
  [7, 'Модуль PCL', 'Вимк', 'Увімк'],
  [8, 'Запис даних за таймером', 'Увімк', 'Вимк'],
  [9, 'Режим float', 'Увімк', 'Вимк']
];

const ENERGY_SERIES = {
  jk: [
    { key: 'soc', label: 'SOC', unit: '%', digits: 0, color: '#2e7d32', defaultOn: true },
    { key: 'p', label: 'Потужність', unit: 'W', digits: 1, color: '#e65100', defaultOn: true },
    { key: 'v', label: 'Напруга', unit: 'V', digits: 3, color: '#1976d2', defaultOn: false },
    { key: 'i', label: 'Струм', unit: 'A', digits: 3, color: '#7b1fa2', defaultOn: false }
  ],
  atorch: [
    { key: 'p', label: 'Потужність', unit: 'W', digits: 1, color: '#e65100', defaultOn: true },
    { key: 'e', label: 'Енергія', unit: 'kWh', digits: 2, color: '#2e7d32', defaultOn: true },
    { key: 'v', label: 'Напруга', unit: 'V', digits: 1, color: '#1976d2', defaultOn: false }
  ]
};

function listEntryIsCollector(value) {
  const type = value && value.diagnostics && value.diagnostics.deviceType;
  return typeof type === 'string' && COLLECTOR_DEVICE_TYPES.indexOf(type.trim().toLowerCase()) >= 0;
}

function readingIsCollector(last) {
  if (!last || typeof last !== 'object') return false;
  if (normalizeRelayString(last.r) != null || finiteNumber(last.t) != null) return false;
  return finiteNumber(last.devices) != null && finiteNumber(last.online) != null;
}

function initCollectorControls(list) {
  list.addEventListener('tile-toggle', onCollectorTileToggle);
  list.addEventListener('click', onCollectorClick);
  list.addEventListener('change', onCollectorChange);
  list.addEventListener('input', onCollectorInput);
}

function ensureCollectorCard(entry) {
  if (!entry || !entry.li) return;
  if (!entry.isCollector) {
    entry.isCollector = true;
    entry.chartRequest = (entry.chartRequest || 0) + 1;
    entry.li.classList.add('is-collector');
    if (typeof destroySensorChart === 'function') destroySensorChart(entry);
    entry.collector = {
      open: false,
      subs: [],
      devices: {},
      names: {},
      config: null,
      configLoaded: false,
      configDirty: false,
      draftConfig: null,
      scan: null,
      bleStates: {},
      cmdPending: null,
      cmdSince: 0,
      cmdTimer: null,
      cmdTick: null,
      cmdStatus: null,
      cmdSub: null,
      eventSubs: {}
    };
    renderCollectorShell(entry);
    if (entry.li.classList.contains('open')) openCollectorCard(entry);
  }
}

function applyCollectorSummary(entry, last) {
  ensureCollectorCard(entry);
  const summary = entry.li.querySelector('.collector-summary');
  if (!summary) return;
  const devices = finiteNumber(last && last.devices);
  const online = finiteNumber(last && last.online);
  if (devices == null && online == null) {
    summary.textContent = '';
    return;
  }
  summary.textContent = 'Онлайн: ' + (online == null ? '—' : online) + ' / ' + (devices == null ? '—' : devices);
}

function clearCollectorRuntime(entry) {
  if (!entry || !entry.collector) return;
  entry.collector.open = false;
  detachCollectorSubs(entry);
  clearCollectorCommandTimer(entry);
  syncCollectorEventSubs(entry);
  Object.keys(entry.collector.bleStates).forEach(ble => {
    destroyBleChart(entry.collector.bleStates[ble]);
  });
  entry.collector.bleStates = {};
}

function detachCollectorSubs(entry) {
  const c = entry && entry.collector;
  if (!c) return;
  c.subs.forEach(item => {
    db.ref(item.path).off('value', item.fn);
  });
  c.subs = [];
}

function addCollectorSub(entry, path, fn) {
  entry.collector.subs.push({ path: path, fn: fn });
  db.ref(path).on('value', fn, err => console.log(err && err.message ? err.message : err));
}

function onCollectorTileToggle(e) {
  const li = e.target.closest('.sensors > li');
  if (!li) return;
  const entry = sensorEntry(li.dataset.sensorId);
  if (!entry || !entry.isCollector) return;
  if (e.detail && e.detail.open) openCollectorCard(entry);
  else closeCollectorCard(entry);
}

function openCollectorCard(entry) {
  const c = entry.collector;
  if (!c || c.open) return;
  c.open = true;
  const id = entry.sensorId;

  addCollectorSub(entry, 'sensors/' + id + '/devices', snapshot => {
    c.devices = snapshot.val() || {};
    renderCollectorDevices(entry);
  });
  addCollectorSub(entry, 'sensors/' + id + '/names', snapshot => {
    c.names = snapshot.val() || {};
    renderCollectorDevices(entry);
  });
  addCollectorSub(entry, 'sensors/' + id + '/config', snapshot => {
    c.config = snapshot.val();
    c.configLoaded = true;
    if (!c.configDirty) {
      c.draftConfig = normalizeConfig(c.config);
      renderCollectorSettings(entry);
    }
    renderCollectorDevices(entry);
  });
  addCollectorSub(entry, 'sensors/' + id + '/scan', snapshot => {
    c.scan = snapshot.val();
    renderCollectorScan(entry);
  });
  syncCollectorCommandSub(entry);
  syncCollectorEventSubs(entry);

  // Catch up missed hours for already loaded today charts
  Object.keys(c.bleStates).forEach(ble => {
    const st = c.bleStates[ble];
    if (st.chartLoaded && isBleChartToday(st)) {
      catchUpBleTodayChart(entry, ble, st);
    }
  });
}

function closeCollectorCard(entry) {
  const c = entry.collector;
  if (!c || !c.open) return;
  c.open = false;
  detachCollectorSubs(entry);
  syncCollectorCommandSub(entry);
  syncCollectorEventSubs(entry);
}

// The reply is also needed while the card is closed: the header icon sends commands from there.
function syncCollectorCommandSub(entry) {
  const c = entry.collector;
  const wanted = c.open || !!c.cmdPending;
  if (wanted && !c.cmdSub) {
    const sub = {
      path: 'commands/' + commandKey(entry.sensorId, entry.sensorMac),
      fn: snapshot => onCollectorCommandValue(entry, snapshot.val())
    };
    c.cmdSub = sub;
    db.ref(sub.path).on('value', sub.fn, err => console.log(err && err.message ? err.message : err));
  } else if (!wanted && c.cmdSub) {
    const sub = c.cmdSub;
    c.cmdSub = null;
    db.ref(sub.path).off('value', sub.fn);
  }
}

function refreshOpenCollectors() {
  if (typeof sensorsDataArray === 'undefined') return;
  sensorsDataArray.forEach(entry => {
    if (!entry.isCollector || !entry.collector || !entry.collector.open) return;
    Object.keys(entry.collector.bleStates).forEach(ble => {
      const st = entry.collector.bleStates[ble];
      if (st.chartLoaded && isBleChartToday(st)) {
        catchUpBleTodayChart(entry, ble, st);
      }
    });
  });
}

function renderCollectorShell(entry) {
  const panel = entry.li.querySelector('.collector-panel');
  if (!panel) return;
  panel.innerHTML = `
    <div class="collector-controls">
      <div class="collector-cmd-row">
        <button type="button" class="btn-small waves-effect waves-light collector-cmd" data-cmd="refresh">Refresh</button>
        <button type="button" class="btn-small waves-effect waves-light collector-cmd" data-cmd="rescan">Rescan</button>
        <span class="collector-live-group">
          <label>Крок, с <input type="number" class="collector-live-sec" min="5" max="60" value="10" inputmode="numeric"></label>
          <label>Хв <input type="number" class="collector-live-min" min="1" max="60" value="5" inputmode="numeric"></label>
          <button type="button" class="btn-small waves-effect waves-light collector-cmd" data-cmd="live">Live</button>
          <button type="button" class="btn-small waves-effect grey darken-1 collector-cmd" data-cmd="live:off">Live: off</button>
        </span>
      </div>
      <div class="collector-cmd-status" aria-live="polite"></div>
    </div>
    <div class="collector-devices">
      <p class="collector-empty">Завантаження пристроїв...</p>
    </div>
    <details class="collector-section collector-settings-section">
      <summary>Налаштування та сканування</summary>
      <div class="collector-settings-body"></div>
      <div class="collector-scan-body"></div>
    </details>
    <details class="collector-section collector-events-section">
      <summary>Журнал подій</summary>
      <div class="collector-events-toolbar">
        <button type="button" class="btn-small waves-effect waves-light collector-events-refresh">Оновити</button>
      </div>
      <div class="collector-events-body"><p class="collector-empty">Натисніть, щоб завантажити події.</p></div>
    </details>
  `;
  const eventsDetails = panel.querySelector('.collector-events-section');
  eventsDetails.addEventListener('toggle', () => syncCollectorEventSubs(entry));
}

// ---------- Formatting helpers ----------

function fmtNum(value, digits, unit) {
  const n = finiteNumber(value);
  if (n == null) return null;
  const text = digits != null ? n.toFixed(digits) : String(n);
  return unit ? text + ' ' + unit : text;
}

function fmtSigned(value, digits, unit) {
  const n = finiteNumber(value);
  if (n == null) return null;
  const sign = n > 0 ? '+' : '';
  const text = sign + n.toFixed(digits);
  return unit ? text + ' ' + unit : text;
}

function fmtRuntime(seconds) {
  const n = finiteNumber(seconds);
  if (n == null || n < 0) return null;
  const total = Math.floor(n);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const mins = Math.floor((total % 3600) / 60);
  if (days > 0) return days + 'д ' + hours + 'г ' + mins + 'хв';
  if (hours > 0) return hours + 'г ' + mins + 'хв';
  return mins + 'хв ' + (total % 60) + 'с';
}

function fmtBitmask(value) {
  const n = finiteNumber(value);
  if (n == null) return null;
  const mask = Math.trunc(n) >>> 0;
  if (mask === 0) return 'немає';
  const bits = [];
  for (let b = 0; b < 32; b++) {
    if ((mask & (1 << b)) !== 0) bits.push(b);
  }
  return '0x' + mask.toString(16).toUpperCase() + ' (біти: ' + bits.join(', ') + ')';
}

function bleDeviceType(info, last) {
  const t = info && typeof info.type === 'string' ? info.type.trim().toLowerCase() : '';
  if (t === 'jk') return 'jk';
  if (t === 'atorch') return 'atorch';
  if (last && (finiteNumber(last.soc) != null || Array.isArray(last.cells))) return 'jk';
  return 'atorch';
}

function normalizeMacDash(raw) {
  const text = String(raw == null ? '' : raw).trim().toUpperCase();
  if (!/^([0-9A-F]{2}[:-]){5}[0-9A-F]{2}$/.test(text)) return null;
  return text.replace(/:/g, '-');
}

function getBleState(entry, ble, type) {
  const states = entry.collector.bleStates;
  if (!states[ble]) {
    const saved = loadSavedSeries(entry.sensorId, ble, type);
    states[ble] = {
      ble: ble,
      type: type,
      chart: null,
      chartDay: startOfLocalDay(new Date()).getTime(),
      chartRequest: 0,
      chartLoaded: false,
      dayCache: {},
      todayPoints: [],
      lastPointMs: 0,
      visibleSeries: saved,
      detailsOpen: false,
      settingsOpen: false,
      editingName: false
    };
  } else if (states[ble].type !== type) {
    states[ble].type = type;
    states[ble].visibleSeries = loadSavedSeries(entry.sensorId, ble, type);
  }
  return states[ble];
}

function seriesStorageKey(sensorId, ble) {
  return 'energy-series:' + sensorId + ':' + ble;
}

function loadSavedSeries(sensorId, ble, type) {
  const specs = ENERGY_SERIES[type] || ENERGY_SERIES.atorch;
  const fallback = {};
  specs.forEach(s => { fallback[s.key] = !!s.defaultOn; });
  try {
    const raw = localStorage.getItem(seriesStorageKey(sensorId, ble));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    const out = {};
    let any = false;
    specs.forEach(s => {
      out[s.key] = parsed[s.key] === true;
      if (out[s.key]) any = true;
    });
    return any ? out : fallback;
  } catch (err) {
    return fallback;
  }
}

function saveSeriesSelection(sensorId, ble, visible) {
  try {
    localStorage.setItem(seriesStorageKey(sensorId, ble), JSON.stringify(visible));
  } catch (err) {
    // ignore storage quota errors
  }
}

// ---------- BLE device cards ----------

function renderCollectorDevices(entry) {
  const c = entry.collector;
  const container = entry.li.querySelector('.collector-devices');
  if (!container) return;
  const devices = c.devices || {};
  const macs = Object.keys(devices).sort();

  // Remove stale BLE cards
  Array.prototype.forEach.call(container.querySelectorAll(':scope > .ble-card'), card => {
    const ble = card.dataset.ble;
    if (!devices[ble]) {
      if (c.bleStates[ble]) {
        destroyBleChart(c.bleStates[ble]);
        delete c.bleStates[ble];
      }
      card.remove();
    }
  });

  if (!macs.length) {
    if (!container.querySelector('.collector-empty')) {
      container.textContent = '';
      const p = document.createElement('p');
      p.className = 'collector-empty';
      p.textContent = 'BLE-пристроїв ще немає. Натисніть Rescan.';
      container.appendChild(p);
    }
    return;
  }

  const empty = container.querySelector('.collector-empty');
  if (empty) empty.remove();

  const ignoredSet = new Set(((c.config && Array.isArray(c.config.ignore)) ? c.config.ignore : []).map(normalizeMacDash).filter(Boolean));

  macs.forEach(ble => {
    const dev = devices[ble] || {};
    const info = dev.info || {};
    const last = dev.last || {};
    const type = bleDeviceType(info, last);
    const st = getBleState(entry, ble, type);

    let card = container.querySelector('.ble-card[data-ble="' + ble + '"]');
    if (!card) {
      card = createBleCardElement(entry, ble, type, st);
      container.appendChild(card);
    }

    updateBleCardHeader(card, ble, type, info, last, c.names[ble], ignoredSet.has(ble), st);
    updateBleCardMetrics(card, type, info, last, st);
    if (type === 'jk') updateBleCardSettings(card, dev.settings, st);

    if (!st.chartLoaded) {
      st.chartLoaded = true;
      loadBleChartDay(entry, ble, new Date(st.chartDay));
    } else if (last && last.time) {
      upsertBleTodayPoint(entry, ble, last);
    }
  });
}

function createBleCardElement(entry, ble, type, st) {
  const card = document.createElement('div');
  card.className = 'ble-card ble-type-' + type;
  card.dataset.ble = ble;

  card.innerHTML = `
    <div class="ble-head">
      <div class="ble-title-row">
        <span class="sensor-status ble-status status-red"></span>
        <span class="ble-name"></span>
        <button type="button" class="ble-edit-name" title="Змінити назву" aria-label="Змінити назву">
          <i class="material-icons">edit</i>
        </button>
        <span class="ble-badge ble-type-badge"></span>
        <span class="ble-badge ble-ignored-badge" hidden>Ігнорується</span>
      </div>
      <div class="ble-name-editor" hidden>
        <input type="text" class="ble-name-input" placeholder="Своя назва (порожньо — скинути)" maxlength="60">
        <button type="button" class="btn-small waves-effect waves-light ble-name-save">OK</button>
        <button type="button" class="btn-flat btn-small ble-name-cancel">Скасувати</button>
      </div>
      <div class="ble-meta"></div>
    </div>
    <div class="ble-primary"></div>
    <div class="ble-secondary"></div>
    <div class="ble-chart-section">
      <div class="chart-nav ble-chart-nav">
        <a href="#" class="waves-effect waves-light btn-small ble-chart-prev" title="Попередній день" aria-label="Попередній день"><i class="material-icons">chevron_left</i></a>
        <input type="date" class="chart-day ble-chart-day" aria-label="День графіка">
        <a href="#" class="waves-effect waves-light btn-small ble-chart-next" title="Наступний день" aria-label="Наступний день"><i class="material-icons">chevron_right</i></a>
        <a href="#" class="waves-effect waves-light btn-small ble-chart-today">Сьогодні</a>
      </div>
      <div class="ble-series-chips" role="group" aria-label="Показники графіка"></div>
      <div class="chart-wrap ble-chart-wrap">
        <canvas class="ble-chart-canvas"></canvas>
      </div>
    </div>
  `;

  renderSeriesChips(card, type, st);
  return card;
}

function updateBleCardHeader(card, ble, type, info, last, customName, isIgnored, st) {
  const displayName = (customName && String(customName).trim()) || (info.name && String(info.name).trim()) || ble;
  card.querySelector('.ble-name').textContent = displayName;
  card.querySelector('.ble-type-badge').textContent = type === 'jk' ? 'JK BMS' : 'Atorch';
  card.querySelector('.ble-ignored-badge').hidden = !isIgnored;

  const instant = parseDeviceTime(last && last.time);
  const status = sensorStatus(instant);
  const dot = card.querySelector('.ble-status');
  dot.classList.remove('status-green', 'status-yellow', 'status-red');
  dot.classList.add('status-' + status);
  dot.title = STATUS_LABEL[status] || '';

  const metaParts = [ble];
  if (info.model) metaParts.push(String(info.model));
  const rssi = finiteNumber(last && last.rssi);
  if (rssi != null) metaParts.push(rssi + ' dBm');
  if (instant) metaParts.push(formatBrowserDateTimeSeconds(instant));
  else if (last && last.time) metaParts.push(String(last.time));
  card.querySelector('.ble-meta').textContent = metaParts.join(' · ');

  const editor = card.querySelector('.ble-name-editor');
  editor.hidden = !st.editingName;
}

function makeMetricTile(label, value, extraClass) {
  const div = document.createElement('div');
  div.className = 'ble-metric' + (extraClass ? ' ' + extraClass : '');
  const l = document.createElement('span');
  l.className = 'ble-metric-label';
  l.textContent = label;
  const v = document.createElement('b');
  v.className = 'ble-metric-value';
  v.textContent = value;
  div.append(l, v);
  return div;
}

function updateBleCardMetrics(card, type, info, last, st) {
  const primary = card.querySelector('.ble-primary');
  const secondary = card.querySelector('.ble-secondary');
  primary.textContent = '';

  if (type === 'jk') {
    const items = [
      ['SOC', fmtNum(last.soc, 0, '%')],
      ['Напруга', fmtNum(last.v, 3, 'V')],
      ['Струм', fmtSigned(last.i, 3, 'A')],
      ['Потужність', fmtSigned(last.p, 1, 'W')],
      ['Дельта', fmtNum(last.cDelta, 3, 'V')]
    ];
    items.forEach(([label, val]) => {
      if (val != null) primary.appendChild(makeMetricTile(label, val));
    });
    const errText = fmtBitmask(last.err);
    const hasErr = finiteNumber(last.err) != null && Math.trunc(finiteNumber(last.err)) !== 0;
    if (errText != null) primary.appendChild(makeMetricTile('Помилки', errText, hasErr ? 'metric-alert' : ''));
    const wireVal = finiteNumber(last.wireWarn);
    if (wireVal != null && Math.trunc(wireVal) !== 0) {
      primary.appendChild(makeMetricTile('Опір дротів', fmtBitmask(wireVal), 'metric-alert'));
    }

    // Details (collapsible)
    let details = secondary.querySelector('details.ble-details');
    if (!details) {
      details = document.createElement('details');
      details.className = 'ble-details';
      details.open = !!st.detailsOpen;
      details.addEventListener('toggle', () => { st.detailsOpen = details.open; });
      const summary = document.createElement('summary');
      summary.textContent = 'Деталі та комірки';
      const body = document.createElement('div');
      body.className = 'ble-details-body';
      details.append(summary, body);
      secondary.textContent = '';
      secondary.appendChild(details);
    }
    const body = details.querySelector('.ble-details-body');
    body.textContent = '';

    const extraGrid = document.createElement('div');
    extraGrid.className = 'ble-kv-grid';
    const extraPairs = [
      ['SOH', fmtNum(last.soh, 0, '%')],
      ['Залишок', fmtNum(last.rem, 3, 'Ah')],
      ['Повна ємність', fmtNum(last.full, 3, 'Ah')],
      ['Цикли', fmtNum(last.cyc, 0)],
      ['Ємність циклів', fmtNum(last.cycAh, 3, 'Ah')],
      ['MOS Заряд', last.chg != null ? (Number(last.chg) ? 'Увімк' : 'Вимк') : null],
      ['MOS Розряд', last.dsg != null ? (Number(last.dsg) ? 'Увімк' : 'Вимк') : null],
      ['Балансування', last.balAct != null ? (JK_BALANCE_ACTIONS[Number(last.balAct)] || String(last.balAct)) : null],
      ['Струм балансу', fmtNum(last.bal, 3, 'A')],
      ['T MOS', fmtNum(last.tMos, 1, '°C')],
      ['T1', fmtNum(last.t1, 1, '°C')],
      ['T2', fmtNum(last.t2, 1, '°C')],
      ['T3', fmtNum(last.t3, 1, '°C')],
      ['T4', fmtNum(last.t4, 1, '°C')],
      ['T5', fmtNum(last.t5, 1, '°C')],
      ['Напрацювання', fmtRuntime(last.run)],
      ['HW / SW', (info.hw || info.sw) ? [info.hw, info.sw].filter(Boolean).join(' / ') : null]
    ];
    extraPairs.forEach(([k, v]) => {
      if (v != null) extraGrid.appendChild(makeMetricTile(k, v));
    });
    if (extraGrid.children.length) body.appendChild(extraGrid);

    if (Array.isArray(last.cells) && last.cells.length) {
      const cells = last.cells.map(finiteNumber);
      const res = Array.isArray(last.res) ? last.res.map(finiteNumber) : [];
      let minVal = Infinity, maxVal = -Infinity, minIdx = -1, maxIdx = -1;
      cells.forEach((v, idx) => {
        if (v == null) return;
        if (v < minVal) { minVal = v; minIdx = idx; }
        if (v > maxVal) { maxVal = v; maxIdx = idx; }
      });
      const summaryLine = document.createElement('p');
      summaryLine.className = 'ble-cells-summary';
      const parts = [cells.length + ' комірок'];
      if (finiteNumber(last.cMin) != null) parts.push('мін ' + fmtNum(last.cMin, 3, 'V'));
      if (finiteNumber(last.cMax) != null) parts.push('макс ' + fmtNum(last.cMax, 3, 'V'));
      if (finiteNumber(last.cAvg) != null) parts.push('сер ' + fmtNum(last.cAvg, 3, 'V'));
      if (finiteNumber(last.cDelta) != null) parts.push('дельта ' + fmtNum(last.cDelta, 3, 'V'));
      summaryLine.textContent = parts.join(' · ');
      body.appendChild(summaryLine);

      const grid = document.createElement('div');
      grid.className = 'ble-cells-grid';
      cells.forEach((v, idx) => {
        const tile = document.createElement('div');
        tile.className = 'ble-cell';
        if (idx === minIdx) tile.classList.add('cell-min');
        if (idx === maxIdx) tile.classList.add('cell-max');
        const num = document.createElement('span');
        num.className = 'ble-cell-num';
        num.textContent = 'C' + (idx + 1);
        const val = document.createElement('b');
        val.className = 'ble-cell-v';
        val.textContent = v != null ? v.toFixed(3) + ' V' : '—';
        tile.append(num, val);
        if (res[idx] != null) {
          const r = document.createElement('span');
          r.className = 'ble-cell-r';
          r.textContent = res[idx].toFixed(3) + ' Ω';
          tile.appendChild(r);
        }
        grid.appendChild(tile);
      });
      body.appendChild(grid);
    }
  } else {
    // Atorch
    const mainItems = [
      ['Потужність', fmtNum(last.p, 1, 'W')],
      ['Напруга', fmtNum(last.v, 1, 'V')],
      ['Струм', fmtNum(last.i, 3, 'A')],
      ['Енергія', fmtNum(last.e, 2, 'kWh')]
    ];
    mainItems.forEach(([label, val]) => {
      if (val != null) primary.appendChild(makeMetricTile(label, val));
    });

    secondary.textContent = '';
    const extraGrid = document.createElement('div');
    extraGrid.className = 'ble-kv-grid ble-atorch-extra';
    const extraItems = [
      ['Частота', fmtNum(last.f, 1, 'Hz')],
      ['cos φ', fmtNum(last.pf, 3)],
      ['Температура', fmtNum(last.t, 0, '°C')],
      ['Напрацювання', fmtRuntime(last.run)],
      // Raw meter numbers, the scale is unknown
      ['Ціна', fmtNum(last.price)],
      ['Standby', fmtNum(last.stby)]
    ];
    extraItems.forEach(([label, val]) => {
      if (val != null) extraGrid.appendChild(makeMetricTile(label, val));
    });
    if (extraGrid.children.length) secondary.appendChild(extraGrid);
  }
}

// Read-only BMS settings. Older firmware has no settings node, then the section is absent.
function updateBleCardSettings(card, settings, st) {
  const secondary = card.querySelector('.ble-secondary');
  let details = secondary.querySelector('details.ble-settings');
  const groups = jkSettingsGroups(settings);
  if (!groups.length) {
    if (details) details.remove();
    return;
  }

  if (!details) {
    details = document.createElement('details');
    details.className = 'ble-details ble-settings';
    details.open = !!st.settingsOpen;
    details.addEventListener('toggle', () => { st.settingsOpen = details.open; });
    const summary = document.createElement('summary');
    summary.textContent = 'Налаштування BMS';
    const newBody = document.createElement('div');
    newBody.className = 'ble-details-body';
    details.append(summary, newBody);
    secondary.appendChild(details);
  }

  // New readings arrive often, settings rarely: keep the DOM while they are the same
  const signature = JSON.stringify(settings);
  if (details.settingsSignature === signature) return;
  details.settingsSignature = signature;

  const body = details.querySelector('.ble-details-body');
  body.textContent = '';
  groups.forEach(group => {
    const heading = document.createElement('p');
    heading.className = 'collector-subheading';
    heading.textContent = group.title;
    const grid = document.createElement('div');
    grid.className = 'ble-kv-grid';
    group.items.forEach(([label, val]) => grid.appendChild(makeMetricTile(label, val)));
    body.append(heading, grid);
  });

  if (settings.time) {
    const instant = parseDeviceTime(settings.time);
    const saved = document.createElement('p');
    saved.className = 'ble-cells-summary';
    saved.textContent = 'Записано: ' + (instant ? formatBrowserDateTime(instant) : String(settings.time));
    body.appendChild(saved);
  }
}

// Groups with at least one known field; missing fields are skipped, 0 is kept
function jkSettingsGroups(settings) {
  if (!settings || typeof settings !== 'object') return [];
  return JK_SETTINGS_GROUPS.map(group => {
    const items = [];
    group.fields.forEach(([key, label, unit, digits]) => {
      const raw = settings[key];
      const val = unit === JK_SWITCH ? fmtSwitch(raw) : fmtNum(raw, digits, unit);
      if (val != null) items.push([label, val]);
    });
    if (group.withCtrl) items.push(...jkCtrlItems(settings.ctrl));
    return { title: group.title, items: items };
  }).filter(group => group.items.length);
}

function jkCtrlItems(value) {
  const mask = finiteNumber(value);
  if (mask == null) return [];
  return JK_CTRL_BITS.map(([bit, label, whenSet, whenClear]) => (
    [label, (mask & (1 << bit)) !== 0 ? whenSet : whenClear]
  ));
}

function fmtSwitch(value) {
  const n = typeof value === 'boolean' ? Number(value) : finiteNumber(value);
  if (n == null) return null;
  return n ? 'Увімк' : 'Вимк';
}

// ---------- Daily charts ----------

function renderSeriesChips(card, type, st) {
  const box = card.querySelector('.ble-series-chips');
  if (!box) return;
  box.textContent = '';
  const specs = ENERGY_SERIES[type] || ENERGY_SERIES.atorch;
  specs.forEach(spec => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ble-series-chip';
    btn.dataset.series = spec.key;
    const on = !!st.visibleSeries[spec.key];
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    const dot = document.createElement('span');
    dot.className = 'ble-chip-dot';
    dot.style.background = spec.color;
    const text = document.createElement('span');
    text.textContent = spec.label + ' (' + spec.unit + ')';
    btn.append(dot, text);
    box.appendChild(btn);
  });
}

function isBleChartToday(st) {
  return st.chartDay != null && st.chartDay === startOfLocalDay(new Date()).getTime();
}

function syncBleChartNav(card, st) {
  const day = new Date(st.chartDay);
  const input = card.querySelector('.ble-chart-day');
  if (input) input.value = formatLocalDateInput(day);
  const next = card.querySelector('.ble-chart-next');
  if (!next) return;
  const onToday = isBleChartToday(st) || st.chartDay > startOfLocalDay(new Date()).getTime();
  next.classList.toggle('disabled', onToday);
  next.setAttribute('aria-disabled', onToday ? 'true' : 'false');
}

function destroyBleChart(st) {
  if (!st || !st.chart) return;
  st.chart.destroy();
  st.chart = null;
}

// Energy day node: hh -> mm -> ss -> reading JSON
function collectEnergyPoints(node, year, month, day, rangeStart, rangeEnd) {
  const points = [];
  function walk(current, parts) {
    if (!current || typeof current !== 'object') return;
    if (parts.length === 3) {
      const hour = +parts[0];
      const minute = +parts[1];
      const second = +parts[2];
      if (hour > 23 || minute > 59 || second > 59 || Number.isNaN(hour) || Number.isNaN(minute) || Number.isNaN(second)) return;
      const ms = kyivWallTimeToDate(year, month, day, hour, minute, second).getTime();
      if (ms >= rangeStart && ms < rangeEnd) points.push({ x: ms, r: current });
      return;
    }
    Object.keys(current).forEach(key => {
      if (!/^\d{1,2}$/.test(key)) return;
      walk(current[key], parts.concat(key));
    });
  }
  walk(node, []);
  return points;
}

function readEnergyFolders(sensorId, ble, folders, rangeStart, rangeEnd) {
  return Promise.all(folders.map(folder => new Promise((resolve, reject) => {
    db.ref('energy/' + sensorId + '/' + ble + '/' + folder.path).once('value', snapshot => {
      resolve(collectEnergyPoints(snapshot.val(), folder.year, folder.month, folder.day, rangeStart, rangeEnd));
    }, err => reject(err));
  }))).then(groups => mergeEnergyPoints(groups));
}

function mergeEnergyPoints(groups) {
  const merged = new Map();
  groups.forEach(list => list.forEach(pt => merged.set(pt.x, pt)));
  return Array.from(merged.values()).sort((a, b) => a.x - b.x);
}

function loadBleChartDay(entry, ble, dayDate) {
  const st = entry.collector && entry.collector.bleStates[ble];
  if (!st) return;
  const card = entry.li.querySelector('.ble-card[data-ble="' + ble + '"]');
  if (!card) return;
  const bounds = localDayBounds(dayDate);
  const dayKey = formatLocalDateInput(bounds.start);
  const requestId = (st.chartRequest || 0) + 1;
  st.chartRequest = requestId;
  st.chartDay = bounds.start.getTime();
  syncBleChartNav(card, st);

  const isToday = isBleChartToday(st);
  if (!isToday && st.dayCache[dayKey]) {
    renderBleChart(card, st, st.dayCache[dayKey], bounds);
    return;
  }

  const folders = kyivFoldersForLocalDay(bounds);
  readEnergyFolders(entry.sensorId, ble, folders, bounds.start.getTime(), bounds.end.getTime()).then(points => {
    if (st.chartRequest !== requestId || !entry.li.isConnected) return;
    if (isToday) {
      st.todayPoints = points;
      st.lastPointMs = points.length ? points[points.length - 1].x : 0;
      const last = entry.collector.devices[ble] && entry.collector.devices[ble].last;
      if (last && last.time) mergeSingleTodayPoint(st, last, bounds);
      renderBleChart(card, st, st.todayPoints, bounds);
    } else {
      st.dayCache[dayKey] = points;
      renderBleChart(card, st, points, bounds);
    }
  }).catch(err => console.log(err && err.message ? err.message : err));
}

function mergeSingleTodayPoint(st, last, bounds) {
  const instant = parseDeviceTime(last && last.time);
  if (!instant) return false;
  const x = instant.getTime();
  if (x < bounds.start.getTime() || x >= bounds.end.getTime()) return false;
  const existing = st.todayPoints.find(pt => pt.x === x);
  if (existing) {
    existing.r = last;
    return false;
  }
  st.todayPoints.push({ x: x, r: last });
  st.todayPoints.sort((a, b) => a.x - b.x);
  if (x > st.lastPointMs) st.lastPointMs = x;
  return true;
}

function upsertBleTodayPoint(entry, ble, last) {
  const st = entry.collector && entry.collector.bleStates[ble];
  if (!st || !isBleChartToday(st)) return;
  const card = entry.li.querySelector('.ble-card[data-ble="' + ble + '"]');
  if (!card) return;
  const bounds = localDayBounds(new Date(st.chartDay));
  if (!mergeSingleTodayPoint(st, last, bounds)) return;
  renderBleChart(card, st, st.todayPoints, bounds);
}

// Read only missed Kyiv hour nodes between lastPointMs and now.
function catchUpBleTodayChart(entry, ble, st) {
  if (!isBleChartToday(st)) return;
  const now = Date.now();
  const bounds = localDayBounds(new Date(st.chartDay));
  const fromMs = Math.max(bounds.start.getTime(), st.lastPointMs || bounds.start.getTime());
  if (now - fromMs < 60 * 1000) return;

  const hourTargets = [];
  const seen = new Set();
  const pad = n => ('0' + n).slice(-2);
  let cursor = fromMs;
  while (cursor <= now) {
    const parts = readZonedParts(new Date(cursor), DEVICE_TIME_ZONE);
    const key = parts.year + '/' + pad(parts.month) + '/' + pad(parts.day) + '/' + pad(parts.hour);
    if (!seen.has(key)) {
      seen.add(key);
      hourTargets.push({ year: parts.year, month: parts.month, day: parts.day, hour: parts.hour, path: key });
    }
    cursor += 30 * 60 * 1000;
  }
  const nowParts = readZonedParts(new Date(now), DEVICE_TIME_ZONE);
  const nowKey = nowParts.year + '/' + pad(nowParts.month) + '/' + pad(nowParts.day) + '/' + pad(nowParts.hour);
  if (!seen.has(nowKey)) {
    hourTargets.push({ year: nowParts.year, month: nowParts.month, day: nowParts.day, hour: nowParts.hour, path: nowKey });
  }

  const requestId = st.chartRequest;
  Promise.all(hourTargets.map(h => new Promise((resolve, reject) => {
    db.ref('energy/' + entry.sensorId + '/' + ble + '/' + h.path).once('value', snapshot => {
      const node = snapshot.val();
      const pts = [];
      if (node && typeof node === 'object') {
        Object.keys(node).forEach(mm => {
          const minNode = node[mm];
          if (!minNode || typeof minNode !== 'object') return;
          Object.keys(minNode).forEach(ss => {
            const m = +mm, s = +ss;
            if (m > 59 || s > 59 || Number.isNaN(m) || Number.isNaN(s)) return;
            const ms = kyivWallTimeToDate(h.year, h.month, h.day, h.hour, m, s).getTime();
            if (ms >= bounds.start.getTime() && ms < bounds.end.getTime()) {
              pts.push({ x: ms, r: minNode[ss] });
            }
          });
        });
      }
      resolve(pts);
    }, err => reject(err));
  }))).then(groups => {
    if (st.chartRequest !== requestId || !isBleChartToday(st) || !entry.li.isConnected) return;
    const merged = mergeEnergyPoints([st.todayPoints].concat(groups));
    if (merged.length === st.todayPoints.length) return;
    st.todayPoints = merged;
    st.lastPointMs = merged.length ? merged[merged.length - 1].x : st.lastPointMs;
    const card = entry.li.querySelector('.ble-card[data-ble="' + ble + '"]');
    if (card) renderBleChart(card, st, st.todayPoints, bounds);
  }).catch(err => console.log(err && err.message ? err.message : err));
}

function buildBleDatasets(specs, points, visible) {
  return specs.map(spec => {
    const data = [];
    let prevX = null;
    points.forEach(pt => {
      const y = finiteNumber(pt.r && pt.r[spec.key]);
      if (y == null) return;
      if (prevX != null && pt.x - prevX > COLLECTOR_CHART_GAP_MS) {
        data.push({ x: prevX + 1, y: null });
      }
      data.push({ x: pt.x, y: y });
      prevX = pt.x;
    });
    return {
      label: spec.label,
      seriesKey: spec.key,
      seriesUnit: spec.unit,
      seriesDigits: spec.digits,
      yAxisID: 'y_' + spec.key,
      data: data,
      hidden: !visible[spec.key],
      borderColor: spec.color,
      backgroundColor: spec.color,
      borderWidth: 2,
      pointRadius: data.length > 120 ? 0 : 2,
      pointHoverRadius: 4,
      tension: 0,
      spanGaps: false,
      fill: false
    };
  });
}

function buildBleScales(specs, visible, bounds) {
  const dayEnd = bounds.end.getTime();
  const scales = {
    x: {
      type: 'linear',
      min: bounds.start.getTime(),
      max: dayEnd,
      afterBuildTicks: buildDayTicks,
      ticks: {
        maxRotation: 0,
        autoSkip: false,
        callback: function (value) {
          return formatChartTick(value, this.max);
        }
      }
    }
  };
  let visibleIndex = 0;
  specs.forEach(spec => {
    const on = !!visible[spec.key];
    const side = visibleIndex % 2 === 0 ? 'left' : 'right';
    if (on) visibleIndex++;
    scales['y_' + spec.key] = {
      type: 'linear',
      display: on,
      position: side,
      grace: '8%',
      grid: { drawOnChartArea: on && visibleIndex === 1 },
      ticks: {
        color: spec.color,
        callback: value => Number(value).toFixed(spec.digits === 3 ? 2 : spec.digits) + ' ' + spec.unit
      }
    };
  });
  return scales;
}

function renderBleChart(card, st, points, bounds) {
  const canvas = card.querySelector('.ble-chart-canvas');
  if (!canvas) return;
  const specs = ENERGY_SERIES[st.type] || ENERGY_SERIES.atorch;
  const datasets = buildBleDatasets(specs, points, st.visibleSeries);
  const scales = buildBleScales(specs, st.visibleSeries, bounds);

  if (!st.chart) {
    st.chart = new Chart(canvas, {
      type: 'line',
      data: { datasets: datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: 'x', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: items => formatBrowserDateTimeSeconds(new Date(items[0].parsed.x)),
              label: item => {
                const ds = item.dataset;
                const val = Number(item.parsed.y).toFixed(ds.seriesDigits);
                return ds.label + ': ' + val + ' ' + ds.seriesUnit;
              }
            }
          }
        },
        scales: scales
      }
    });
  } else {
    st.chart.data.datasets = datasets;
    st.chart.options.scales = scales;
    st.chart.update();
  }
}

// ---------- Commands ----------

function clearCollectorCommandTimer(entry) {
  const c = entry && entry.collector;
  if (!c) return;
  clearTimeout(c.cmdTimer);
  clearInterval(c.cmdTick);
  c.cmdTimer = null;
  c.cmdTick = null;
  c.cmdPending = null;
  setCollectorCommandButtonsDisabled(entry, false);
  syncCollectorCommandSub(entry);
}

function setCollectorCommandButtonsDisabled(entry, disabled) {
  if (!entry || !entry.li) return;
  entry.li.querySelectorAll('.collector-cmd, .collector-cfg-read, .collector-cfg-save').forEach(btn => {
    btn.disabled = disabled;
  });
}

function paintCollectorCommandStatus(entry, kind, text) {
  const box = entry.li.querySelector('.collector-cmd-status');
  if (!box) return;
  box.className = 'collector-cmd-status' + (kind ? ' cmd-' + kind : '');
  box.textContent = text || '';
}

function sendCollectorCommand(entry, command, onDone) {
  const c = entry && entry.collector;
  if (!c) return;
  if (c.cmdPending) {
    paintCollectorCommandStatus(entry, 'warn', 'Зачекайте завершення попередньої команди: ' + c.cmdPending);
    return;
  }
  const mac = commandKey(entry.sensorId, entry.sensorMac);
  const timeoutMs = (command === 'refresh' || command === 'rescan') ? COLLECTOR_CMD_TIMEOUT_LONG_MS : COLLECTOR_CMD_TIMEOUT_SHORT_MS;

  c.cmdPending = command;
  c.cmdSince = Date.now();
  c.cmdOnDone = onDone || null;
  setCollectorCommandButtonsDisabled(entry, true);
  paintCollectorCommandStatus(entry, 'pending', 'Надсилання ' + command + '...');

  const sent = fbSendCommand(mac, command);
  // Only after the write: the listener then starts with this command, not with the previous reply.
  syncCollectorCommandSub(entry);
  sent.then(() => {
    if (c.cmdPending !== command) return;
    paintCollectorCommandStatus(entry, 'pending', 'Виконується ' + command + ' (0 с)...');
    c.cmdTick = setInterval(() => {
      if (c.cmdPending !== command) return;
      const elapsed = Math.floor((Date.now() - c.cmdSince) / 1000);
      paintCollectorCommandStatus(entry, 'pending', 'Виконується ' + command + ' (' + elapsed + ' с)...');
    }, 1000);
    c.cmdTimer = setTimeout(() => {
      if (c.cmdPending !== command) return;
      clearCollectorCommandTimer(entry);
      paintCollectorCommandStatus(entry, 'error', 'Немає відповіді на ' + command + ' за ' + Math.round(timeoutMs / 1000) + ' с');
    }, timeoutMs);
  }).catch(err => {
    clearCollectorCommandTimer(entry);
    paintCollectorCommandStatus(entry, 'error', 'Помилка надсилання: ' + (err && err.message ? err.message : err));
  });
}

function onCollectorCommandValue(entry, value) {
  const c = entry && entry.collector;
  if (!c || typeof value !== 'string') return;
  const text = value.trim();
  if (!c.cmdPending) {
    if (text.startsWith('Done ') || text.startsWith('Error ')) {
      paintCollectorCommandStatus(entry, text.startsWith('Done ') ? 'ok' : 'error', 'Остання відповідь: ' + text);
    }
    return;
  }
  if (text === c.cmdPending) return;
  if (text.startsWith('Done ') || text.startsWith('Error ')) {
    const ok = text.startsWith('Done ');
    const cmd = c.cmdPending;
    const cb = c.cmdOnDone;
    clearCollectorCommandTimer(entry);
    paintCollectorCommandStatus(entry, ok ? 'ok' : 'error', cmd + ': ' + text);
    if (typeof cb === 'function') cb(ok, text);
  }
}

// ---------- Settings & Scan ----------

function normalizeConfig(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const toList = arr => {
    if (!arr) return [];
    const items = Array.isArray(arr) ? arr : Object.values(arr);
    return items.map(normalizeMacDash).filter(Boolean);
  };
  return {
    pollInterval: finiteNumber(raw.pollInterval) != null ? Math.round(finiteNumber(raw.pollInterval)) : 300,
    scanInterval: finiteNumber(raw.scanInterval) != null ? Math.round(finiteNumber(raw.scanInterval)) : 3600,
    scanDuration: finiteNumber(raw.scanDuration) != null ? Math.round(finiteNumber(raw.scanDuration)) : 10,
    add: toList(raw.add),
    ignore: toList(raw.ignore)
  };
}

function renderCollectorSettings(entry) {
  const c = entry.collector;
  const box = entry.li.querySelector('.collector-settings-body');
  if (!box) return;
  box.textContent = '';

  if (!c.draftConfig) {
    const p = document.createElement('p');
    p.className = 'collector-empty';
    p.textContent = 'Конфігурації ще немає в Firebase. Спочатку прочитайте її з плати, щоб не затерти списки add/ignore.';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-small waves-effect waves-light collector-cfg-read';
    btn.textContent = 'Прочитати з плати (save-config)';
    btn.disabled = !!c.cmdPending;
    box.append(p, btn);
    return;
  }

  const cfg = c.draftConfig;
  box.innerHTML = `
    <div class="collector-cfg-grid">
      <label>pollInterval, с (30..86400) <input type="number" class="cfg-poll" min="30" max="86400" step="1" inputmode="numeric"></label>
      <label>scanInterval, с (300..86400) <input type="number" class="cfg-scan-int" min="300" max="86400" step="1" inputmode="numeric"></label>
      <label>scanDuration, с (3..30) <input type="number" class="cfg-scan-dur" min="3" max="30" step="1" inputmode="numeric"></label>
    </div>
    <div class="collector-mac-lists">
      <div class="collector-mac-list" data-list="add">
        <p class="collector-subheading">add (до 16 MAC)</p>
        <div class="mac-chips"></div>
        <div class="mac-add-row">
          <input type="text" class="mac-input" placeholder="AA-BB-CC-DD-EE-FF" maxlength="17">
          <button type="button" class="btn-small waves-effect waves-light mac-add-btn">Додати</button>
        </div>
      </div>
      <div class="collector-mac-list" data-list="ignore">
        <p class="collector-subheading">ignore (до 16 MAC)</p>
        <div class="mac-chips"></div>
        <div class="mac-add-row">
          <input type="text" class="mac-input" placeholder="AA-BB-CC-DD-EE-FF" maxlength="17">
          <button type="button" class="btn-small waves-effect waves-light mac-add-btn">Додати</button>
        </div>
      </div>
    </div>
    <div class="collector-cfg-actions">
      <button type="button" class="btn-small waves-effect waves-light collector-cfg-save">Зберегти на плату</button>
      <button type="button" class="btn-small waves-effect grey darken-1 collector-cfg-read">Прочитати з плати</button>
    </div>
  `;

  box.querySelector('.cfg-poll').value = String(cfg.pollInterval);
  box.querySelector('.cfg-scan-int').value = String(cfg.scanInterval);
  box.querySelector('.cfg-scan-dur').value = String(cfg.scanDuration);
  renderMacChips(box.querySelector('.collector-mac-list[data-list="add"] .mac-chips'), cfg.add, 'add');
  renderMacChips(box.querySelector('.collector-mac-list[data-list="ignore"] .mac-chips'), cfg.ignore, 'ignore');
  setCollectorCommandButtonsDisabled(entry, !!c.cmdPending);
}

function renderMacChips(container, list, listName) {
  container.textContent = '';
  if (!list.length) {
    const span = document.createElement('span');
    span.className = 'collector-empty-inline';
    span.textContent = 'порожньо';
    container.appendChild(span);
    return;
  }
  list.forEach(mac => {
    const chip = document.createElement('span');
    chip.className = 'mac-chip';
    const text = document.createElement('span');
    text.textContent = mac;
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'mac-chip-remove';
    rm.dataset.list = listName;
    rm.dataset.mac = mac;
    rm.setAttribute('aria-label', 'Прибрати ' + mac);
    rm.textContent = '×';
    chip.append(text, rm);
    container.appendChild(chip);
  });
}

function renderCollectorScan(entry) {
  const c = entry.collector;
  const box = entry.li.querySelector('.collector-scan-body');
  if (!box) return;
  box.textContent = '';

  const heading = document.createElement('p');
  heading.className = 'collector-subheading';
  const scan = c.scan;
  if (!scan || typeof scan !== 'object') {
    heading.textContent = 'Останній scan';
    const p = document.createElement('p');
    p.className = 'collector-empty';
    p.textContent = 'Даних сканування ще немає.';
    box.append(heading, p);
    return;
  }
  const instant = parseDeviceTime(scan.time);
  const when = instant ? formatBrowserDateTime(instant) : (scan.time ? String(scan.time) : '');
  heading.textContent = 'Останній scan' + (when ? ' (' + when + ')' : '');
  box.appendChild(heading);

  const found = scan.found && typeof scan.found === 'object' ? scan.found : {};
  const macs = Object.keys(found).sort((a, b) => (finiteNumber(found[b] && found[b].rssi) || -999) - (finiteNumber(found[a] && found[a].rssi) || -999));
  if (!macs.length) {
    const p = document.createElement('p');
    p.className = 'collector-empty';
    p.textContent = 'Пристроїв не знайдено.';
    box.appendChild(p);
    return;
  }

  const list = document.createElement('div');
  list.className = 'collector-scan-list';
  macs.forEach(mac => {
    const item = found[mac] || {};
    const row = document.createElement('div');
    row.className = 'scan-row';
    const info = document.createElement('div');
    info.className = 'scan-info';
    const title = document.createElement('b');
    title.textContent = item.name ? String(item.name) : '(без назви)';
    const meta = document.createElement('span');
    meta.className = 'scan-meta';
    const parts = [mac];
    if (finiteNumber(item.rssi) != null) parts.push(item.rssi + ' dBm');
    if (item.ffe0) parts.push('FFE0');
    meta.textContent = parts.join(' · ');
    info.append(title, meta);

    const actions = document.createElement('div');
    actions.className = 'scan-actions';
    const btnAdd = document.createElement('button');
    btnAdd.type = 'button';
    btnAdd.className = 'btn-small waves-effect waves-light scan-to-list';
    btnAdd.dataset.target = 'add';
    btnAdd.dataset.mac = mac;
    btnAdd.textContent = 'В add';
    const btnIgn = document.createElement('button');
    btnIgn.type = 'button';
    btnIgn.className = 'btn-small waves-effect grey darken-1 scan-to-list';
    btnIgn.dataset.target = 'ignore';
    btnIgn.dataset.mac = mac;
    btnIgn.textContent = 'В ignore';
    actions.append(btnAdd, btnIgn);

    row.append(info, actions);
    list.appendChild(row);
  });
  box.appendChild(list);
}

function addMacToDraftList(entry, listName, rawMac) {
  const c = entry.collector;
  if (!c.draftConfig) {
    alert('Спочатку прочитайте конфігурацію з плати.');
    return;
  }
  const mac = normalizeMacDash(rawMac);
  if (!mac) {
    alert('Некоректний MAC: ' + rawMac);
    return;
  }
  const target = c.draftConfig[listName];
  const otherName = listName === 'add' ? 'ignore' : 'add';
  const other = c.draftConfig[otherName];
  const otherIdx = other.indexOf(mac);
  if (otherIdx >= 0) other.splice(otherIdx, 1);
  if (target.indexOf(mac) < 0) {
    if (target.length >= 16) {
      alert('У списку ' + listName + ' може бути не більше 16 MAC.');
      return;
    }
    target.push(mac);
  }
  c.configDirty = true;
  renderCollectorSettings(entry);
}

function saveCollectorConfig(entry) {
  const c = entry.collector;
  if (!c.draftConfig) return;
  const box = entry.li.querySelector('.collector-settings-body');
  const poll = readBoundedInt(box.querySelector('.cfg-poll').value, 30, 86400);
  const scanInt = readBoundedInt(box.querySelector('.cfg-scan-int').value, 300, 86400);
  const scanDur = readBoundedInt(box.querySelector('.cfg-scan-dur').value, 3, 30);
  if (poll == null) { alert('pollInterval має бути 30..86400'); return; }
  if (scanInt == null) { alert('scanInterval має бути 300..86400'); return; }
  if (scanDur == null) { alert('scanDuration має бути 3..30'); return; }
  if (c.draftConfig.add.length > 16 || c.draftConfig.ignore.length > 16) {
    alert('У списках add/ignore може бути до 16 MAC.');
    return;
  }

  const payload = {
    pollInterval: poll,
    scanInterval: scanInt,
    scanDuration: scanDur,
    add: c.draftConfig.add.length ? c.draftConfig.add : null,
    ignore: c.draftConfig.ignore.length ? c.draftConfig.ignore : null
  };
  db.ref('sensors/' + entry.sensorId + '/config').update(payload).then(() => {
    c.configDirty = false;
    sendCollectorCommand(entry, 'load-config');
  }).catch(err => {
    alert('Помилка запису config: ' + (err && err.message ? err.message : err));
  });
}

// ---------- Events journal ----------

// Listeners live only while both the card and the journal section are open. After the first load
// Firebase sends only new events. Runs every minute too, to move the range of days after midnight.
function syncCollectorEventSubs(entry) {
  const c = entry.collector;
  const section = entry.li.querySelector('.collector-events-section');
  const wanted = {};
  if (c.open && section && section.open) {
    const base = 'sensors/' + entry.sensorId + '/events/';
    const now = new Date();
    for (let i = 0; i < COLLECTOR_EVENTS_DAYS; i++) {
      wanted[base + kyivDayFolder(addLocalDays(now, -i)).path] = collectTimedEvents;
    }
    wanted[base + 'ms'] = collectUntimedEvents;
  }

  Object.keys(c.eventSubs).forEach(path => {
    if (wanted[path]) return;
    db.ref(path).off('value', c.eventSubs[path].fn);
    delete c.eventSubs[path];
  });

  const added = Object.keys(wanted).filter(path => !c.eventSubs[path]);
  if (!added.length) return;
  const box = entry.li.querySelector('.collector-events-body');
  if (box && !box.querySelector('.collector-events-list')) {
    box.innerHTML = '<p class="collector-empty">Завантаження журналу...</p>';
  }
  // All are registered before the first listener starts, so nothing is drawn from a part of the days.
  added.forEach(path => {
    const sub = { events: null, fn: null };
    sub.fn = snapshot => {
      sub.events = wanted[path](snapshot.val());
      showCollectorEvents(entry);
    };
    c.eventSubs[path] = sub;
  });
  added.forEach(path => {
    const sub = c.eventSubs[path];
    db.ref(path).on('value', sub.fn, err => {
      console.log(err && err.message ? err.message : err);
      sub.events = [];
      showCollectorEvents(entry);
    });
  });
}

function syncOpenCollectorEvents() {
  sensorsDataArray.forEach(entry => {
    if (entry.collector) syncCollectorEventSubs(entry);
  });
}

function reloadCollectorEvents(entry) {
  const c = entry.collector;
  Object.keys(c.eventSubs).forEach(path => db.ref(path).off('value', c.eventSubs[path].fn));
  c.eventSubs = {};
  const box = entry.li.querySelector('.collector-events-body');
  if (box) box.textContent = '';
  syncCollectorEventSubs(entry);
}

function showCollectorEvents(entry) {
  const subs = Object.values(entry.collector.eventSubs);
  if (!subs.length || subs.some(sub => !sub.events)) return;
  const all = [].concat(...subs.map(sub => sub.events));
  const timed = all.filter(ev => ev.timed).sort((a, b) => b.sortMs - a.sortMs);
  const untimed = all.filter(ev => !ev.timed).sort((a, b) => b.seq - a.seq);
  renderCollectorEvents(entry, timed.concat(untimed).slice(0, COLLECTOR_EVENTS_LIMIT));
}

function collectTimedEvents(node) {
  const out = [];
  function walk(current) {
    if (!current || typeof current !== 'object') return;
    if (typeof current.src === 'string') {
      const instant = parseDeviceTime(current.t);
      out.push({
        timed: true,
        sortMs: instant ? instant.getTime() : 0,
        timeText: instant ? formatBrowserDateTimeSeconds(instant) : (current.t ? String(current.t) : ''),
        src: current.src,
        dev: current.dev ? String(current.dev) : '',
        note: current.reset ? ('reset: ' + current.reset) : (current.note ? String(current.note) : '')
      });
      return;
    }
    Object.keys(current).forEach(k => walk(current[k]));
  }
  walk(node);
  return out;
}

function collectUntimedEvents(node) {
  const out = [];
  if (!node || typeof node !== 'object') return out;
  Object.keys(node).forEach(key => {
    const item = node[key];
    if (!item || typeof item !== 'object' || typeof item.src !== 'string') return;
    const parts = key.split('-');
    const seq = parts.length > 1 ? Number(parts[parts.length - 1]) || 0 : 0;
    out.push({
      timed: false,
      seq: seq,
      timeText: 'час невідомий',
      src: item.src,
      dev: item.dev ? String(item.dev) : '',
      note: item.reset ? ('reset: ' + item.reset) : (item.note ? String(item.note) : '')
    });
  });
  return out;
}

function renderCollectorEvents(entry, events) {
  const box = entry.li.querySelector('.collector-events-body');
  if (!box) return;
  box.textContent = '';
  if (!events.length) {
    const p = document.createElement('p');
    p.className = 'collector-empty';
    p.textContent = 'Подій за останні ' + COLLECTOR_EVENTS_DAYS + ' днів немає.';
    box.appendChild(p);
    return;
  }
  const ul = document.createElement('ul');
  ul.className = 'collector-events-list';
  events.forEach(ev => {
    const li = document.createElement('li');
    li.className = 'collector-event-row';
    const time = document.createElement('span');
    time.className = 'event-time';
    time.textContent = ev.timeText;
    const src = document.createElement('span');
    src.className = 'event-src event-src-' + ev.src.replace(/[^a-z0-9_-]/gi, '');
    src.textContent = ev.src;
    const detail = document.createElement('span');
    detail.className = 'event-detail';
    const devName = ev.dev && entry.collector.names[ev.dev] ? entry.collector.names[ev.dev] + ' (' + ev.dev + ')' : ev.dev;
    detail.textContent = [devName, ev.note].filter(Boolean).join(' · ');
    li.append(time, src, detail);
    ul.appendChild(li);
  });
  box.appendChild(ul);
}

// ---------- Delegated DOM events ----------

function onCollectorClick(e) {
  const li = e.target.closest('.sensors > li.is-collector');
  if (!li) return;
  const entry = sensorEntry(li.dataset.sensorId);
  if (!entry || !entry.collector) return;

  // Command buttons
  const cmdBtn = e.target.closest('.collector-cmd');
  if (cmdBtn && li.contains(cmdBtn)) {
    e.preventDefault();
    const cmd = cmdBtn.dataset.cmd;
    if (cmd === 'live') {
      const sec = readBoundedInt(li.querySelector('.collector-live-sec').value, 5, 60);
      const min = readBoundedInt(li.querySelector('.collector-live-min').value, 1, 60);
      if (sec == null) { alert('Крок має бути від 5 до 60 с'); return; }
      if (min == null) { alert('Тривалість має бути від 1 до 60 хв'); return; }
      sendCollectorCommand(entry, 'live:' + sec + ':' + min);
    } else {
      sendCollectorCommand(entry, cmd);
    }
    return;
  }

  // Settings buttons
  if (e.target.closest('.collector-cfg-read')) {
    e.preventDefault();
    // Firebase sends no event when the board writes the same config, so the form is reset on the reply.
    sendCollectorCommand(entry, 'save-config', ok => {
      if (!ok) return;
      const c = entry.collector;
      c.configDirty = false;
      c.draftConfig = normalizeConfig(c.config);
      renderCollectorSettings(entry);
    });
    return;
  }
  if (e.target.closest('.collector-cfg-save')) {
    e.preventDefault();
    saveCollectorConfig(entry);
    return;
  }
  const macAddBtn = e.target.closest('.mac-add-btn');
  if (macAddBtn && li.contains(macAddBtn)) {
    e.preventDefault();
    const listBox = macAddBtn.closest('.collector-mac-list');
    const input = listBox.querySelector('.mac-input');
    addMacToDraftList(entry, listBox.dataset.list, input.value);
    input.value = '';
    return;
  }
  const macRmBtn = e.target.closest('.mac-chip-remove');
  if (macRmBtn && li.contains(macRmBtn)) {
    e.preventDefault();
    const listName = macRmBtn.dataset.list;
    const mac = macRmBtn.dataset.mac;
    const list = entry.collector.draftConfig && entry.collector.draftConfig[listName];
    if (list) {
      const idx = list.indexOf(mac);
      if (idx >= 0) list.splice(idx, 1);
      entry.collector.configDirty = true;
      renderCollectorSettings(entry);
    }
    return;
  }
  const scanBtn = e.target.closest('.scan-to-list');
  if (scanBtn && li.contains(scanBtn)) {
    e.preventDefault();
    addMacToDraftList(entry, scanBtn.dataset.target, scanBtn.dataset.mac);
    return;
  }

  // Events refresh
  if (e.target.closest('.collector-events-refresh')) {
    e.preventDefault();
    reloadCollectorEvents(entry);
    return;
  }

  // BLE card actions
  const bleCard = e.target.closest('.ble-card');
  if (!bleCard || !li.contains(bleCard)) return;
  const ble = bleCard.dataset.ble;
  const st = entry.collector.bleStates[ble];
  if (!st) return;

  if (e.target.closest('.ble-edit-name')) {
    e.preventDefault();
    st.editingName = !st.editingName;
    const editor = bleCard.querySelector('.ble-name-editor');
    editor.hidden = !st.editingName;
    if (st.editingName) {
      const input = editor.querySelector('.ble-name-input');
      input.value = entry.collector.names[ble] || '';
      input.focus();
    }
    return;
  }
  if (e.target.closest('.ble-name-cancel')) {
    e.preventDefault();
    st.editingName = false;
    bleCard.querySelector('.ble-name-editor').hidden = true;
    return;
  }
  if (e.target.closest('.ble-name-save')) {
    e.preventDefault();
    const input = bleCard.querySelector('.ble-name-input');
    const val = input.value.trim();
    db.ref('sensors/' + entry.sensorId + '/names/' + ble).set(val || null).then(() => {
      st.editingName = false;
      bleCard.querySelector('.ble-name-editor').hidden = true;
    }).catch(err => alert('Помилка збереження назви: ' + (err && err.message ? err.message : err)));
    return;
  }

  // BLE chart nav
  if (e.target.closest('.ble-chart-prev')) {
    e.preventDefault();
    const cur = new Date(st.chartDay || Date.now());
    loadBleChartDay(entry, ble, new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() - 1));
    return;
  }
  if (e.target.closest('.ble-chart-next')) {
    e.preventDefault();
    if (isBleChartToday(st)) return;
    const cur = new Date(st.chartDay || Date.now());
    loadBleChartDay(entry, ble, new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 1));
    return;
  }
  if (e.target.closest('.ble-chart-today')) {
    e.preventDefault();
    loadBleChartDay(entry, ble, new Date());
    return;
  }

  // Series toggle chip
  const chip = e.target.closest('.ble-series-chip');
  if (chip && bleCard.contains(chip)) {
    e.preventDefault();
    const key = chip.dataset.series;
    const currentOn = !!st.visibleSeries[key];
    const onCount = Object.keys(st.visibleSeries).filter(k => st.visibleSeries[k]).length;
    if (currentOn && onCount <= 1) return;
    st.visibleSeries[key] = !currentOn;
    chip.setAttribute('aria-pressed', st.visibleSeries[key] ? 'true' : 'false');
    saveSeriesSelection(entry.sensorId, ble, st.visibleSeries);
    const bounds = localDayBounds(new Date(st.chartDay));
    const dayKey = formatLocalDateInput(bounds.start);
    const points = isBleChartToday(st) ? st.todayPoints : (st.dayCache[dayKey] || []);
    renderBleChart(bleCard, st, points, bounds);
  }
}

// Typed intervals go to the draft at once, because editing the MAC lists redraws the form from it.
function onCollectorInput(e) {
  const li = e.target.closest('.sensors > li.is-collector');
  const entry = li && sensorEntry(li.dataset.sensorId);
  const c = entry && entry.collector;
  if (!c || !c.draftConfig) return;
  const fields = { 'cfg-poll': 'pollInterval', 'cfg-scan-int': 'scanInterval', 'cfg-scan-dur': 'scanDuration' };
  const cls = Object.keys(fields).find(name => e.target.classList.contains(name));
  if (!cls) return;
  c.draftConfig[fields[cls]] = e.target.value;
  c.configDirty = true;
}

function onCollectorChange(e) {
  const li = e.target.closest('.sensors > li.is-collector');
  if (!li) return;
  const entry = sensorEntry(li.dataset.sensorId);
  if (!entry || !entry.collector) return;

  if (e.target.classList.contains('ble-chart-day')) {
    const bleCard = e.target.closest('.ble-card');
    if (!bleCard || !e.target.value) return;
    const parts = e.target.value.split('-').map(Number);
    loadBleChartDay(entry, bleCard.dataset.ble, new Date(parts[0], parts[1] - 1, parts[2]));
    return;
  }
  if (e.target.closest('.collector-settings-body')) {
    entry.collector.configDirty = true;
  }
}
