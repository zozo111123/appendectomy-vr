# Appendectomy VR (כריתת תוספתן · סימולטור VR)

An open-appendectomy simulator for medical students: WebXR (Meta Quest browser) and desktop, Hebrew/English.
Three free cuts, each scored on accuracy, with retries and a summary (first try and last try):

1. **Skin incision** over McBurney's point: gridiron or Lanz. Scored on distance from McBurney (cm), direction
   (within 10° full marks, 25° or more off both = neither) and length (4 to 7 cm). The skin really splits along the
   line, and the walls show epidermis, dermis and lobulated fat with mild bleeding.
2. **External oblique aponeurosis**: scored on the angle to the fibres and on the length of the opening. The slit
   opens onto the muscle beneath.
3. **Dividing the appendix** between the tie and the clamp. Scored on the position (mm from the base).

Content and thresholds are a **draft for clinical review** (`scene/texts.js`, `scene/score.js`).
Geometry is built in code (three.js 0.180, from jsdelivr). Surfaces are photographic textures made in Zohar's Gemini app
(`work/src/*.jpeg` + prompt sidecars), processed by `tools/textures.py` (crop, de-light, de-glint, Real-ESRGAN x4) into
`tex/`; the room is a Gemini 360 panorama (`tex/or_pano.jpg`, 8192x4096) that also lights the steel. Sounds are synthesised.

## Run locally
```
py tools/serve.py 8766          # no-cache static server (or the "appendectomy-vr" config in ../.claude/launch.json)
```
Open http://localhost:8766/index.html . URL params: `lang=en`, `autostart` (skips the start screen), `xrview`
(desktop preview of the headset composition).

## Test
```
PYTHONIOENCODING=utf-8 py tools/e2e.py      # ~40 s, screenshots in work/check/e2e/
```
Drives the real mouse through the whole procedure (a bad incision, a retry, all three cuts, a stroke that misses the
appendix, the summary, the language switch, restart) and fails on any failed check, page error or failed request.

## Files
| file | what |
|---|---|
| `index.html` | start screen (language, Start, ENTER VR), import map |
| `sim.js` | flow, input (mouse / controller ray + trigger / gaze dwell on buttons), camera, HUD, `window.__sim` hooks |
| `scene/anatomy.js` | body surface and landmarks (umbilicus, ASIS, McBurney), field coordinates |
| `scene/tissue.js` | skin that splits along the incision, layered wound walls, fascia floor, muscle |
| `scene/appendix.js` | caecum, inflamed appendix, tie, clamp, Babcock; division |
| `scene/room.js` | operating room, drapes with the prepped window, monitor, lamp, Mayo tray |
| `scene/instruments.js` | scalpel, retractor, artery forceps, Babcock |
| `scene/score.js`, `scene/texts.js` | scoring and all texts (he / en) |
| `scene/ui.js` | canvas-drawn panel and buttons (adapted from the vr-sim engine) |
| `sw.js` | offline cache for the published version (`appendectomy-vr-v1`, deletes only its own old caches) |

## Not verified
Not tried in a real headset (frame rate, panel readability, controller feel). Not published.
