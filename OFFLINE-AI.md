# Discard AI — offline installation

Discard 6.3.9 supports a local SmolLM2 135M int8 model and runtime pack. The AI does not contact Hugging Face, a CDN, or an AI service during inference. This does not make Discard's multiplayer, login, or update features offline.

Use only on devices where the administrator permits offline AI and local software. The pack is about 160 MB (disk/download size, not peak RAM).

1. On an approved internet connection, download the `discard-ai-offline` artifact from the [Build offline AI pack workflow](https://github.com/helpmeid/Discard/actions/workflows/offline-ai.yml) after a successful run. Alternatively, run `python build-offline-ai.py` on an approved computer.
2. Extract the ZIP. In Discard 6.3.9 or later, open Discard AI, choose **Import offline AI folder**, and select the extracted folder containing the eight model/runtime files. Only import trusted packs because runtime files contain executable JavaScript.
3. Click **Start AI** or send a message. The app saves the pack in IndexedDB if the browser permits it; if storage is denied, the pack must be selected again in each new session.
4. AI memory is freed when the tab is inactive or after 90 seconds idle. Sending a message reloads local files. Responses are limited to 96 new tokens.

The model and runtime must first be downloaded as installation assets on an approved connection. No administrator restrictions are changed by this feature. The small model can be inaccurate; actual speed and memory use depend on the hardware.

Model: SmolLM2 135M Instruct, Apache-2.0; Transformers.js 3.5.2, Apache-2.0; ONNX Runtime, MIT.
