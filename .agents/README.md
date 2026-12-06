# Project-local design skills

Codex can discover the skill packages in `.agents/skills/` in subsequent turns. They provide authoring guidance and do not ship in the website bundle.

| Source | Installed skills | Upstream revision |
| --- | --- | --- |
| [Scroll Craft](https://github.com/nateherkai/scroll-craft) | Scroll-driven layout and motion | `75d81f74e83692add18cd7a8a8e078b8a887a579` |
| [WebGL Animation Skills](https://github.com/iart-ai/webgl-animation-skills) | Three.js animation, GLSL, particles | `0041933813688c357804f7b13dcb85095c5a3210` |
| [AI Design Skills](https://github.com/elayadesign/ai-design-skills) | Figma and landing-page design | `456d9e0d3e2d84c748bb143c6ca3d90c45e16213` |
| [Webflow Skills](https://github.com/webflow/webflow-skills) | 33 skills for Webflow workflows | `eaaecc6adeb27b450698519bd3ae4612848440b9` |

The [MIT license texts](licenses/) are included. Webflow workflows that access a site require its [Codex plugin and workspace authorization](https://help.webflow.com/hc/en-us/articles/53625430351507-Connect-Codex-to-Webflow).

[GSAP](https://github.com/greensock/gsap) is installed through `frontend/web/package-lock.json`, along with Three.js and Motion. The landing page lazy-loads ScrollTrigger for the photo parallax and loads Three.js when the visitor chooses the interactive network preview.
