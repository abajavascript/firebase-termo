// Device Information section of a card. Data is the sensorsList/{id} entry: top-level ip
// and the diagnostics object. Every field is optional, and 0 is a valid value.
const USAGE_WARN_PERCENT = 75;
const USAGE_HIGH_PERCENT = 90;

const DEVICE_INFO_GROUPS = [
  {
    title: 'Device',
    fields: [
      ['deviceType', 'Type', infoText],
      ['chipModel', 'Chip', infoText],
      ['chipRevision', 'Chip revision', infoCount],
      ['chipCores', 'Cores', infoCount],
      ['cpuFreqMHz', 'CPU', infoMegahertz],
      ['apbFreqHz', 'APB', infoHertz]
    ]
  },
  {
    title: 'Network',
    fields: [
      ['ip', 'IP', infoText],
      ['rssi', 'RSSI', infoRssi]
    ]
  },
  {
    title: 'Firmware and Flash',
    usage: { label: 'Firmware / OTA partition', used: d => d.sketchSize, total: d => d.otaPartitionSize },
    fields: [
      ['firmwareVersion', 'Firmware', infoText],
      ['sdkVersion', 'SDK', infoText],
      ['arduinoCoreVersion', 'Arduino core', infoText],
      ['sketchSize', 'Firmware size', infoBytes],
      ['otaPartitionSize', 'OTA partition', infoBytes],
      ['freeSketchSpace', 'Space for OTA update', infoBytes, 'Місце для нової прошивки, а не вільне місце в поточному розділі'],
      ['flashChipSize', 'Flash size', infoBytes],
      ['flashChipSpeedHz', 'Flash speed', infoHertz]
    ]
  },
  {
    title: 'RAM',
    usage: { label: 'Heap used', used: d => usedFromFree(d.heapSize, d.freeHeap), total: d => d.heapSize },
    extraUsage: { label: 'PSRAM used', used: d => usedFromFree(d.psramSize, d.freePsram), total: d => d.psramSize },
    fields: [
      ['heapSize', 'Heap size', infoBytes],
      ['freeHeap', 'Free heap', infoBytes],
      ['minFreeHeap', 'Min free heap', infoBytes],
      ['maxAllocHeap', 'Largest free block', infoBytes],
      ['psramSize', 'PSRAM size', infoBytes],
      ['freePsram', 'Free PSRAM', infoBytes]
    ]
  },
  {
    title: 'Filesystem',
    usage: { label: 'Filesystem used', used: d => d.filesystemUsedBytes, total: d => d.filesystemTotalBytes },
    fields: [
      ['filesystemTotalBytes', 'Total', infoBytes],
      ['filesystemUsedBytes', 'Used', infoBytes]
    ]
  },
  {
    title: 'Runtime',
    fields: [
      ['uptimeSeconds', 'Uptime', infoUptime],
      ['updatedAt', 'Updated', infoTimestamp]
    ]
  }
];

// Formatters return '' for a value that is missing or invalid, and the row is then left out.
function infoText(value) {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}

function nonNegative(value) {
  const n = finiteNumber(value);
  return n != null && n >= 0 ? n : null;
}

function trimDecimals(n, digits) {
  return String(Number(n.toFixed(digits)));
}

function infoCount(value) {
  const n = nonNegative(value);
  return n == null ? '' : String(n);
}

function infoMegahertz(value) {
  const n = nonNegative(value);
  return n == null ? '' : trimDecimals(n, 2) + ' MHz';
}

function infoHertz(value) {
  const n = nonNegative(value);
  return n == null ? '' : infoMegahertz(n / 1e6);
}

function infoBytes(value) {
  const n = nonNegative(value);
  if (n == null) return '';
  return n >= 1048576 ? trimDecimals(n / 1048576, 2) + ' MiB' : trimDecimals(n / 1024, 1) + ' KiB';
}

function infoRssi(value) {
  const n = finiteNumber(value);
  return n == null ? '' : n + ' dBm';
}

function infoUptime(value) {
  const n = nonNegative(value);
  if (n == null) return '';
  const total = Math.floor(n);
  const days = Math.floor(total / 86400);
  const hours = Math.floor(total / 3600) % 24;
  const minutes = Math.floor(total / 60) % 60;
  if (days) return days + 'd ' + hours + 'h ' + minutes + 'm';
  if (hours) return hours + 'h ' + minutes + 'm';
  if (minutes) return minutes + 'm ' + (total % 60) + 's';
  return total + 's';
}

function infoTimestamp(value) {
  const n = finiteNumber(value);
  if (n == null || n <= 0) return '';
  const date = new Date(n);
  return Number.isNaN(date.getTime()) ? '' : formatBrowserDateTime(date);
}

