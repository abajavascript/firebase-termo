https://abajavascript.github.io/firebase-termo/

## Relay history

Light controllers write each relay change to `relays/{id}/yyyy/mm/dd/hh/mm` as `{ "r": "...." }`. The rightmost character of `r` is relay 0. The light card draws that history for a day, a week, or a month: a red segment while the relay is on, a gray segment while it is off. The day scale labels hours. The week and month scales label days, and the hour of a change stays on the dot.

## Device information

An open card shows `sensorsList/{id}/ip` and whatever fields exist in `sensorsList/{id}/diagnostics`. The refresh button asks the controller for fresh values.

A device is a light controller when `diagnostics.deviceType` is listed in `LIGHT_DEVICE_TYPES` (`scripts/light.js`) or when `sensors/{id}/last` has a relay state `r` and no temperature `t`. The `ip` field does not affect the type.

## Energy collector (`Esp32-Energy-Collector`)

A device is an energy collector when `diagnostics.deviceType` is `Esp32-Energy-Collector` (`COLLECTOR_DEVICE_TYPES` in `scripts/energy.js`), or as a fallback when `sensors/{id}/last` has `devices` and `online` without `r` or `t`.

- **BLE devices**: read from `sensors/{esp}/devices/{ble}/info` and `last` (JK BMS and Atorch AC meters). Custom display names are stored separately at `sensors/{esp}/names/{ble}` so firmware updates to `info` do not overwrite them.
- **BMS settings**: a JK BMS card shows `sensors/{esp}/devices/{ble}/settings` in a collapsed, read-only "Налаштування BMS" section. The board writes this node after its first BMS read (and after each of its restarts) and when a setting changes, so `time` is when it was written, not when it was last checked. Without the node (older firmware) the section is hidden; missing fields are skipped.
- **Atorch raw values**: `last.price` and `last.stby` are shown as raw meter numbers without units, because their scale is unknown.
- **Daily charts**: read on demand from `energy/{esp}/{ble}/yyyy/mm/dd` only when the card is open. Today's chart is appended from `devices/{ble}/last`, and missed hours are fetched on reopen or tab resume.
- **Commands**: `refresh`, `rescan`, `live:<seconds>:<minutes>`, `live:off`, `save-config`, `load-config` are sent to `commands/{MAC}` (with colons), and `Done ...` / `Error ...` replies are displayed in the card.
- **Configuration & scan**: `sensors/{esp}/config` (`pollInterval`, `scanInterval`, `scanDuration`, `add`, `ignore`) and `sensors/{esp}/scan`.
- **Events**: latest entries from `sensors/{esp}/events/yyyy/mm/dd/...` and `sensors/{esp}/events/ms/...`, updated live while the journal section is open.
- Deleting a collector card also removes `energy/{id}`.

## Card order

On a phone, drag the handle on the left of a card to change the order. The new order is saved and stays after reload.

## Examples of Drag&Drop functionality

Drag & Drop List Items with JQuery
https://drive.google.com/drive/folders/1Lrf3fIyNdjs-f7d9_4UgIabGbamRXwlD

Drag & Drop List using HTML CSS & JavaScript
https://codepen.io/fadzrinmadu/pen/NWpvmMb

Drag & Drop List Items
https://codepen.io/retrofuturistic/pen/tlbHE
