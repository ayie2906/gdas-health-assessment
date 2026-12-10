# GDAS Bali – Retreat Health Assessment (trial)

Mobile-friendly health assessment form for GDAS Bali signature retreats (Mind Balance, Body Balance, Sleep Well, Detox) and custom retreats.

- `index.html` – the guest form (single file, no WordPress/Elementor needed)
- `Code.gs` – Google Apps Script that saves each submission as a PDF in Google Drive and emails it to the team
- `SETUP.md` – step-by-step setup

The form runs in **demo mode** until the Apps Script web app URL is added to `ENDPOINT` in `index.html`. In demo mode nothing is sent or stored.

Preselect a retreat with `?retreat=mind-balance`, `body-balance`, `sleep-well`, `detox` or `custom`.

Trial link: https://ayie2906.github.io/gdas-health-assessment/
