https://abajavascript.github.io/firebase-termo/

## Relay history

Light controllers write each relay change to `relays/{id}/yyyy/mm/dd/hh/mm` as `{ "r": "...." }`. The rightmost character of `r` is relay 0. The light card draws that history for a day, a week, or a month: a red segment while the relay is on, a gray segment while it is off. The day scale labels hours. The week and month scales label days, and the hour of a change stays on the dot.

## Device information

An open card shows `sensorsList/{id}/ip` and whatever fields exist in `sensorsList/{id}/diagnostics`. The refresh button asks the controller for fresh values.

A device is a light controller when `diagnostics.deviceType` is listed in `LIGHT_DEVICE_TYPES` (`scripts/light.js`) or when `sensors/{id}/last` has a relay state `r` and no temperature `t`. The `ip` field does not affect the type.

## Card order

On a phone, drag the handle on the left of a card to change the order. The new order is saved and stays after reload.

## Examples of Drag&Drop functionality

Drag & Drop List Items with JQuery
https://drive.google.com/drive/folders/1Lrf3fIyNdjs-f7d9_4UgIabGbamRXwlD

Drag & Drop List using HTML CSS & JavaScript
https://codepen.io/fadzrinmadu/pen/NWpvmMb

Drag & Drop List Items
https://codepen.io/retrofuturistic/pen/tlbHE