function usedFromFree(total, free) {
  const all = nonNegative(total);
  const rest = nonNegative(free);
  return all == null || rest == null ? null : all - rest;
}

// null when there is no meaningful percentage: a part is missing, total is 0, or used is out of range.
function usagePercent(used, total) {
  const part = nonNegative(used);
  const all = nonNegative(total);
  if (part == null || !all || part > all) return null;
  return part / all * 100;
}

function deviceInfoData(listEntry) {
  if (!listEntry || typeof listEntry !== 'object') return {};
  const diagnostics = listEntry.diagnostics && typeof listEntry.diagnostics === 'object' ? listEntry.diagnostics : {};
  return Object.assign({}, diagnostics, { ip: listEntry.ip });
}

function createUsageBar(usage, data) {
  const percent = usage ? usagePercent(usage.used(data), usage.total(data)) : null;
  if (percent == null) return null;
  const text = percent.toFixed(1) + '%';
  const box = document.createElement('div');
  box.className = 'info-usage';
  if (percent >= USAGE_HIGH_PERCENT) box.classList.add('usage-high');
  else if (percent >= USAGE_WARN_PERCENT) box.classList.add('usage-warn');
  const caption = document.createElement('div');
  caption.className = 'info-usage-caption';
  const name = document.createElement('span');
  name.textContent = usage.label;
  const value = document.createElement('b');
  value.textContent = text;
  caption.append(name, value);
  const track = document.createElement('div');
  track.className = 'info-usage-track';
  track.setAttribute('role', 'meter');
  track.setAttribute('aria-label', usage.label);
  track.setAttribute('aria-valuemin', '0');
  track.setAttribute('aria-valuemax', '100');
  track.setAttribute('aria-valuenow', percent.toFixed(1));
  track.setAttribute('aria-valuetext', text);
  const fill = document.createElement('div');
  fill.className = 'info-usage-fill';
  fill.style.width = percent + '%';
  track.appendChild(fill);
  box.append(caption, track);
  return box;
}

function createInfoRow(key, label, text, hint) {
  const row = document.createElement('div');
  row.className = 'info-row';
  row.dataset.field = key;
  if (hint) row.title = hint;
  const term = document.createElement('dt');
  term.textContent = label;
  const value = document.createElement('dd');
  value.textContent = text;
  if (key === 'ip') value.appendChild(createCopyButton(text));
  row.append(term, value);
  return row;
}

function createCopyButton(text) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'info-copy';
  button.title = 'Копіювати IP';
  button.setAttribute('aria-label', 'Копіювати IP');
  const icon = document.createElement('i');
  icon.className = 'material-icons';
  icon.textContent = 'content_copy';
  button.appendChild(icon);
  button.addEventListener('click', () => {
    copyText(text).then(() => {
      icon.textContent = 'check';
      button.setAttribute('aria-label', 'IP скопійовано');
      setTimeout(() => {
        icon.textContent = 'content_copy';
        button.setAttribute('aria-label', 'Копіювати IP');
      }, 1500);
    }).catch(() => alert('Не вдалося скопіювати ' + text));
  });
  return button;
}

// navigator.clipboard exists only on https and localhost, and the browser can refuse it.
function copyText(text) {
  if (!navigator.clipboard) return copyTextFallback(text);
  return navigator.clipboard.writeText(text).catch(() => copyTextFallback(text));
}

function copyTextFallback(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch (err) {
    ok = false;
  }
  area.remove();
  return ok ? Promise.resolve() : Promise.reject(new Error('copy failed'));
}

// Called for every sensorsList snapshot. A card whose data did not change is left alone.
function renderDeviceInfo(entry, listEntry) {
  const box = entry.li.querySelector('.device-info-groups');
  if (!box) return;
  const data = deviceInfoData(listEntry);
  const signature = JSON.stringify(data);
  if (entry.deviceInfoSignature === signature) return;
  entry.deviceInfoSignature = signature;
  box.textContent = '';
  DEVICE_INFO_GROUPS.forEach(group => {
    const list = document.createElement('dl');
    group.fields.forEach(([key, label, format, hint]) => {
      const text = format(data[key]);
      if (text) list.appendChild(createInfoRow(key, label, text, hint));
    });
    if (!list.children.length) return;
    const section = document.createElement('section');
    section.className = 'info-group';
    const title = document.createElement('h6');
    title.textContent = group.title;
    section.appendChild(title);
    [group.usage, group.extraUsage].forEach(usage => {
      const bar = createUsageBar(usage, data);
      if (bar) section.appendChild(bar);
    });
    section.appendChild(list);
    box.appendChild(section);
  });
  entry.li.querySelector('.device-info-empty').hidden = !!box.children.length;
}
