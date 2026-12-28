# OpenHiggsfield research sources

The public edition identifies the parity studio by route. Original links are recorded in the local research checkout under `data/research/`. Two repository names and three search queries use the same name. Their exact URLs are in the local edition.

28 December 2026 · [Product and module decisions](reuse-research.md) · [Deployment and model fit](runtime-options.md) · [Screen evidence](screen-map.md)

This index contains **100 GitHub candidates** and **354 public reference entries**. Start with the product decisions for the recommended combination. The tables include alternatives, comparators and exclusions. A source path establishes where to inspect a module. It does not certify compatibility, runtime performance, permission to use weights or exact parity.

## GitHub candidates

Each path points to the default branch commit returned during research. The adjacent short hash identifies that snapshot. License labels start with GitHub metadata, with manual flags for exceptions. Open the linked terms before adopting anything. Check nested notices, model cards, datasets, UI assets, codecs and hosted dependencies separately. Preserve upstream notices and record local changes. Missing or ambiguous permissions stay out of the distribution pending review. A separate process alone does not resolve license obligations.

### Execution and storage

| Repository | Pinned entry | Code terms | What to check |
|---|---|---|---|
| [workingprototype/Fuobe](https://github.com/workingprototype/Fuobe) | [`workflows`](https://github.com/workingprototype/Fuobe/tree/bad7364c8a70495e61ce4323b824b45e78428db1/workflows) · bad7364c | [MIT](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/LICENSE) | Fuobe workflow packs and local or hosted engine selection |
| [Comfy-Org/ComfyUI](https://github.com/Comfy-Org/ComfyUI) | [`comfy_execution`](https://github.com/Comfy-Org/ComfyUI/tree/f0c5e28f8d8e083bff003c144175964b94e40eaf/comfy_execution) · f0c5e28f | [GPL-3.0](https://github.com/Comfy-Org/ComfyUI/blob/f0c5e28f8d8e083bff003c144175964b94e40eaf/LICENSE) | ComfyUI graph execution, review GPL distribution separately |
| [googlecolab/colabtools](https://github.com/googlecolab/colabtools) | [`notebooks`](https://github.com/googlecolab/colabtools/tree/b82964b68358d9e6304689cc3db59b5e035a88ad/notebooks) · b82964b6 | [Apache-2.0](https://github.com/googlecolab/colabtools/blob/b82964b68358d9e6304689cc3db59b5e035a88ad/LICENSE) | Colab notebook examples for interactive runs |
| [FFmpeg/FFmpeg](https://github.com/FFmpeg/FFmpeg) | [`libavfilter`](https://github.com/FFmpeg/FFmpeg/tree/af0e760de077e781286603f4da79b59923933ac2/libavfilter) · af0e760d | [Build dependent](https://github.com/FFmpeg/FFmpeg/blob/af0e760de077e781286603f4da79b59923933ac2/LICENSE.md) | Media filters and export, record build flags and linked codecs |
| [transloadit/uppy](https://github.com/transloadit/uppy) | [`packages`](https://github.com/transloadit/uppy/tree/81501f8d41fc32de757f44d3f02b620f74d0fadc/packages) · 81501f8d | [MIT](https://github.com/transloadit/uppy/blob/81501f8d41fc32de757f44d3f02b620f74d0fadc/LICENSE) | Browser file selection and resumable uploads |
| [tus/tusd](https://github.com/tus/tusd) | [`pkg`](https://github.com/tus/tusd/tree/35065a452268df562a35f95ef096ae44fe986eac/pkg) · 35065a45 | [MIT](https://github.com/tus/tusd/blob/35065a452268df562a35f95ef096ae44fe986eac/LICENSE.txt) | Companion upload endpoint for large inputs |
| [seaweedfs/seaweedfs](https://github.com/seaweedfs/seaweedfs) | [`docker`](https://github.com/seaweedfs/seaweedfs/tree/35ccd279afabad7dfffa915da0d0cf6b2635dde8/docker) · 35ccd279 | [Apache-2.0](https://github.com/seaweedfs/seaweedfs/blob/35ccd279afabad7dfffa915da0d0cf6b2635dde8/LICENSE) | Optional private object store, test S3 compatibility |
| [postgres/postgres](https://github.com/postgres/postgres) | [`src`](https://github.com/postgres/postgres/tree/3ad2af9495aa1e3ef924a23e0b5cd947e884d85c/src) · 3ad2af94 | [PostgreSQL](https://github.com/postgres/postgres/blob/3ad2af9495aa1e3ef924a23e0b5cd947e884d85c/COPYRIGHT) | Durable project, job and ownership metadata on a user host |
| [keycloak/keycloak](https://github.com/keycloak/keycloak) | [`federation`](https://github.com/keycloak/keycloak/tree/a7a0e8276455bef1e02e2f89808b07cbfe57f445/federation) · a7a0e827 | [Apache-2.0](https://github.com/keycloak/keycloak/blob/a7a0e8276455bef1e02e2f89808b07cbfe57f445/LICENSE.txt) | Workspace sign-in and identity federation |
| [openfga/openfga](https://github.com/openfga/openfga) | [`pkg`](https://github.com/openfga/openfga/tree/aba82634ceb31e8bde33b9a07c4f176b37290e7d/pkg) · aba82634 | [Apache-2.0](https://github.com/openfga/openfga/blob/aba82634ceb31e8bde33b9a07c4f176b37290e7d/LICENSE) | Share and role checks for remote assets |
| [modelcontextprotocol/typescript-sdk](https://github.com/modelcontextprotocol/typescript-sdk) | [`examples`](https://github.com/modelcontextprotocol/typescript-sdk/tree/09a097deb995baa66467bf044d21b62c1f9a0eef/examples) · 09a097de | [Mixed MIT / Apache](https://github.com/modelcontextprotocol/typescript-sdk/blob/09a097deb995baa66467bf044d21b62c1f9a0eef/LICENSE) | Tool discovery and invocation over MCP |
| [langchain-ai/langgraph](https://github.com/langchain-ai/langgraph) | [`libs`](https://github.com/langchain-ai/langgraph/tree/b792412387b682fae4e5468f39e197d6bafccd52/libs) · b7924123 | [MIT](https://github.com/langchain-ai/langgraph/blob/b792412387b682fae4e5468f39e197d6bafccd52/LICENSE) | Agent planning, resumable approval and tool calls |

### Generation and processing

| Repository | Pinned entry | Code terms | What to check |
|---|---|---|---|
| [huggingface/diffusers](https://github.com/huggingface/diffusers) | [`src/diffusers/pipelines`](https://github.com/huggingface/diffusers/tree/487cf6385ccf61d2bd0d957129084f4106fe4b14/src/diffusers/pipelines) · 487cf638 | [Apache-2.0](https://github.com/huggingface/diffusers/blob/487cf6385ccf61d2bd0d957129084f4106fe4b14/LICENSE) | Image and video pipeline implementations |
| [QwenLM/Qwen-Image](https://github.com/QwenLM/Qwen-Image) | [`src`](https://github.com/QwenLM/Qwen-Image/tree/6b5e1f5cec987d404be5ac6657db3b9aacb56a89/src) · 6b5e1f5c | [Apache-2.0](https://github.com/QwenLM/Qwen-Image/blob/6b5e1f5cec987d404be5ac6657db3b9aacb56a89/LICENSE) | Image generation and editing reference |
| [Wan-Video/Wan2.1](https://github.com/Wan-Video/Wan2.1) | [`generate.py`](https://github.com/Wan-Video/Wan2.1/blob/9737cba9c1c3c4d04b33fcad41c111989865d315/generate.py) · 9737cba9 | [Apache-2.0](https://github.com/Wan-Video/Wan2.1/blob/9737cba9c1c3c4d04b33fcad41c111989865d315/LICENSE.txt) | Small text-to-video baseline |
| [Wan-Video/Wan2.2](https://github.com/Wan-Video/Wan2.2) | [`generate.py`](https://github.com/Wan-Video/Wan2.2/blob/1ea34ff48f87168174e12956e200b1d908b1c5ff/generate.py) · 1ea34ff4 | [Apache-2.0](https://github.com/Wan-Video/Wan2.2/blob/1ea34ff48f87168174e12956e200b1d908b1c5ff/LICENSE.txt) | Text, image, speech and animation variants with separate requirements |
| [hexgrad/kokoro](https://github.com/hexgrad/kokoro) | [`kokoro`](https://github.com/hexgrad/kokoro/tree/dfb907a02bba8152ca444717ca5d78747ccb4bec/kokoro) · dfb907a0 | [Apache-2.0](https://github.com/hexgrad/kokoro/blob/dfb907a02bba8152ca444717ca5d78747ccb4bec/LICENSE) | Local speech synthesis |
| [ggml-org/whisper.cpp](https://github.com/ggml-org/whisper.cpp) | [`examples`](https://github.com/ggml-org/whisper.cpp/tree/c331e9ca30b539cb5104150cabd654b6d6cd011c/examples) · c331e9ca | [MIT](https://github.com/ggml-org/whisper.cpp/blob/c331e9ca30b539cb5104150cabd654b6d6cd011c/LICENSE) | Portable transcription for CPU and Apple Silicon |
| [SYSTRAN/faster-whisper](https://github.com/SYSTRAN/faster-whisper) | [`faster_whisper`](https://github.com/SYSTRAN/faster-whisper/tree/619594221564e7928c830db85773aa407a047dcc/faster_whisper) · 61959422 | [MIT](https://github.com/SYSTRAN/faster-whisper/blob/619594221564e7928c830db85773aa407a047dcc/LICENSE) | GPU transcription worker |
| [ACE-Music/ACE-Step-1.5](https://github.com/ACE-Music/ACE-Step-1.5) | [`acestep`](https://github.com/ACE-Music/ACE-Step-1.5/tree/2e59c9d00d62c86ddb3d3b779203a20663f001f7/acestep) · 2e59c9d0 | [MIT](https://github.com/ACE-Music/ACE-Step-1.5/blob/2e59c9d00d62c86ddb3d3b779203a20663f001f7/LICENSE) | Music generation candidate, check model terms separately |
| [xinntao/Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) | [`realesrgan`](https://github.com/xinntao/Real-ESRGAN/tree/a4abfb2979a7bbff3f69f58f58ae324608821e27/realesrgan) · a4abfb29 | [BSD-3-Clause](https://github.com/xinntao/Real-ESRGAN/blob/a4abfb2979a7bbff3f69f58f58ae324608821e27/LICENSE) | Still-image restoration and tiling |
| [ostris/ai-toolkit](https://github.com/ostris/ai-toolkit) | [`config`](https://github.com/ostris/ai-toolkit/tree/0ac1c820c2c52ee21a0244e5e17569b06ad0b92d/config) · 0ac1c820 | [MIT](https://github.com/ostris/ai-toolkit/blob/0ac1c820c2c52ee21a0244e5e17569b06ad0b92d/LICENSE) | Training job configurations, audit base weights |

### Creative controls and models

| Repository | Pinned entry | Code terms | What to check |
|---|---|---|---|
| [xyflow/xyflow](https://github.com/xyflow/xyflow) | [`packages/react`](https://github.com/xyflow/xyflow/tree/69efc8ec49fd8521326898377a568ece0870da7b/packages/react) · 69efc8ec | [MIT](https://github.com/xyflow/xyflow/blob/69efc8ec49fd8521326898377a568ece0870da7b/LICENSE) | Graph editor, review Pro assets separately |
| [konvajs/react-konva](https://github.com/konvajs/react-konva) | [`src`](https://github.com/konvajs/react-konva/tree/be9feb46cacfdff6c4c3bb0277b222448c7c94f7/src) · be9feb46 | [MIT](https://github.com/konvajs/react-konva/blob/be9feb46cacfdff6c4c3bb0277b222448c7c94f7/LICENSE) | Layer manipulation on a React canvas |
| [facebookresearch/sam2](https://github.com/facebookresearch/sam2) | [`sam2`](https://github.com/facebookresearch/sam2/tree/2b90b9f5ceec907a1c18123530e92e794ad901a4/sam2) · 2b90b9f5 | [Apache-2.0](https://github.com/facebookresearch/sam2/blob/2b90b9f5ceec907a1c18123530e92e794ad901a4/LICENSE) | Promptable masks and tracked subjects |
| [DepthAnything/Depth-Anything-V2](https://github.com/DepthAnything/Depth-Anything-V2) | [`depth_anything_v2`](https://github.com/DepthAnything/Depth-Anything-V2/tree/a561b849ebae10a6f5ef49e26c83cbbcd36c71bf/depth_anything_v2) · a561b849 | [Apache-2.0](https://github.com/DepthAnything/Depth-Anything-V2/blob/a561b849ebae10a6f5ef49e26c83cbbcd36c71bf/LICENSE) | Depth preview, prefer Small, larger weights have different terms |
| [tencent-ailab/IP-Adapter](https://github.com/tencent-ailab/IP-Adapter) | [`ip_adapter`](https://github.com/tencent-ailab/IP-Adapter/tree/62e4af9d0c1ac7d5f8dd386a0ccf2211346af1a2/ip_adapter) · 62e4af9d | [Apache-2.0](https://github.com/tencent-ailab/IP-Adapter/blob/62e4af9d0c1ac7d5f8dd386a0ccf2211346af1a2/LICENSE) | Appearance conditioning, check encoders per variant |
| [lllyasviel/ControlNet](https://github.com/lllyasviel/ControlNet) | [`cldm`](https://github.com/lllyasviel/ControlNet/tree/ed85cd1e25a5ed592f7d8178495b4483de0331bf/cldm) · ed85cd1e | [Apache-2.0](https://github.com/lllyasviel/ControlNet/blob/ed85cd1e25a5ed592f7d8178495b4483de0331bf/LICENSE) | Structure guidance matched to the base model |
| [Lightricks/LTX-Video](https://github.com/Lightricks/LTX-Video) | [`ltx_video`](https://github.com/Lightricks/LTX-Video/tree/50f0aef1297574a4b29acbdb874e3a363a6d5f2e/ltx_video) · 50f0aef1 | [Apache-2.0](https://github.com/Lightricks/LTX-Video/blob/50f0aef1297574a4b29acbdb874e3a363a6d5f2e/LICENSE) | Alternative video inference path |
| [hzwer/ECCV2022-RIFE](https://github.com/hzwer/ECCV2022-RIFE) | [`model`](https://github.com/hzwer/ECCV2022-RIFE/tree/5d8adbdd40e12c2c8f91930eff838aebe561c086/model) · 5d8adbdd | [MIT](https://github.com/hzwer/ECCV2022-RIFE/blob/5d8adbdd40e12c2c8f91930eff838aebe561c086/LICENSE) | Frame interpolation |
| [ckkelvinchan/RealBasicVSR](https://github.com/ckkelvinchan/RealBasicVSR) | [`realbasicvsr`](https://github.com/ckkelvinchan/RealBasicVSR/tree/b908e08323c84e96b08f0d58621026ab27f56bcb/realbasicvsr) · b908e083 | [Apache-2.0](https://github.com/ckkelvinchan/RealBasicVSR/blob/b908e08323c84e96b08f0d58621026ab27f56bcb/LICENSE) | Temporal restoration for video |
| [VAST-AI-Research/TripoSR](https://github.com/VAST-AI-Research/TripoSR) | [`tsr`](https://github.com/VAST-AI-Research/TripoSR/tree/107cefdc244c39106fa830359024f6a2f1c78871/tsr) · 107cefdc | [MIT](https://github.com/VAST-AI-Research/TripoSR/blob/107cefdc244c39106fa830359024f6a2f1c78871/LICENSE) | Image to mesh baseline |
| [Tencent-Hunyuan/Hunyuan3D-2](https://github.com/Tencent-Hunyuan/Hunyuan3D-2) | [`hy3dgen`](https://github.com/Tencent-Hunyuan/Hunyuan3D-2/tree/f8db63096c8282cb27354314d896feba5ba6ff8a/hy3dgen) · f8db6309 | [Review terms](https://github.com/Tencent-Hunyuan/Hunyuan3D-2/blob/f8db63096c8282cb27354314d896feba5ba6ff8a/LICENSE) | Textured mesh alternative, review model agreement |
| [mrdoob/three.js](https://github.com/mrdoob/three.js) | [`examples`](https://github.com/mrdoob/three.js/tree/3d66caa5ff0c627d69ec4f98b8e5760491fb960b/examples) · 3d66caa5 | [MIT](https://github.com/mrdoob/three.js/blob/3d66caa5ff0c627d69ec4f98b8e5760491fb960b/LICENSE) | Browser viewport and mesh export |
| [huggingface/peft](https://github.com/huggingface/peft) | [`src`](https://github.com/huggingface/peft/tree/ffbece50fa9bb146853a28e92e5cc4cb9f4a31af/src) · ffbece50 | [Apache-2.0](https://github.com/huggingface/peft/blob/ffbece50fa9bb146853a28e92e5cc4cb9f4a31af/LICENSE) | Parameter-efficient adapter training |
| [kohya-ss/sd-scripts](https://github.com/kohya-ss/sd-scripts) | [`networks`](https://github.com/kohya-ss/sd-scripts/tree/88ff6b5391e89822d0463df8769591273d0d28b1/networks) · 88ff6b53 | [Apache-2.0](https://github.com/kohya-ss/sd-scripts/blob/88ff6b5391e89822d0463df8769591273d0d28b1/LICENSE.md) | Compare trainer and adapter formats |
| [SaladTechnologies/comfyui-api](https://github.com/SaladTechnologies/comfyui-api) | [`src`](https://github.com/SaladTechnologies/comfyui-api/tree/0727370b9202bcba7a790466d2d0fa51cc7156bd/src) · 0727370b | [MIT](https://github.com/SaladTechnologies/comfyui-api/blob/0727370b9202bcba7a790466d2d0fa51cc7156bd/LICENSE) | Optional HTTP wrapper for graph workers |

### Studio shell and playback

| Repository | Pinned entry | Code terms | What to check |
|---|---|---|---|
| [BeatAPI/BeatDesign](https://github.com/BeatAPI/BeatDesign) | [`src`](https://github.com/BeatAPI/BeatDesign/tree/174e652451a3533c20462acb7380008428670ff6/src) · 174e6524 | [Apache-2.0](https://github.com/BeatAPI/BeatDesign/blob/174e652451a3533c20462acb7380008428670ff6/LICENSE) | Linked canvas and timeline reference |
| [OpenCut-app/OpenCut](https://github.com/OpenCut-app/OpenCut) | [`apps`](https://github.com/OpenCut-app/OpenCut/tree/e668010778568641babef2cc40be4703ae6916d6/apps) · e6680107 | [MIT](https://github.com/OpenCut-app/OpenCut/blob/e668010778568641babef2cc40be4703ae6916d6/LICENSE) | Browser editing and export comparison |
| [Vanilagy/mediabunny](https://github.com/Vanilagy/mediabunny) | [`src`](https://github.com/Vanilagy/mediabunny/tree/b9841632e89f9258e7d54039c18d239767e627ea/src) · b9841632 | [MPL-2.0](https://github.com/Vanilagy/mediabunny/blob/b9841632e89f9258e7d54039c18d239767e627ea/LICENSE) | Browser demux and mux, review MPL-covered files |
| [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes) | [`packages`](https://github.com/heygen-com/hyperframes/tree/e3234d152f73953a1b285dc2ac931201b53ca0e0/packages) · e3234d15 | [Apache-2.0](https://github.com/heygen-com/hyperframes/blob/e3234d152f73953a1b285dc2ac931201b53ca0e0/LICENSE) | HTML motion composition and rendering |
| [yjs/yjs](https://github.com/yjs/yjs) | [`src`](https://github.com/yjs/yjs/tree/6f37fde1837f6c6957df155b640165abf00ea456/src) · 6f37fde1 | [MIT](https://github.com/yjs/yjs/blob/6f37fde1837f6c6957df155b640165abf00ea456/LICENSE) | Shared document state for collaborative editing |
| [yjs/y-websocket](https://github.com/yjs/y-websocket) | [`src`](https://github.com/yjs/y-websocket/tree/c20c7425ef24f25bd4e15490546a009912c83fb2/src) · c20c7425 | [MIT](https://github.com/yjs/y-websocket/blob/c20c7425ef24f25bd4e15490546a009912c83fb2/LICENSE) | WebSocket transport for shared edits |
| [TanStack/query](https://github.com/TanStack/query) | [`packages`](https://github.com/TanStack/query/tree/d0cf9899ee45d7f0850ef4b8cd65901e695196b6/packages) · d0cf9899 | [MIT](https://github.com/TanStack/query/blob/d0cf9899ee45d7f0850ef4b8cd65901e695196b6/LICENSE) | Async state and polling |
| [radix-ui/primitives](https://github.com/radix-ui/primitives) | [`packages`](https://github.com/radix-ui/primitives/tree/908134eaca6e6c7cf2376b20729ae8a218c72600/packages) · 908134ea | [MIT](https://github.com/radix-ui/primitives/blob/908134eaca6e6c7cf2376b20729ae8a218c72600/LICENSE) | Accessible dialogs, menus and controls |
| [i18next/i18next](https://github.com/i18next/i18next) | [`src`](https://github.com/i18next/i18next/tree/979d0bd334acaab6d355d2415ce5cb78e0444367/src) · 979d0bd3 | [MIT](https://github.com/i18next/i18next/blob/979d0bd334acaab6d355d2415ce5cb78e0444367/LICENSE) | Translated interface and locale switching |
| [huggingface/transformers.js](https://github.com/huggingface/transformers.js) | [`packages`](https://github.com/huggingface/transformers.js/tree/4b52543163876c0d3728e9655e1378f8cebbc230/packages) · 4b525431 | [Apache-2.0](https://github.com/huggingface/transformers.js/blob/4b52543163876c0d3728e9655e1378f8cebbc230/LICENSE) | Browser transformer inference |
| [microsoft/onnxruntime](https://github.com/microsoft/onnxruntime) | [`js`](https://github.com/microsoft/onnxruntime/tree/ab4fade32988b80f1dd5ad20244dd31106227566/js) · ab4fade3 | [MIT](https://github.com/microsoft/onnxruntime/blob/ab4fade32988b80f1dd5ad20244dd31106227566/LICENSE) | ONNX browser and local inference |

### Studio integrations

| Repository | Pinned entry | Code terms | What to check |
|---|---|---|---|
| [raph651/open-source-canvas](https://github.com/raph651/open-source-canvas) | [`workflows`](https://github.com/raph651/open-source-canvas/tree/b05811817c850da62f5494d4ee682c3c759990ea/workflows) · b0581181 | [MIT](https://github.com/raph651/open-source-canvas/blob/b05811817c850da62f5494d4ee682c3c759990ea/LICENSE) | Canvas to ComfyUI handoff |
| [clawnify/OpenStudio](https://github.com/clawnify/OpenStudio) | [`src`](https://github.com/clawnify/OpenStudio/tree/d871405c5827c37986274830566d584c9a3f0607/src) · d871405c | [MIT](https://github.com/clawnify/OpenStudio/blob/d871405c5827c37986274830566d584c9a3f0607/LICENSE) | Node studio and provider interaction |
| [reflow-automations/reflow-studio-oss](https://github.com/reflow-automations/reflow-studio-oss) | [`packages`](https://github.com/reflow-automations/reflow-studio-oss/tree/40a7182e75850174850536777c1ff7e834e50a4a/packages) · 40a7182e | [MIT](https://github.com/reflow-automations/reflow-studio-oss/blob/40a7182e75850174850536777c1ff7e834e50a4a/LICENSE) | Model descriptors and studio integration |
| [neuregex/freefield](https://github.com/neuregex/freefield) | [`packs`](https://github.com/neuregex/freefield/tree/5d5545fa9cf3d77eaf7403250b759245873f2b04/packs) · 5d5545fa | [MIT](https://github.com/neuregex/freefield/blob/5d5545fa9cf3d77eaf7403250b759245873f2b04/LICENSE) | ComfyUI model packs |
| [dougliell/Cheapsfield](https://github.com/dougliell/Cheapsfield) | [`engine`](https://github.com/dougliell/Cheapsfield/tree/1da9cddb947653684bdd366afe2bb10c9d48077e/engine) · 1da9cddb | [Apache-2.0](https://github.com/dougliell/Cheapsfield/blob/1da9cddb947653684bdd366afe2bb10c9d48077e/LICENSE) | Local generation and workflow handling |
| [sczhou/ProPainter](https://github.com/sczhou/ProPainter) | [`README.md`](https://github.com/sczhou/ProPainter/blob/326782529a63d997cab80ab21439b92ed422b3d3/README.md) · 32678252 | [Noncommercial](https://github.com/sczhou/ProPainter/blob/326782529a63d997cab80ab21439b92ed422b3d3/LICENSE) | Video inpainting comparison, noncommercial only |

### Cinema, direction and effects

| Repository | Pinned entry | Code terms | What to check |
|---|---|---|---|
| [ChuckGPTX/massless](https://github.com/ChuckGPTX/massless) | [`src`](https://github.com/ChuckGPTX/massless/tree/b9c8958e79f09fcc2d6598e1a9034a8d26cd7566/src) · b9c8958e | [MIT](https://github.com/ChuckGPTX/massless/blob/b9c8958e79f09fcc2d6598e1a9034a8d26cd7566/LICENSE) | Depth-assisted camera preview |
| [anthonyfuar/freefield](https://github.com/anthonyfuar/freefield) | [`Sources`](https://github.com/anthonyfuar/freefield/tree/533355bf224ad3dd440b6983fb14e851724183ef/Sources) · 533355bf | [MIT](https://github.com/anthonyfuar/freefield/blob/533355bf224ad3dd440b6983fb14e851724183ef/LICENSE) | Preset catalogs and effect grouping |
| [VedSoni-dev/openfield](https://github.com/VedSoni-dev/openfield) | [`src`](https://github.com/VedSoni-dev/openfield/tree/cfef6a374d9da49cd821289a2ea818afd7cf53c4/src) · cfef6a37 | [MIT](https://github.com/VedSoni-dev/openfield/blob/cfef6a374d9da49cd821289a2ea818afd7cf53c4/LICENSE) | Camera setup and lighting controls |
| [Arfolomew/backlot](https://github.com/Arfolomew/backlot) | [`app`](https://github.com/Arfolomew/backlot/tree/c28a493417aa884da1e1380fbae53883be041b6c/app) · c28a4934 | [MIT](https://github.com/Arfolomew/backlot/blob/c28a493417aa884da1e1380fbae53883be041b6c/LICENSE) | Local cinema recipes and job handling |
| [TechBeme](https://github.com/TechBeme) · studio comparison | `src` · 4444c7fc | MIT | Studio shell and generation UX comparison |
| [synvia-corp](https://github.com/synvia-corp) · studio comparison | `studios` · 6f5c753d | MIT | Studio workflows and alternate providers |
| [l-portet/higgsfree](https://github.com/l-portet/higgsfree) | [`src`](https://github.com/l-portet/higgsfree/tree/ce063843c816e8f23d9a4cc388052cc8e749d996/src) · ce063843 | [Review terms](https://github.com/l-portet/higgsfree/blob/ce063843c816e8f23d9a4cc388052cc8e749d996/LICENSE) | Provider selector comparison, review license manually |
| [thekhoma/pickups](https://github.com/thekhoma/pickups) | [`web`](https://github.com/thekhoma/pickups/tree/912b8f2dac79b1844676d11cb186df8682b5bfba/web) · 912b8f2d | [MIT](https://github.com/thekhoma/pickups/blob/912b8f2dac79b1844676d11cb186df8682b5bfba/LICENSE) | Shot blocking and spatial preview |
| [TencentARC/MotionCtrl](https://github.com/TencentARC/MotionCtrl) | [`motionctrl`](https://github.com/TencentARC/MotionCtrl/tree/6242d55414d3f4ad690bf0934889660f78e81b6e/motionctrl) · 6242d554 | [Apache-2.0](https://github.com/TencentARC/MotionCtrl/blob/6242d55414d3f4ad690bf0934889660f78e81b6e/LICENSE) | Camera and object motion conditioning |
| [ZGCTroy/CamI2V](https://github.com/ZGCTroy/CamI2V) | [`CameraControl`](https://github.com/ZGCTroy/CamI2V/tree/c5d7b2fcdeb89a1ce9a0ef376909d9539b95639f/CameraControl) · c5d7b2fc | [MIT](https://github.com/ZGCTroy/CamI2V/blob/c5d7b2fcdeb89a1ce9a0ef376909d9539b95639f/LICENSE) | Image-to-video trajectory experiments |
| [kijai/ComfyUI-WanVideoWrapper](https://github.com/kijai/ComfyUI-WanVideoWrapper) | [`example_workflows`](https://github.com/kijai/ComfyUI-WanVideoWrapper/tree/a7439db30bed0c5b5fa437d77ae8a7bb220dfd00/example_workflows) · a7439db3 | [Apache-2.0](https://github.com/kijai/ComfyUI-WanVideoWrapper/blob/a7439db30bed0c5b5fa437d77ae8a7bb220dfd00/LICENSE) | Optional custom-node graphs, audit dependencies |
| [ArcReel/ArcReel](https://github.com/ArcReel/ArcReel) | [`frontend`](https://github.com/ArcReel/ArcReel/tree/862d2a3a94301868d94b828b10459e4cf424ef5e/frontend) · 862d2a3a | [AGPL-3.0](https://github.com/ArcReel/ArcReel/blob/862d2a3a94301868d94b828b10459e4cf424ef5e/LICENSE) | Storyboard and continuity reference, AGPL |

### Voice, localization and presenters

| Repository | Pinned entry | Code terms | What to check |
|---|---|---|---|
| [bytedance/LatentSync](https://github.com/bytedance/LatentSync) | [`latentsync`](https://github.com/bytedance/LatentSync/tree/a229c3948406bc2cf6eaf4873e662e70c6a04746/latentsync) · a229c394 | [Apache-2.0](https://github.com/bytedance/LatentSync/blob/a229c3948406bc2cf6eaf4873e662e70c6a04746/LICENSE) | Audio and lip alignment candidate |
| [TMElyralab/MuseTalk](https://github.com/TMElyralab/MuseTalk) | [`musetalk`](https://github.com/TMElyralab/MuseTalk/tree/69963839c0cdb66f63a6530c98a329dc3015138b/musetalk) · 69963839 | [MIT](https://github.com/TMElyralab/MuseTalk/blob/69963839c0cdb66f63a6530c98a329dc3015138b/LICENSE) | Lip renderer, check FAQ and auxiliary checkpoints |
| [QwenLM/Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS) | [`qwen_tts`](https://github.com/QwenLM/Qwen3-TTS/tree/022e286b98fbec7e1e916cb940cdf532cd9f488e/qwen_tts) · 022e286b | [Apache-2.0](https://github.com/QwenLM/Qwen3-TTS/blob/022e286b98fbec7e1e916cb940cdf532cd9f488e/LICENSE) | Multilingual speech and voice design |
| [resemble-ai/chatterbox](https://github.com/resemble-ai/chatterbox) | [`src`](https://github.com/resemble-ai/chatterbox/tree/cc812d31d4a9b05452a1b906b086f5417a4cbd4a/src) · cc812d31 | [MIT](https://github.com/resemble-ai/chatterbox/blob/cc812d31d4a9b05452a1b906b086f5417a4cbd4a/LICENSE) | Alternate voice engine |
| [QwenAudio/CosyVoice](https://github.com/QwenAudio/CosyVoice) | [`cosyvoice`](https://github.com/QwenAudio/CosyVoice/tree/06becc8476ae40d1cb9afe8143e7311e650a301c/cosyvoice) · 06becc84 | [Apache-2.0](https://github.com/QwenAudio/CosyVoice/blob/06becc8476ae40d1cb9afe8143e7311e650a301c/LICENSE) | Speech synthesis comparison |
| [OpenTalker/SadTalker](https://github.com/OpenTalker/SadTalker) | [`src`](https://github.com/OpenTalker/SadTalker/tree/ede53c597821f74383b1e5d4d217b1a18d36197d/src) · ede53c59 | [Review terms](https://github.com/OpenTalker/SadTalker/blob/ede53c597821f74383b1e5d4d217b1a18d36197d/LICENSE) | Portrait animation baseline |
| [KlingAIResearch/LivePortrait](https://github.com/KlingAIResearch/LivePortrait) | [`src`](https://github.com/KlingAIResearch/LivePortrait/tree/9b294b3d0536135442ea73cb01e6cb3ca7029dd3/src) · 9b294b3d | [Review terms](https://github.com/KlingAIResearch/LivePortrait/blob/9b294b3d0536135442ea73cb01e6cb3ca7029dd3/LICENSE) | Driving video and portrait retargeting, audit face dependencies |
| [Rudrabha/Wav2Lip](https://github.com/Rudrabha/Wav2Lip) | [`README.md`](https://github.com/Rudrabha/Wav2Lip/blob/bac9a81e63ecc153202353372e5724b83d9e6322/README.md) · bac9a81e | [Noncommercial](https://github.com/Rudrabha/Wav2Lip/blob/bac9a81e63ecc153202353372e5724b83d9e6322/README.md) | Research comparison only, noncommercial restrictions |
| [kandinskylab/kandinsky-s2v](https://github.com/kandinskylab/kandinsky-s2v) | [`src`](https://github.com/kandinskylab/kandinsky-s2v/tree/98ce73d4cb7efdff99b1564d60ef34c9b1ad0a58/src) · 98ce73d4 | [MIT](https://github.com/kandinskylab/kandinsky-s2v/blob/98ce73d4cb7efdff99b1564d60ef34c9b1ad0a58/LICENSE) | Speech-driven video, separate weight agreement |
| [m-bain/whisperX](https://github.com/m-bain/whisperX) | [`whisperx`](https://github.com/m-bain/whisperX/tree/46a4714dd56f39ff83c037dd63680abfcd287178/whisperx) · 46a4714d | [BSD-2-Clause](https://github.com/m-bain/whisperX/blob/46a4714dd56f39ff83c037dd63680abfcd287178/LICENSE) | Word alignment and speaker timing |
| [pyannote/pyannote-audio](https://github.com/pyannote/pyannote-audio) | [`src`](https://github.com/pyannote/pyannote-audio/tree/8edacbbfe59c081a444ea86af2c3bf70ba4a8e1d/src) · 8edacbbf | [MIT](https://github.com/pyannote/pyannote-audio/blob/8edacbbfe59c081a444ea86af2c3bf70ba4a8e1d/LICENSE) | Speaker diarization, check gated checkpoints |
| [Helsinki-NLP/Opus-MT](https://github.com/Helsinki-NLP/Opus-MT) | [`doc`](https://github.com/Helsinki-NLP/Opus-MT/tree/e3c69562854ec0429bf33b2ca57805e9725a70db/doc) · e3c69562 | [MIT](https://github.com/Helsinki-NLP/Opus-MT/blob/e3c69562854ec0429bf33b2ca57805e9725a70db/LICENSE) | Translation model selection by language pair |
| [Huanshere/VideoLingo](https://github.com/Huanshere/VideoLingo) | [`core`](https://github.com/Huanshere/VideoLingo/tree/bc692fde4cdb56143e3066048dd11c84492939c9/core) · bc692fde | [Apache-2.0](https://github.com/Huanshere/VideoLingo/blob/bc692fde4cdb56143e3066048dd11c84492939c9/LICENSE) | Subtitle segmentation and dubbing stages |
| [krillinai/OpenCreator](https://github.com/krillinai/OpenCreator) | [`packages`](https://github.com/krillinai/OpenCreator/tree/bd493a81459e29371c892b728a8f077a7d658fd8/packages) · bd493a81 | [Apache-2.0](https://github.com/krillinai/OpenCreator/blob/bd493a81459e29371c892b728a8f077a7d658fd8/LICENSE) | Localization and editing pipeline comparison |
| [katspaugh/wavesurfer.js](https://github.com/katspaugh/wavesurfer.js) | [`src`](https://github.com/katspaugh/wavesurfer.js/tree/9dc34e730886db10b001804b51c8beaf7a340b6b/src) · 9dc34e73 | [BSD-3-Clause](https://github.com/katspaugh/wavesurfer.js/blob/9dc34e730886db10b001804b51c8beaf7a340b6b/LICENSE) | Waveform and range selection |
| [airbnb/lottie-web](https://github.com/airbnb/lottie-web) | [`player`](https://github.com/airbnb/lottie-web/tree/bede03d25d232826e0c9dca1733d542d8a7754fb/player) · bede03d2 | [MIT](https://github.com/airbnb/lottie-web/blob/bede03d25d232826e0c9dca1733d542d8a7754fb/LICENSE.md) | Motion graphics playback |
| [docling-project/docling](https://github.com/docling-project/docling) | [`docling`](https://github.com/docling-project/docling/tree/1576517131461757620d1acec062f25e3cf16d82/docling) · 15765171 | [MIT](https://github.com/docling-project/docling/blob/1576517131461757620d1acec062f25e3cf16d82/LICENSE) | Source documents to structured text |

### Connection and file handling

| Repository | Pinned entry | Code terms | What to check |
|---|---|---|---|
| [googlecolab/google-colab-cli](https://github.com/googlecolab/google-colab-cli) | [`docs`](https://github.com/googlecolab/google-colab-cli/tree/8ba63ff1702dc15a7ac47bf68d187ca826f1d9b7/docs) · 8ba63ff1 | [Apache-2.0](https://github.com/googlecolab/google-colab-cli/blob/8ba63ff1702dc15a7ac47bf68d187ca826f1d9b7/LICENSE) | Google CLI for bounded remote jobs and file exchange, subject to plan restrictions |
| [replicate/replicate-javascript](https://github.com/replicate/replicate-javascript) | [`index.d.ts`](https://github.com/replicate/replicate-javascript/blob/2fd6f3944f5e252f2eb7cd4e9e5416786b9c4861/index.d.ts) · 2fd6f394 | [Apache-2.0](https://github.com/replicate/replicate-javascript/blob/2fd6f3944f5e252f2eb7cd4e9e5416786b9c4861/LICENSE) | Replicate prediction types and status handling |
| [101arrowz/fflate](https://github.com/101arrowz/fflate) | [`src`](https://github.com/101arrowz/fflate/tree/cdd3dcc97a2441145b8195fdf11119e9275e95c4/src) · cdd3dcc9 | [MIT](https://github.com/101arrowz/fflate/blob/cdd3dcc97a2441145b8195fdf11119e9275e95c4/LICENSE) | Project archive import and export |
| [rjsf-team/react-jsonschema-form](https://github.com/rjsf-team/react-jsonschema-form) | [`packages`](https://github.com/rjsf-team/react-jsonschema-form/tree/4f0e9df16e51e211bd14eadb97dd57d85211b4f4/packages) · 4f0e9df1 | [Apache-2.0](https://github.com/rjsf-team/react-jsonschema-form/blob/4f0e9df16e51e211bd14eadb97dd57d85211b4f4/LICENSE.md) | Model-specific forms from schema |

### Filmmaking and publishing

| Repository | Pinned entry | Code terms | What to check |
|---|---|---|---|
| [Breakthrough/PySceneDetect](https://github.com/Breakthrough/PySceneDetect) | [`docs`](https://github.com/Breakthrough/PySceneDetect/tree/50123cbf5b66b018e8f61220197b5d26dda68aba/docs) · 50123cbf | [BSD-3-Clause](https://github.com/Breakthrough/PySceneDetect/blob/50123cbf5b66b018e8f61220197b5d26dda68aba/LICENSE) | Shot boundary detection |
| [meta/facebook-nodejs-business-sdk](https://github.com/meta/facebook-nodejs-business-sdk) | [`examples`](https://github.com/meta/facebook-nodejs-business-sdk/tree/83321d06ba8c38f7f2a16df5dbaa38cca846c551/examples) · 83321d06 | [Review terms](https://github.com/meta/facebook-nodejs-business-sdk/blob/83321d06ba8c38f7f2a16df5dbaa38cca846c551/LICENSE) | Optional publishing integration, check platform and SDK conditions |
| [giscus/giscus](https://github.com/giscus/giscus) | [`components`](https://github.com/giscus/giscus/tree/3d6430237108ca4ee3eb6a1a20595201c09c72d5/components) · 3d643023 | [MIT](https://github.com/giscus/giscus/blob/3d6430237108ca4ee3eb6a1a20595201c09c72d5/LICENSE) | Community discussion via GitHub |
| [phaserjs/phaser](https://github.com/phaserjs/phaser) | [`src`](https://github.com/phaserjs/phaser/tree/f23171b8caf432b53c2600fe4bfdb40a608ea08e/src) · f23171b8 | [MIT](https://github.com/phaserjs/phaser/blob/f23171b8caf432b53c2600fe4bfdb40a608ea08e/LICENSE.md) | Playable campaign prototypes |
| [rk0neki/OpenKatana](https://github.com/rk0neki/OpenKatana) | [`comfy_nodes`](https://github.com/rk0neki/OpenKatana/tree/3f8237979c52585725fe597894426c18ed1c7347/comfy_nodes) · 3f823797 | [Apache-2.0](https://github.com/rk0neki/OpenKatana/blob/3f8237979c52585725fe597894426c18ed1c7347/LICENSE) | Editing workflow comparison |
| [soft-jelly/shotcheck](https://github.com/soft-jelly/shotcheck) | [`shotcheck`](https://github.com/soft-jelly/shotcheck/tree/4a4f0dae57e8fbd5c97098d972e3ed84a099bc96/shotcheck) · 4a4f0dae | [MIT](https://github.com/soft-jelly/shotcheck/blob/4a4f0dae57e8fbd5c97098d972e3ed84a099bc96/LICENSE) | Shot review and reconciliation |
| [Tekholms-LW/ReAngle](https://github.com/Tekholms-LW/ReAngle) | [`frontend`](https://github.com/Tekholms-LW/ReAngle/tree/d13a284274d13f8d915b147c41e9c07196da2bb5/frontend) · d13a2842 | [Apache-2.0](https://github.com/Tekholms-LW/ReAngle/blob/d13a284274d13f8d915b147c41e9c07196da2bb5/LICENSE) | Camera reorientation UI |
| [fal-ai-community/genmedia-cli](https://github.com/fal-ai-community/genmedia-cli) | [`README.md`](https://github.com/fal-ai-community/genmedia-cli/blob/66f7bf73b973038ecd2975a9fbefa1a3b1752dde/README.md) · 66f7bf73 | [MIT](https://github.com/fal-ai-community/genmedia-cli/blob/66f7bf73b973038ecd2975a9fbefa1a3b1752dde/LICENSE) | Hosted media CLI reference |

### Creative add-ons

| Repository | Pinned entry | Code terms | What to check |
|---|---|---|---|
| [hkchengrex/MMAudio](https://github.com/hkchengrex/MMAudio) | [`mmaudio`](https://github.com/hkchengrex/MMAudio/tree/974010a026c731054592d8f777218bd9d85a6c24/mmaudio) · 974010a0 | [MIT](https://github.com/hkchengrex/MMAudio/blob/974010a026c731054592d8f777218bd9d85a6c24/LICENSE) | Synchronize effects to action, check the model license |
| [lllyasviel/IC-Light](https://github.com/lllyasviel/IC-Light) | [`gradio_demo.py`](https://github.com/lllyasviel/IC-Light/blob/bcf3f29ca85be8a4686215f477b546f5030be8b7/gradio_demo.py) · bcf3f29c | [Apache-2.0](https://github.com/lllyasviel/IC-Light/blob/bcf3f29ca85be8a4686215f477b546f5030be8b7/LICENSE) | Relighting demo and input controls |
| [microsoft/TRELLIS.2](https://github.com/microsoft/TRELLIS.2) | [`app.py`](https://github.com/microsoft/TRELLIS.2/blob/75fbf0183001ed9876c8dbb35de6b68552ee08bd/app.py) · 75fbf018 | [MIT](https://github.com/microsoft/TRELLIS.2/blob/75fbf0183001ed9876c8dbb35de6b68552ee08bd/LICENSE) | Image-to-3D app, check auxiliary weights |
| [ahujasid/mcp-for-blender](https://github.com/ahujasid/mcp-for-blender) | [`addon.py`](https://github.com/ahujasid/mcp-for-blender/blob/ed60f22a78d1a30e57178622092dcb6bda0fa9e6/addon.py) · ed60f22a | [GPL-3.0](https://github.com/ahujasid/mcp-for-blender/blob/ed60f22a78d1a30e57178622092dcb6bda0fa9e6/LICENSE) | Blender integration, separate GPL review |
| [colyseus/colyseus](https://github.com/colyseus/colyseus) | [`packages`](https://github.com/colyseus/colyseus/tree/60def283c67fdb77303df287b91acc2253a5505c/packages) · 60def283 | [MIT](https://github.com/colyseus/colyseus/blob/60def283c67fdb77303df287b91acc2253a5505c/LICENSE) | Realtime room state and presence |

## Search coverage

These 17 queries returned 542 distinct names combined. The search sampled up to 50 repositories per query, ordered by stars. The four studies together used 48 queries. Counts overlap across products. Search results include irrelevant matches, forks and the launch repos themselves. Direct checks of upstream projects, product documentation and references from this workspace supplemented the search. Only selected candidates appear above. No third-party project was installed or benchmarked for this inventory.

| GitHub repository search | Results sampled |
|---|---:|
| [AI canvas workflow editor](https://github.com/search?type=repositories&q=AI%20canvas%20workflow%20editor&s=stars&o=desc) | 25 |
| [comfyui api server](https://github.com/search?type=repositories&q=comfyui%20api%20server&s=stars&o=desc) | 50 |
| [AI video editor react](https://github.com/search?type=repositories&q=AI%20video%20editor%20react&s=stars&o=desc) | 50 |
| "the parity studio alternative" | 15 |
| "the parity studio clone" | 39 |
| [AI video storyboard](https://github.com/search?type=repositories&q=AI%20video%20storyboard&s=stars&o=desc) | 50 |
| [camera control video diffusion](https://github.com/search?type=repositories&q=camera%20control%20video%20diffusion&s=stars&o=desc) | 9 |
| [AI video studio self hosted](https://github.com/search?type=repositories&q=AI%20video%20studio%20self%20hosted&s=stars&o=desc) | 50 |
| [lora training UI](https://github.com/search?type=repositories&q=lora%20training%20UI&s=stars&o=desc) | 50 |
| [video upscaling AI](https://github.com/search?type=repositories&q=video%20upscaling%20AI&s=stars&o=desc) | 50 |
| [AI video agent](https://github.com/search?type=repositories&q=AI%20video%20agent&s=stars&o=desc) | 50 |
| [React timeline video editor](https://github.com/search?type=repositories&q=React%20timeline%20video%20editor&s=stars&o=desc) | 50 |
| the parity studio in:readme ComfyUI camera | 50 |
| [video generation camera trajectory](https://github.com/search?type=repositories&q=video%20generation%20camera%20trajectory&s=stars&o=desc) | 5 |
| [cinematic storyboard AI editor](https://github.com/search?type=repositories&q=cinematic%20storyboard%20AI%20editor&s=stars&o=desc) | 3 |
| [video generation studio multi provider](https://github.com/search?type=repositories&q=video%20generation%20studio%20multi%20provider&s=stars&o=desc) | 17 |
| [open source AI ads generator](https://github.com/search?type=repositories&q=open%20source%20AI%20ads%20generator&s=stars&o=desc) | 7 |

## Public surface index

Grouped links come from the vendor’s public documentation or sitemap. Labels use the URL paths, so similarly named models and operations can be distinguished by destination. Each section links back to its discovery index. These are inspection targets, including operations, variants and support pages. A link alone does not establish a separate screen, available model weights, or successful execution.

### apps

Source index `/apps/sitemap.xml` · 98 links

- angles `/apps/angles` · whats next `/apps/whats-next` · ai stylist `/apps/ai-stylist` · relight `/apps/relight` · shots `/apps/shots` · zooms `/apps/zooms`
- skin enhancer `/apps/skin-enhancer` · clipcut `/apps/clipcut` · behind the scenes `/apps/behind-the-scenes` · urban cuts `/apps/urban-cuts` · sticker matchcut `/apps/sticker-matchcut` · outfit swap `/apps/outfit-swap`
- game dump `/apps/game-dump` · style snap `/apps/style-snap` · paint app `/apps/paint-app` · nano strike `/apps/nano-strike` · nano theft `/apps/nano-theft` · breakdown `/apps/breakdown`
- simlife `/apps/simlife` · japanese show `/apps/japanese-show` · vending machine `/apps/vending-machine` · signboard `/apps/signboard` · glitter sticker `/apps/glitter-sticker` · plushies `/apps/plushies`
- surrounded by animals `/apps/surrounded-by-animals` · transitions `/apps/transitions` · recast `/apps/recast` · character swap `/apps/character-swap` · face swap `/apps/face-swap` · commercial faces `/apps/commercial-faces`
- asmr add on `/apps/asmr-add-on` · asmr classic `/apps/asmr-classic` · poster `/apps/poster` · 3d render `/apps/3d-render` · bullet time scene `/apps/bullet-time-scene` · chameleon `/apps/chameleon`
- asmr host `/apps/asmr-host` · 3d figure `/apps/3d-figure` · asmr promo `/apps/asmr-promo` · packshot `/apps/packshot` · macroshot scene `/apps/macroshot-scene` · magic button `/apps/magic-button`
- truck ad `/apps/truck-ad` · giant product `/apps/giant-product` · outfit shot `/apps/outfit-shot` · yes kiss `/apps/yes-kiss` · bullet time white `/apps/bullet-time-white` · kick ad `/apps/kick-ad`
- billboard `/apps/billboard` · graffiti ad `/apps/graffiti-ad` · bullet time splash `/apps/bullet-time-splash` · fridge ad `/apps/fridge-ad` · volcano ad `/apps/volcano-ad` · macroshot product `/apps/macroshot-product`
- latex `/apps/latex` · pixel game `/apps/pixel-game` · gtai `/apps/gtai` · j magazine `/apps/j-magazine` · roller coaster `/apps/roller-coaster` · brick cube `/apps/brick-cube`
- 60s cafe `/apps/60s-cafe` · victory card `/apps/victory-card` · sand worm `/apps/sand-worm` · skibidi `/apps/skibidi` · j poster `/apps/j-poster` · mascot `/apps/mascot`
- storm creature `/apps/storm-creature` · 3d rotation `/apps/3d-rotation` · burning sunset `/apps/burning-sunset` · sketch to real `/apps/sketch-to-real` · this is fine `/apps/this-is-fine` · comic book `/apps/comic-book`
- cloud surf `/apps/cloud-surf` · mukbang `/apps/mukbang` · melting doodle `/apps/melting-doodle` · giallo horror `/apps/giallo-horror` · renaissance `/apps/renaissance` · rapgod `/apps/rapgod`
- mugshot `/apps/mugshot` · ghoulgao `/apps/ghoulgao` · social media icon `/apps/social-media-icon` · idol `/apps/idol` · banana eating `/apps/banana-eating` · meme generator `/apps/meme-generator`
- ai headshot generator `/apps/ai-headshot-generator` · expand image `/apps/expand-image` · video background remover `/apps/video-background-remover` · image background remover `/apps/image-background-remover` · color grading `/apps/color-grading` · virality predictor `/apps/virality-predictor`
- camera motion `/apps/camera-motion` · enhance style `/apps/enhance-style` · face identity `/apps/face-identity` · video editing `/apps/video-editing` · ads products `/apps/ads-products` · games characters `/apps/games-characters`
- extras `/apps/extras` · trending templates `/apps/trending-templates`

### effects

Source index `/effects/sitemap.xml` · 87 links

- floating fall `/effects/examples/floating-fall` · vanish `/effects/examples/vanish` · eyes in `/effects/examples/eyes-in` · cutout `/effects/examples/cutout` · wild ride `/effects/examples/wild-ride` · lidar `/effects/examples/lidar`
- smash and grab `/effects/examples/smash-and-grab` · incline `/effects/examples/incline` · clones `/effects/examples/clones` · infinite clones `/effects/examples/infinite-clones` · selfception `/effects/examples/selfception` · act natural `/effects/examples/act-natural`
- monster dab `/effects/examples/monster-dab` · street colossus `/effects/examples/street-colossus` · world morphing `/effects/examples/world-morphing` · studio slide `/effects/examples/studio-slide` · high flip `/effects/examples/high-flip` · lacewalker `/effects/examples/lacewalker`
- burning man `/effects/examples/burning-man` · melting `/effects/examples/melting` · boarding pass `/effects/examples/boarding-pass` · frozen in motion `/effects/examples/frozen-in-motion` · architecture wave `/effects/examples/architecture-wave` · scrapbook collage `/effects/examples/scrapbook-collage`
- stop world `/effects/examples/stop-world` · agamemnon `/effects/examples/agamemnon` · earth zoom exported `/effects/examples/earth-zoom-exported` · ink riot `/effects/examples/ink-riot` · fallen angel `/effects/examples/fallen-angel` · bullet time `/effects/examples/bullet-time`
- fairytale castle exported `/effects/examples/fairytale-castle-exported` · comic `/effects/examples/comic` · cold vision `/effects/examples/cold-vision` · cyclope `/effects/examples/cyclope` · particles `/effects/examples/particles` · mighty fighter exported `/effects/examples/mighty-fighter-exported`
- windows `/effects/examples/windows` · canvas `/effects/examples/canvas` · pigeons `/effects/examples/pigeons` · tracking `/effects/examples/tracking` · superstar `/effects/examples/superstar` · pearl earring `/effects/examples/pearl-earring`
- lsd `/effects/examples/lsd` · blue depth exported `/effects/examples/blue-depth-exported` · palette `/effects/examples/palette` · moonwalk exported `/effects/examples/moonwalk-exported` · knight s diary `/effects/examples/knight-s-diary` · argus `/effects/examples/argus`
- fragments `/effects/examples/fragments` · 2000 s paparazzi exported `/effects/examples/2000-s-paparazzi-exported` · overexposed `/effects/examples/overexposed` · dolphin ride `/effects/examples/dolphin-ride` · sticker peel exported `/effects/examples/sticker-peel-exported` · multiverse `/effects/examples/multiverse`
- skatedog `/effects/examples/skatedog` · noir `/effects/examples/noir` · casual monster slayer seedance 2 `/effects/examples/casual-monster-slayer-seedance-2` · ocean `/effects/examples/ocean` · selfie twin exported `/effects/examples/selfie-twin-exported` · sketch `/effects/examples/sketch`
- monet muse `/effects/examples/monet-muse` · akrill `/effects/examples/akrill` · magazine `/effects/examples/magazine` · lost in a book `/effects/examples/lost-in-a-book` · penguin ride `/effects/examples/penguin-ride` · cannabis `/effects/examples/cannabis`
- 3d render exported `/effects/examples/3d-render-exported` · action figure exported `/effects/examples/action-figure-exported` · bubbles `/effects/examples/bubbles` · orbit 360 exported `/effects/examples/orbit-360-exported` · orbital presence exported `/effects/examples/orbital-presence-exported` · acid `/effects/examples/acid`
- race track exported `/effects/examples/race-track-exported` · flash comic `/effects/examples/flash-comic` · paper `/effects/examples/paper` · random glow `/effects/examples/random-glow` · toxic `/effects/examples/toxic` · broken mirror `/effects/examples/broken-mirror`
- hand paint `/effects/examples/hand-paint` · lava `/effects/examples/lava` · marble `/effects/examples/marble` · modern `/effects/examples/modern` · puffin ride `/effects/examples/puffin-ride` · origami `/effects/examples/origami`
- two color `/effects/examples/two-color` · ultraviolet `/effects/examples/ultraviolet` · vintage `/effects/examples/vintage`

### mixed-media-presets

Source index `/mixed-media-presets/sitemap.xml` · 33 links

- 6ff15c8c de78 459e af32 e7a1266dc075 `/mixed-media-presets/preset/6ff15c8c-de78-459e-af32-e7a1266dc075` · 6377b231 5cea 4259 8a6b 0314728c1982 `/mixed-media-presets/preset/6377b231-5cea-4259-8a6b-0314728c1982` · 1a722581 6ba0 48b2 b990 a177a3f26cc8 `/mixed-media-presets/preset/1a722581-6ba0-48b2-b990-a177a3f26cc8` · 3fbd5057 50e1 4d1d 9a6f 8655836711b8 `/mixed-media-presets/preset/3fbd5057-50e1-4d1d-9a6f-8655836711b8` · 1c79bffd 0839 42c3 90ab 2cd7e6ff4619 `/mixed-media-presets/preset/1c79bffd-0839-42c3-90ab-2cd7e6ff4619` · f63bf420 f98a 44e6 ba54 3f7eaa599d40 `/mixed-media-presets/preset/f63bf420-f98a-44e6-ba54-3f7eaa599d40`
- c92d1f34 8bc3 410a 99c4 4b8f387140ec `/mixed-media-presets/preset/c92d1f34-8bc3-410a-99c4-4b8f387140ec` · 386ebb9d 643f 4108 a12f 3f867f18fb36 `/mixed-media-presets/preset/386ebb9d-643f-4108-a12f-3f867f18fb36` · ad8401a0 39a2 4c95 b65e 1634d41378ab `/mixed-media-presets/preset/ad8401a0-39a2-4c95-b65e-1634d41378ab` · fd3ca94d 6c3d 443f 970b a4e8dd7338da `/mixed-media-presets/preset/fd3ca94d-6c3d-443f-970b-a4e8dd7338da` · 9fa35d36 e5f4 4488 9068 8813bd232a22 `/mixed-media-presets/preset/9fa35d36-e5f4-4488-9068-8813bd232a22` · c9682e42 9891 4118 86bb f8cf79c84055 `/mixed-media-presets/preset/c9682e42-9891-4118-86bb-f8cf79c84055`
- 4f7a1589 c604 44e5 b0ec bc87d3929906 `/mixed-media-presets/preset/4f7a1589-c604-44e5-b0ec-bc87d3929906` · b501a54d 7c2a 42f8 a47d 484cbdace0a6 `/mixed-media-presets/preset/b501a54d-7c2a-42f8-a47d-484cbdace0a6` · 15b97a49 9912 4a58 8424 b4ef1c302a05 `/mixed-media-presets/preset/15b97a49-9912-4a58-8424-b4ef1c302a05` · 94cd1315 c820 4314 806d f1b0936e8a46 `/mixed-media-presets/preset/94cd1315-c820-4314-806d-f1b0936e8a46` · 73f9e01d eb92 41d6 9119 53cc2686ecfa `/mixed-media-presets/preset/73f9e01d-eb92-41d6-9119-53cc2686ecfa` · ac3612ce b1c9 4034 a04b b46732c2d7a3 `/mixed-media-presets/preset/ac3612ce-b1c9-4034-a04b-b46732c2d7a3`
- c38c2630 3986 4e28 858f 596fd254e5e9 `/mixed-media-presets/preset/c38c2630-3986-4e28-858f-596fd254e5e9` · 525fc0d7 abf1 49e5 a3e6 2f97eb50973c `/mixed-media-presets/preset/525fc0d7-abf1-49e5-a3e6-2f97eb50973c` · 8c88dac7 0314 40b4 b611 5dcd3fda004d `/mixed-media-presets/preset/8c88dac7-0314-40b4-b611-5dcd3fda004d` · f1706661 007e 424b 8734 b755d602d580 `/mixed-media-presets/preset/f1706661-007e-424b-8734-b755d602d580` · ee12f76c ed17 4471 bf2e 52bda1bcae64 `/mixed-media-presets/preset/ee12f76c-ed17-4471-bf2e-52bda1bcae64` · c90cd302 d409 48fd 8643 36c34d7798e4 `/mixed-media-presets/preset/c90cd302-d409-48fd-8643-36c34d7798e4`
- dacdca94 27b2 417a bc8c 6d4168e6109a `/mixed-media-presets/preset/dacdca94-27b2-417a-bc8c-6d4168e6109a` · 963c3300 8967 4880 b078 c956de4c1e12 `/mixed-media-presets/preset/963c3300-8967-4880-b078-c956de4c1e12` · d6ebc1b1 55b0 4379 8276 b46d47d8b056 `/mixed-media-presets/preset/d6ebc1b1-55b0-4379-8276-b46d47d8b056` · 9196d356 1406 43ef bc68 cb26e7eaf507 `/mixed-media-presets/preset/9196d356-1406-43ef-bc68-cb26e7eaf507` · c2b241c5 5239 4465 869f fef60a06822e `/mixed-media-presets/preset/c2b241c5-5239-4465-869f-fef60a06822e` · 5d89951e ac83 4c7f ac47 4d8db50c835e `/mixed-media-presets/preset/5d89951e-ac83-4c7f-ac47-4d8db50c835e`
- bb33da96 918c 4754 ba55 6d0dcbaf5173 `/mixed-media-presets/preset/bb33da96-918c-4754-ba55-6d0dcbaf5173` · ff617894 b1bc 4931 85b3 1e5b159d2106 `/mixed-media-presets/preset/ff617894-b1bc-4931-85b3-1e5b159d2106` · 19115d24 276e 4222 a23f 39cc23d9a326 `/mixed-media-presets/preset/19115d24-276e-4222-a23f-39cc23d9a326`

### help-center

Source index `/creator-hub/sitemap.xml` · 12 links

- getting started `/creator-hub/help-center/getting-started` · plans `/creator-hub/help-center/plans` · credits `/creator-hub/help-center/credits` · billing `/creator-hub/help-center/billing` · refunds `/creator-hub/help-center/refunds` · integrations `/creator-hub/help-center/integrations`
- troubleshooting `/creator-hub/help-center/troubleshooting` · tools `/creator-hub/help-center/tools` · ai models `/creator-hub/help-center/ai-models` · account `/creator-hub/help-center/account` · business `/creator-hub/help-center/business` · community `/creator-hub/help-center/community`

### getting-started

Source index `/creator-hub/sitemap.xml` · 8 links

- what is the parity studio (see the local source index) · create an account and sign in `/creator-hub/help-center/getting-started/create-an-account-and-sign-in` · whats in my the parity studio account (see the local source index) · how do i create my first generation `/creator-hub/help-center/getting-started/how-do-i-create-my-first-generation` · how do i write a good prompt `/creator-hub/help-center/getting-started/how-do-i-write-a-good-prompt` · the parity studio community on discord (see the local source index)
- official the parity studio platforms (see the local source index) · how do i use the the parity studio mobile website (see the local source index)

### plans

Source index `/creator-hub/sitemap.xml` · 7 links

- how do the parity studio plans work (see the local source index) · how do i upgrade or downgrade my plan `/creator-hub/help-center/plans/how-do-i-upgrade-or-downgrade-my-plan` · when does my subscription renew `/creator-hub/help-center/plans/when-does-my-subscription-renew` · can i switch between monthly and annual billing `/creator-hub/help-center/plans/can-i-switch-between-monthly-and-annual-billing` · how do promo prices work `/creator-hub/help-center/plans/how-do-promo-prices-work` · what are exclusive offers `/creator-hub/help-center/plans/what-are-exclusive-offers`
- what does the free plan include `/creator-hub/help-center/plans/what-does-the-free-plan-include`

### credits

Source index `/creator-hub/sitemap.xml` · 8 links

- how credits work `/creator-hub/help-center/credits/how-credits-work` · what uses my credits `/creator-hub/help-center/credits/what-uses-my-credits` · top up credits expire `/creator-hub/help-center/credits/top-up-credits-expire` · what are unlimited models and which plans include them `/creator-hub/help-center/credits/what-are-unlimited-models-and-which-plans-include-them` · watermark and how to remove `/creator-hub/help-center/credits/watermark-and-how-to-remove` · how does auto refill work `/creator-hub/help-center/credits/how-does-auto-refill-work`
- how credit packs work `/creator-hub/help-center/credits/how-credit-packs-work` · how promo codes work `/creator-hub/help-center/credits/how-promo-codes-work`

### billing

Source index `/creator-hub/sitemap.xml` · 4 links

- how does billing work `/creator-hub/help-center/billing/how-does-billing-work` · what should i do if my payment failed `/creator-hub/help-center/billing/what-should-i-do-if-my-payment-failed` · how do i download my invoice or receipt `/creator-hub/help-center/billing/how-do-i-download-my-invoice-or-receipt` · how do i add a vat or tax id to my invoices `/creator-hub/help-center/billing/how-do-i-add-a-vat-or-tax-id-to-my-invoices`

### refunds

Source index `/creator-hub/sitemap.xml` · 6 links

- how do i cancel my subscription `/creator-hub/help-center/refunds/how-do-i-cancel-my-subscription` · how do i request a refund `/creator-hub/help-center/refunds/how-do-i-request-a-refund` · why didnt i receive a refund after canceling my subscription `/creator-hub/help-center/refunds/why-didnt-i-receive-a-refund-after-canceling-my-subscription` · can i get a refund for a subscription i never used `/creator-hub/help-center/refunds/can-i-get-a-refund-for-a-subscription-i-never-used` · how do i get a refund for an accidental charge `/creator-hub/help-center/refunds/how-do-i-get-a-refund-for-an-accidental-charge` · can i get a partial refund for unused annual time `/creator-hub/help-center/refunds/can-i-get-a-partial-refund-for-unused-annual-time`

### integrations

Source index `/creator-hub/sitemap.xml` · 6 links

- what is the parity studio mcp (see the local source index) · how do i connect the parity studio to ai agent (see the local source index) · external integrations the parity studio (see the local source index) · how do i access the parity studio via cli (see the local source index) · what is the the parity studio api (see the local source index) · how do i use katana `/creator-hub/help-center/integrations/how-do-i-use-katana`

### troubleshooting

Source index `/creator-hub/sitemap.xml` · 5 links

- generation is stuck or failed `/creator-hub/help-center/troubleshooting/generation-is-stuck-or-failed` · the parity studio site wont load (see the local source index) · content flagged as nsfw `/creator-hub/help-center/troubleshooting/content-flagged-as-nsfw` · my generation blocked for copyright or ip `/creator-hub/help-center/troubleshooting/my-generation-blocked-for-copyright-or-ip` · how do i report a bug or submit a feature request `/creator-hub/help-center/troubleshooting/how-do-i-report-a-bug-or-submit-a-feature-request`

### tools

Source index `/creator-hub/sitemap.xml` · 18 links

- which the parity studio tool should i use (see the local source index) · how do i use cinema studio `/creator-hub/help-center/tools/how-do-i-use-cinema-studio` · how do i use genjutsu `/creator-hub/help-center/tools/how-do-i-use-genjutsu` · how do i use marketing studio to create video ads `/creator-hub/help-center/tools/how-do-i-use-marketing-studio-to-create-video-ads` · how do i use supercomputer `/creator-hub/help-center/tools/how-do-i-use-supercomputer` · what are the parity studio apps (see the local source index)
- how do i use canvas `/creator-hub/help-center/tools/how-do-i-use-canvas` · how do i use ai influencer `/creator-hub/help-center/tools/how-do-i-use-ai-influencer` · how do i use upscale `/creator-hub/help-center/tools/how-do-i-use-upscale` · how do i use isekai `/creator-hub/help-center/tools/how-do-i-use-isekai` · how do i use mangaka `/creator-hub/help-center/tools/how-do-i-use-mangaka` · how do i use short drama `/creator-hub/help-center/tools/how-do-i-use-short-drama`
- how do i use editing room `/creator-hub/help-center/tools/how-do-i-use-editing-room` · how do i use ads studio `/creator-hub/help-center/tools/how-do-i-use-ads-studio` · how do i use shorts studio `/creator-hub/help-center/tools/how-do-i-use-shorts-studio` · how do i use faceless studio `/creator-hub/help-center/tools/how-do-i-use-faceless-studio` · how do i use intone `/creator-hub/help-center/tools/how-do-i-use-intone` · how do i use anime studio `/creator-hub/help-center/tools/how-do-i-use-anime-studio`

### ai-models

Source index `/creator-hub/sitemap.xml` · 14 links

- which ai model should i use `/creator-hub/help-center/ai-models/which-ai-model-should-i-use` · how do i use lipsync voiceover and aspect ratios `/creator-hub/help-center/ai-models/how-do-i-use-lipsync-voiceover-and-aspect-ratios` · how do i use soul to generate images `/creator-hub/help-center/ai-models/how-do-i-use-soul-to-generate-images` · how do i create and use a soul id character `/creator-hub/help-center/ai-models/how-do-i-create-and-use-a-soul-id-character` · how do i use soul cinema `/creator-hub/help-center/ai-models/how-do-i-use-soul-cinema` · how do i use seedance `/creator-hub/help-center/ai-models/how-do-i-use-seedance`
- how do i use kling `/creator-hub/help-center/ai-models/how-do-i-use-kling` · how do i use nano banana `/creator-hub/help-center/ai-models/how-do-i-use-nano-banana` · how do i use popcorn `/creator-hub/help-center/ai-models/how-do-i-use-popcorn` · how do i use dop `/creator-hub/help-center/ai-models/how-do-i-use-dop` · how do i use magi 2 `/creator-hub/help-center/ai-models/how-do-i-use-magi-2` · how do i use wan `/creator-hub/help-center/ai-models/how-do-i-use-wan`
- how do i use flux `/creator-hub/help-center/ai-models/how-do-i-use-flux` · how do i use muse `/creator-hub/help-center/ai-models/how-do-i-use-muse`

### account

Source index `/creator-hub/sitemap.xml` · 4 links

- how do i recover access to my account `/creator-hub/help-center/account/how-do-i-recover-access-to-my-account` · how do i permanently delete my account `/creator-hub/help-center/account/how-do-i-permanently-delete-my-account` · how do i submit a gdpr ccpa or privacy request `/creator-hub/help-center/account/how-do-i-submit-a-gdpr-ccpa-or-privacy-request` · who owns my generations and can i use them commercially `/creator-hub/help-center/account/who-owns-my-generations-and-can-i-use-them-commercially`

### business

Source index `/creator-hub/sitemap.xml` · 3 links

- how do i submit a dmca notice or legal inquiry `/creator-hub/help-center/business/how-do-i-submit-a-dmca-notice-or-legal-inquiry` · team and business the parity studio (see the local source index) · how do i join a partnership or creator program `/creator-hub/help-center/business/how-do-i-join-a-partnership-or-creator-program`

### community

Source index `/creator-hub/sitemap.xml` · 5 links

- what is the parity studio community (see the local source index) · how do i set up my profile `/creator-hub/help-center/community/how-do-i-set-up-my-profile` · how do projects work `/creator-hub/help-center/community/how-do-projects-work` · how do achievements work `/creator-hub/help-center/community/how-do-achievements-work` · how do contests work `/creator-hub/help-center/community/how-do-contests-work`

### enterprise-help-center

Source index `/enterprise-help-center/sitemap.xml` · 5 links

- enterprise help center `/enterprise-help-center` · getting started `/enterprise-help-center/getting-started` · manage account `/enterprise-help-center/manage-account` · platform `/enterprise-help-center/platform` · support `/enterprise-help-center/support`

### support

Source index `/enterprise-help-center/sitemap.xml` · 2 links

- issues `/enterprise-help-center/support/issues` · contact support `/enterprise-help-center/support/contact-support`

### manage-account

Source index `/enterprise-help-center/sitemap.xml` · 13 links

- buy credits `/enterprise-help-center/manage-account/buy-credits` · usage analytics `/enterprise-help-center/manage-account/usage-analytics` · members roles `/enterprise-help-center/manage-account/members-roles` · groups and sub workspaces `/enterprise-help-center/manage-account/groups-and-sub-workspaces` · limits `/enterprise-help-center/manage-account/limits` · sub workspaces `/enterprise-help-center/manage-account/sub-workspaces`
- assets `/enterprise-help-center/manage-account/assets` · projects `/enterprise-help-center/manage-account/projects` · plans billing `/enterprise-help-center/manage-account/plans-billing` · security and privacy `/enterprise-help-center/manage-account/security-and-privacy` · set up sso saml `/enterprise-help-center/manage-account/set-up-sso-saml` · set up directory sync scim `/enterprise-help-center/manage-account/set-up-directory-sync-scim`
- link your claude organization `/enterprise-help-center/manage-account/link-your-claude-organization`

### getting-started

Source index `/enterprise-help-center/sitemap.xml` · 2 links

- intro `/enterprise-help-center/getting-started/intro` · onboarding `/enterprise-help-center/getting-started/onboarding`

### platform

Source index `/enterprise-help-center/sitemap.xml` · 14 links

- tools creative workflow `/enterprise-help-center/platform/tools-creative-workflow` · integrations `/enterprise-help-center/platform/integrations` · plugins `/enterprise-help-center/platform/plugins` · ai models `/enterprise-help-center/platform/ai-models` · prompting `/enterprise-help-center/platform/prompting` · seedance prompt guides `/enterprise-help-center/platform/seedance-prompt-guides`
- consistent characters products `/enterprise-help-center/platform/consistent-characters-products` · canvas first workflow `/enterprise-help-center/platform/canvas-first-workflow` · product image series `/enterprise-help-center/platform/product-image-series` · layers image editing `/enterprise-help-center/platform/layers-image-editing` · ugc consistent voice `/enterprise-help-center/platform/ugc-consistent-voice` · chocolate liquid product lock `/enterprise-help-center/platform/chocolate-liquid-product-lock`
- script to finished video `/enterprise-help-center/platform/script-to-finished-video` · workflow example `/enterprise-help-center/platform/workflow-example`
