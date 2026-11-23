/* ==========================================================================
   OPERATION DUMB BUNNY — GitHub Pages Interactive Engine (Zero Dependencies)
   - Interactive Before/After Facial Crack Comparison Slider + Mask Overlay
   - Zero-Dependency Binary STL 3D Inspector (WebGL + Canvas 2D Fallback)
   - Gallery Phase Filter + Accessible Native <dialog> Lightbox
   - Accessible ARIA Tabs & One-Click Clipboard Copy
   ========================================================================== */

(() => {
  "use strict";

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------------------
     1. Interactive Before / After Facial Crack Comparison Slider
     ------------------------------------------------------------------------ */
  function initFaceCompare() {
    const stage = document.getElementById("compareStage");
    const afterWrap = document.getElementById("compareAfterWrap");
    const divider = document.getElementById("compareDivider");
    const range = document.getElementById("compareRange");
    const pctLabel = document.getElementById("comparePctLabel");
    const maskOverlay = document.getElementById("compareMaskOverlay");
    const toggleMaskBtn = document.getElementById("toggleMaskBtn");
    const resetSplitBtn = document.getElementById("resetSplitBtn");

    if (!stage || !afterWrap || !divider || !range) return;

    function setSplit(pct) {
      const clamped = Math.max(0, Math.min(100, Number(pct)));
      afterWrap.style.clipPath = `inset(0 0 0 ${clamped}%)`;
      divider.style.left = `${clamped}%`;
      range.value = String(Math.round(clamped));
      if (pctLabel) pctLabel.textContent = `${Math.round(clamped)}%`;
    }

    setSplit(50);

    range.addEventListener("input", () => setSplit(range.value));

    let dragging = false;
    function updateFromClientX(clientX) {
      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((clientX - rect.left) / rect.width) * 100;
      setSplit(pct);
    }

    stage.addEventListener("pointerdown", (e) => {
      dragging = true;
      stage.setPointerCapture(e.pointerId);
      updateFromClientX(e.clientX);
    });

    stage.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      updateFromClientX(e.clientX);
    });

    const endDrag = () => { dragging = false; };
    stage.addEventListener("pointerup", endDrag);
    stage.addEventListener("pointercancel", endDrag);

    if (toggleMaskBtn && maskOverlay) {
      toggleMaskBtn.addEventListener("click", () => {
        const on = !maskOverlay.classList.contains("visible");
        maskOverlay.classList.toggle("visible", on);
        toggleMaskBtn.setAttribute("aria-pressed", String(on));
        toggleMaskBtn.classList.toggle("active", on);
        toggleMaskBtn.textContent = on
          ? "🎯 Diagnostic Crack Mask: ON"
          : "🎯 Diagnostic Crack Mask: OFF";
      });
    }

    if (resetSplitBtn) {
      resetSplitBtn.addEventListener("click", () => setSplit(50));
    }
  }

  /* ------------------------------------------------------------------------
     2. Gallery Filter Pills & Accessible Native <dialog> Lightbox
     ------------------------------------------------------------------------ */
  function initGalleryAndLightbox() {
    const dialog = document.getElementById("lightboxDialog");
    const lbImg = document.getElementById("lightboxImg");
    const lbTitle = document.getElementById("lightboxTitle");
    const lbCaption = document.getElementById("lightboxCaption");
    const lbCounter = document.getElementById("lightboxCounter");
    const prevBtn = document.getElementById("lightboxPrevBtn");
    const nextBtn = document.getElementById("lightboxNextBtn");
    const closeBtn = document.getElementById("lightboxCloseBtn");

    const filterBtns = Array.from(document.querySelectorAll("[data-gallery-filter]"));
    const cards = Array.from(document.querySelectorAll("#galleryGrid .gallery-card"));
    const hudBtn = document.getElementById("openHudLightboxBtn");

    let activeItems = [];
    let currentIndex = 0;
    let lastTrigger = null;

    function getVisibleGalleryCards() {
      return cards.filter((c) => !c.hidden);
    }

    filterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const filter = btn.dataset.galleryFilter;
        filterBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        cards.forEach((card) => {
          card.hidden = filter !== "all" && card.dataset.category !== filter;
        });
      });
    });

    function renderLightboxItem(index) {
      if (!activeItems.length || !lbImg) return;
      currentIndex = (index + activeItems.length) % activeItems.length;
      const item = activeItems[currentIndex];
      lbImg.src = item.src;
      lbImg.alt = item.title;
      if (lbTitle) lbTitle.textContent = item.title;
      if (lbCaption) lbCaption.textContent = item.caption;
      if (lbCounter) {
        lbCounter.textContent = activeItems.length > 1
          ? `${currentIndex + 1} / ${activeItems.length}`
          : "FULL-RES HUD CAPTURE";
      }
      const multi = activeItems.length > 1;
      if (prevBtn) prevBtn.hidden = !multi;
      if (nextBtn) nextBtn.hidden = !multi;
    }

    function openLightbox(items, idx, trigger) {
      if (!dialog) return;
      activeItems = items;
      lastTrigger = trigger || null;
      renderLightboxItem(idx);
      if (typeof dialog.showModal === "function") {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
    }

    function closeLightbox() {
      if (!dialog) return;
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
      if (lastTrigger) lastTrigger.focus();
    }

    cards.forEach((card) => {
      card.addEventListener("click", () => {
        const visible = getVisibleGalleryCards();
        const items = visible.map((c) => ({
          src: c.dataset.full,
          title: c.dataset.title || "Render",
          caption: c.dataset.caption || "",
        }));
        const idx = visible.indexOf(card);
        openLightbox(items, Math.max(0, idx), card);
      });
    });

    if (hudBtn) {
      hudBtn.addEventListener("click", () => {
        openLightbox(
          [{
            src: hudBtn.dataset.full,
            title: hudBtn.dataset.title || "Live Mission Control HUD",
            caption: hudBtn.dataset.caption || "",
          }],
          0,
          hudBtn
        );
      });
    }

    if (prevBtn) prevBtn.addEventListener("click", () => renderLightboxItem(currentIndex - 1));
    if (nextBtn) nextBtn.addEventListener("click", () => renderLightboxItem(currentIndex + 1));
    if (closeBtn) closeBtn.addEventListener("click", closeLightbox);

    if (dialog) {
      // Fallback light-dismiss on backdrop click for browsers without closedby="any"
      dialog.addEventListener("click", (e) => {
        const rect = dialog.getBoundingClientRect();
        const inside =
          e.clientX >= rect.left &&
          e.clientX <= rect.right &&
          e.clientY >= rect.top &&
          e.clientY <= rect.bottom;
        if (!inside) closeLightbox();
      });

      dialog.addEventListener("keydown", (e) => {
        if (activeItems.length <= 1) return;
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          renderLightboxItem(currentIndex - 1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          renderLightboxItem(currentIndex + 1);
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     3. Accessible ARIA Tabs & Clipboard Copy Buttons
     ------------------------------------------------------------------------ */
  function initTabsAndCopy() {
    const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
    const panels = Array.from(document.querySelectorAll('[role="tabpanel"]'));

    function activateTab(tab, focusTab = false) {
      if (!tab) return;
      tabs.forEach((t) => {
        const sel = t === tab;
        t.setAttribute("aria-selected", String(sel));
        t.tabIndex = sel ? 0 : -1;
      });
      panels.forEach((p) => {
        p.hidden = p.id !== tab.getAttribute("aria-controls");
      });
      if (focusTab) tab.focus();
    }

    tabs.forEach((tab, idx) => {
      tab.addEventListener("click", () => activateTab(tab, false));
      tab.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          activateTab(tabs[(idx + 1) % tabs.length], true);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          activateTab(tabs[(idx - 1 + tabs.length) % tabs.length], true);
        }
      });
    });

    // Allow hero CTA buttons to open a specific tab cleanly
    document.querySelectorAll("[data-open-tab]").forEach((el) => {
      el.addEventListener("click", () => {
        const targetTab = document.getElementById(el.dataset.openTab);
        if (targetTab) activateTab(targetTab, false);
      });
    });

    // One-click clipboard copy buttons
    document.querySelectorAll("[data-copy-target]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const src = document.getElementById(btn.dataset.copyTarget);
        if (!src) return;
        const orig = btn.textContent;
        try {
          await navigator.clipboard.writeText(src.textContent.trim());
          btn.textContent = "Copied ✓";
        } catch {
          btn.textContent = "Select & Copy";
        }
        window.setTimeout(() => { btn.textContent = orig; }, 1800);
      });
    });
  }

  /* ------------------------------------------------------------------------
     4. Zero-Dependency 3D Inspector — Binary STL & Textured glTF 2.0 (.glb)
        (Hardware WebGL Phong/PBR + TRON Grid + Wireframe + Canvas 2D Fallback)
     ------------------------------------------------------------------------ */
  const VIEWER_MODELS = {
    textured: {
      format: "glb",
      url: "assets/site/dumb_bunny_textured.glb",
      label: "Full-Color Textured PBR (.glb) · 9 parts · 74.7k tris · Embedded Repaired Face Texture",
      defaultYaw: -0.44,
      defaultPitch: 0.14,
      defaultZoom: 2.55,
      baseColor: [0.83, 0.57, 0.68],
    },
    full: {
      format: "stl",
      url: "assets/site/dumb_bunny_web_preview.stl",
      label: "Full Figurine STL · 139.6 × 95.6 × 184.0 mm · 784.6 cm³ (358k print / 24.5k preview)",
      defaultYaw: -0.44,
      defaultPitch: 0.16,
      defaultZoom: 2.55,
      baseColor: [0.83, 0.57, 0.68], // Dusty-rose velour tint
    },
    mask: {
      format: "stl",
      url: "assets/site/face_mask_web_preview.stl",
      label: "Repaired Face Mask (3.5 mm) · 58.6 × 26.8 × 56.5 mm · 0.0029 mm X-RMS (124k print / 14.1k preview)",
      defaultYaw: -0.32,
      defaultPitch: 0.08,
      defaultZoom: 2.25,
      baseColor: [0.78, 0.64, 0.48], // Vintage peach rubber vinyl tint
    },
    prosthetic: {
      format: "stl",
      url: "assets/site/face_prosthetic_2mm_web_preview.stl",
      label: "Hollow Prosthetic Shell (2.0 mm) · 58.5 × 25.6 × 56.4 mm · 5.76 cm³ · 0.0015 mm X-RMS (154k print / 14.5k preview)",
      defaultYaw: 0.52,
      defaultPitch: 0.12,
      defaultZoom: 2.25,
      baseColor: [0.82, 0.69, 0.54], // Light vintage satin vinyl tint
    },
  };

  function parseBinarySTL(buffer, baseColor) {
    const view = new DataView(buffer);
    if (buffer.byteLength < 84) throw new Error("STL buffer too small");
    const triCount = view.getUint32(80, true);
    const expected = 84 + triCount * 50;
    if (expected > buffer.byteLength) {
      throw new Error(`Unexpected STL byte length (${buffer.byteLength} vs ${expected})`);
    }

    const positions = new Float32Array(triCount * 9);
    const normals = new Float32Array(triCount * 9);
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

    let offset = 84;
    for (let i = 0; i < triCount; i++) {
      // Read 3 vertices in Blender Z-up (front = -Y), convert to right-handed Y-up (front = +Z):
      // (x, y, z) -> (x, z, -y)
      const x0 = view.getFloat32(offset + 12, true);
      const y0 = view.getFloat32(offset + 16, true);
      const z0 = view.getFloat32(offset + 20, true);

      const x1 = view.getFloat32(offset + 24, true);
      const y1 = view.getFloat32(offset + 28, true);
      const z1 = view.getFloat32(offset + 32, true);

      const x2 = view.getFloat32(offset + 36, true);
      const y2 = view.getFloat32(offset + 40, true);
      const z2 = view.getFloat32(offset + 44, true);
      offset += 50;

      const ax = x0, ay = z0, az = -y0;
      const bx = x1, by = z1, bz = -y1;
      const cx = x2, cy = z2, cz = -y2;

      const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
      const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
      let nx = e1y * e2z - e1z * e2y;
      let ny = e1z * e2x - e1x * e2z;
      let nz = e1x * e2y - e1y * e2x;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;

      const p = i * 9;
      positions[p] = ax; positions[p + 1] = ay; positions[p + 2] = az;
      positions[p + 3] = bx; positions[p + 4] = by; positions[p + 5] = bz;
      positions[p + 6] = cx; positions[p + 7] = cy; positions[p + 8] = cz;

      normals[p] = nx; normals[p + 1] = ny; normals[p + 2] = nz;
      normals[p + 3] = nx; normals[p + 4] = ny; normals[p + 5] = nz;
      normals[p + 6] = nx; normals[p + 7] = ny; normals[p + 8] = nz;

      if (ax < minX) minX = ax; if (ax > maxX) maxX = ax;
      if (bx < minX) minX = bx; if (bx > maxX) maxX = bx;
      if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;

      if (ay < minY) minY = ay; if (ay > maxY) maxY = ay;
      if (by < minY) minY = by; if (by > maxY) maxY = by;
      if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;

      if (az < minZ) minZ = az; if (az > maxZ) maxZ = az;
      if (bz < minZ) minZ = bz; if (bz > maxZ) maxZ = bz;
      if (cz < minZ) minZ = cz; if (cz > maxZ) maxZ = cz;
    }

    const midX = 0.5 * (minX + maxX);
    const midY = 0.5 * (minY + maxY);
    const midZ = 0.5 * (minZ + maxZ);
    const extent = Math.max(maxX - minX, maxY - minY, maxZ - minZ) || 1;
    const scale = 1.75 / extent;

    for (let i = 0; i < positions.length; i += 3) {
      positions[i] = (positions[i] - midX) * scale;
      positions[i + 1] = (positions[i + 1] - midY) * scale;
      positions[i + 2] = (positions[i + 2] - midZ) * scale;
    }

    return {
      format: "stl",
      triCount,
      images: [],
      parts: [
        {
          positions,
          normals,
          uvs: null,
          indices: null,
          triCount,
          baseColor: baseColor || [0.83, 0.57, 0.68],
          imageIndex: -1,
        },
      ],
    };
  }

  async function decodeImageBlob(bytes, mimeType) {
    const blob = new Blob([bytes], { type: mimeType || "image/png" });
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.decoding = "async";
      img.src = url;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error("Failed to decode embedded GLB texture"));
      });
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function readGltfAccessor(json, binBytes, accIdx) {
    const acc = json.accessors[accIdx];
    const bv = json.bufferViews[acc.bufferView];
    const numComp = acc.type === "SCALAR" ? 1 : acc.type === "VEC2" ? 2 : acc.type === "VEC3" ? 3 : 4;
    const compSize = acc.componentType === 5126 || acc.componentType === 5125 ? 4 : acc.componentType === 5123 ? 2 : 1;
    const stride = bv.byteStride || (numComp * compSize);
    const start = (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const dv = new DataView(binBytes.buffer, binBytes.byteOffset, binBytes.byteLength);

    if (acc.componentType === 5126) {
      const out = new Float32Array(acc.count * numComp);
      for (let i = 0; i < acc.count; i++) {
        const base = start + i * stride;
        for (let c = 0; c < numComp; c++) {
          out[i * numComp + c] = dv.getFloat32(base + c * 4, true);
        }
      }
      return out;
    }
    if (acc.componentType === 5123) {
      const out = new Uint16Array(acc.count * numComp);
      for (let i = 0; i < acc.count; i++) {
        const base = start + i * stride;
        for (let c = 0; c < numComp; c++) {
          out[i * numComp + c] = dv.getUint16(base + c * 2, true);
        }
      }
      return out;
    }
    if (acc.componentType === 5125) {
      const out = new Uint32Array(acc.count * numComp);
      for (let i = 0; i < acc.count; i++) {
        const base = start + i * stride;
        for (let c = 0; c < numComp; c++) {
          out[i * numComp + c] = dv.getUint32(base + c * 4, true);
        }
      }
      return out;
    }
    const out = new Uint8Array(acc.count * numComp);
    for (let i = 0; i < acc.count; i++) {
      const base = start + i * stride;
      for (let c = 0; c < numComp; c++) {
        out[i * numComp + c] = dv.getUint8(base + c);
      }
    }
    return out;
  }

  async function parseBinaryGLB(buffer) {
    const view = new DataView(buffer);
    if (buffer.byteLength < 20) throw new Error("GLB buffer too small");
    const magic = view.getUint32(0, true);
    const version = view.getUint32(4, true);
    if (magic !== 0x46546c67 || version !== 2) {
      throw new Error("Invalid glTF 2.0 binary header");
    }

    let json = null;
    let binBytes = null;
    let offset = 12;
    while (offset + 8 <= buffer.byteLength) {
      const chunkLen = view.getUint32(offset, true);
      const chunkType = view.getUint32(offset + 4, true);
      offset += 8;
      if (chunkType === 0x4e4f534a) {
        const text = new TextDecoder("utf-8").decode(new Uint8Array(buffer, offset, chunkLen));
        json = JSON.parse(text);
      } else if (chunkType === 0x004e4942) {
        binBytes = new Uint8Array(buffer, offset, chunkLen);
      }
      offset += chunkLen;
    }
    if (!json || !binBytes) throw new Error("Incomplete GLB chunks");

    const images = [];
    for (const imgDef of (json.images || [])) {
      const bv = json.bufferViews[imgDef.bufferView];
      const slice = binBytes.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
      images.push(await decodeImageBlob(slice, imgDef.mimeType));
    }

    const toSrgb = (c) => Math.pow(Math.max(0, Math.min(1, c)), 1 / 2.2);
    const parts = [];
    let totalTris = 0;
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

    for (const meshDef of (json.meshes || [])) {
      for (const prim of (meshDef.primitives || [])) {
        const pos = readGltfAccessor(json, binBytes, prim.attributes.POSITION);
        const norm = prim.attributes.NORMAL !== undefined
          ? readGltfAccessor(json, binBytes, prim.attributes.NORMAL)
          : new Float32Array(pos.length);
        const uv = prim.attributes.TEXCOORD_0 !== undefined
          ? readGltfAccessor(json, binBytes, prim.attributes.TEXCOORD_0)
          : null;
        const idx = prim.indices !== undefined
          ? readGltfAccessor(json, binBytes, prim.indices)
          : null;

        for (let i = 0; i < pos.length; i += 3) {
          const x = pos[i], y = pos[i + 1], z = pos[i + 2];
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
          if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
        }

        const mat = prim.material !== undefined && json.materials ? json.materials[prim.material] : null;
        const pbr = mat && mat.pbrMetallicRoughness ? mat.pbrMetallicRoughness : {};
        let baseColor = [0.83, 0.57, 0.68];
        if (Array.isArray(pbr.baseColorFactor) && pbr.baseColorFactor.length >= 3) {
          baseColor = [
            toSrgb(pbr.baseColorFactor[0]),
            toSrgb(pbr.baseColorFactor[1]),
            toSrgb(pbr.baseColorFactor[2]),
          ];
        }
        let imageIndex = -1;
        if (pbr.baseColorTexture && json.textures) {
          const texDef = json.textures[pbr.baseColorTexture.index];
          if (texDef && texDef.source !== undefined) imageIndex = texDef.source;
        }

        const triCount = idx ? Math.floor(idx.length / 3) : Math.floor(pos.length / 9);
        totalTris += triCount;
        parts.push({
          positions: pos,
          normals: norm,
          uvs: uv,
          indices: idx,
          triCount,
          baseColor,
          imageIndex,
        });
      }
    }

    const midX = 0.5 * (minX + maxX);
    const midY = 0.5 * (minY + maxY);
    const midZ = 0.5 * (minZ + maxZ);
    const extent = Math.max(maxX - minX, maxY - minY, maxZ - minZ) || 1;
    const scale = 1.75 / extent;

    for (const part of parts) {
      const pos = part.positions;
      for (let i = 0; i < pos.length; i += 3) {
        pos[i] = (pos[i] - midX) * scale;
        pos[i + 1] = (pos[i + 1] - midY) * scale;
        pos[i + 2] = (pos[i + 2] - midZ) * scale;
      }
    }

    return {
      format: "glb",
      triCount: totalTris,
      images,
      parts,
    };
  }

  function buildWireframeLinesForPart(part) {
    const pos = part.positions;
    const idx = part.indices;
    const triCount = part.triCount;
    const lines = new Float32Array(triCount * 18);
    let dst = 0;
    if (idx) {
      for (let t = 0; t < triCount; t++) {
        const i0 = idx[t * 3] * 3;
        const i1 = idx[t * 3 + 1] * 3;
        const i2 = idx[t * 3 + 2] * 3;
        lines[dst++] = pos[i0]; lines[dst++] = pos[i0 + 1]; lines[dst++] = pos[i0 + 2];
        lines[dst++] = pos[i1]; lines[dst++] = pos[i1 + 1]; lines[dst++] = pos[i1 + 2];
        lines[dst++] = pos[i1]; lines[dst++] = pos[i1 + 1]; lines[dst++] = pos[i1 + 2];
        lines[dst++] = pos[i2]; lines[dst++] = pos[i2 + 1]; lines[dst++] = pos[i2 + 2];
        lines[dst++] = pos[i2]; lines[dst++] = pos[i2 + 1]; lines[dst++] = pos[i2 + 2];
        lines[dst++] = pos[i0]; lines[dst++] = pos[i0 + 1]; lines[dst++] = pos[i0 + 2];
      }
    } else {
      for (let i = 0; i < pos.length; i += 9) {
        lines[dst++] = pos[i];     lines[dst++] = pos[i + 1]; lines[dst++] = pos[i + 2];
        lines[dst++] = pos[i + 3]; lines[dst++] = pos[i + 4]; lines[dst++] = pos[i + 5];
        lines[dst++] = pos[i + 3]; lines[dst++] = pos[i + 4]; lines[dst++] = pos[i + 5];
        lines[dst++] = pos[i + 6]; lines[dst++] = pos[i + 7]; lines[dst++] = pos[i + 8];
        lines[dst++] = pos[i + 6]; lines[dst++] = pos[i + 7]; lines[dst++] = pos[i + 8];
        lines[dst++] = pos[i];     lines[dst++] = pos[i + 1]; lines[dst++] = pos[i + 2];
      }
    }
    return lines;
  }

  function createMat4Perspective(fovRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovRad / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0,
    ]);
  }

  function createModelView(yaw, pitch, dist) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    // R = Rx(pitch) * Ry(yaw), translated by (0, 0, -dist)
    return new Float32Array([
      cy,        sp * sy,  -cp * sy, 0,
      0,         cp,       sp,       0,
      sy,        -sp * cy, cp * cy,  0,
      0,         0,        -dist,    1,
    ]);
  }

  function initSTLViewer() {
    const canvas = document.getElementById("stlCanvas");
    const stage = document.getElementById("viewerStage");
    const statusEl = document.getElementById("viewerStatus");
    const statsPill = document.getElementById("viewerStatsPill");
    const toggleOrbitBtn = document.getElementById("toggleOrbitBtn");
    const resetCamBtn = document.getElementById("resetCamBtn");
    const modelBtns = Array.from(document.querySelectorAll("[data-stl-model]"));
    const modeBtns = Array.from(document.querySelectorAll("[data-render-mode]"));

    if (!canvas || !stage) return;

    const initialModelKey = VIEWER_MODELS.textured ? "textured" : "full";
    const state = {
      modelKey: initialModelKey,
      renderMode: "shaded", // "shaded" | "tron" | "wire"
      autoOrbit: !prefersReducedMotion,
      yaw: VIEWER_MODELS[initialModelKey].defaultYaw,
      pitch: VIEWER_MODELS[initialModelKey].defaultPitch,
      zoom: VIEWER_MODELS[initialModelKey].defaultZoom,
      mesh: null,
      cache: {},
      dirty: true,
    };

    if (toggleOrbitBtn) {
      toggleOrbitBtn.setAttribute("aria-pressed", String(state.autoOrbit));
      toggleOrbitBtn.classList.toggle("active", state.autoOrbit);
      toggleOrbitBtn.textContent = state.autoOrbit ? "Auto-Orbit: ON" : "Auto-Orbit: OFF";
    }

    // Attempt WebGL first; gracefully fall back to crisp Canvas 2D painter's engine
    let gl = null;
    try {
      gl = canvas.getContext("webgl", { antialias: true, alpha: true, preserveDrawingBuffer: true });
    } catch {
      gl = null;
    }

    let glRes = null;
    let ctx2d = null;

    if (gl) {
      const vsSource = `
        attribute vec3 aPos;
        attribute vec3 aNorm;
        attribute vec2 aUV;
        uniform mat4 uProj;
        uniform mat4 uMV;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec3 vLocalPos;
        varying vec2 vUV;
        void main() {
          vec4 mvPos = uMV * vec4(aPos, 1.0);
          vViewPos = -mvPos.xyz;
          vNormal = normalize(mat3(uMV) * aNorm);
          vLocalPos = aPos;
          vUV = aUV;
          gl_Position = uProj * mvPos;
        }
      `;
      const fsSource = `
        precision mediump float;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec3 vLocalPos;
        varying vec2 vUV;
        uniform vec3 uBaseColor;
        uniform int uMode; // 0 = shaded, 1 = tron, 2 = wire
        uniform int uHasTex;
        uniform sampler2D uTex;
        void main() {
          vec3 N = normalize(vNormal);
          if (!gl_FrontFacing) N = -N;
          vec3 V = normalize(vViewPos);
          vec3 L1 = normalize(vec3(0.45, 0.65, 0.92));
          vec3 L2 = normalize(vec3(-0.75, 0.25, 0.45));
          float diff1 = max(dot(N, L1), 0.0);
          float diff2 = max(dot(N, L2), 0.0);
          vec3 H = normalize(L1 + V);
          float spec = pow(max(dot(N, H), 0.0), 28.0);
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);

          if (uMode == 2) {
            gl_FragColor = vec4(0.0, 0.90, 1.0, 0.78);
            return;
          }

          if (uMode == 1) {
            // TRON Neon Grid Shader: dark obsidian core + glowing cyan grid bands + neon rim
            float gx = abs(fract(vLocalPos.x * 12.0 - 0.5) - 0.5) / 0.06;
            float gy = abs(fract(vLocalPos.y * 12.0 - 0.5) - 0.5) / 0.06;
            float gridLine = 1.0 - clamp(min(gx, gy), 0.0, 1.0);
            vec3 core = vec3(0.03, 0.07, 0.16) + vec3(0.05, 0.18, 0.30) * diff1;
            vec3 neon = vec3(0.0, 0.90, 1.0) * (fresnel * 1.15 + gridLine * 0.52);
            vec3 pinkRim = vec3(0.95, 0.55, 0.75) * pow(diff2, 2.0) * 0.25;
            gl_FragColor = vec4(core + neon + pinkRim, 1.0);
            return;
          }

          vec3 albedo = (uHasTex == 1) ? texture2D(uTex, vUV).rgb : uBaseColor;
          // Bionic Studio 3-point shaded mode (gentle studio key/fill + soft cyan edge rim)
          float rimScale = (uHasTex == 1) ? 0.18 : 0.42;
          vec3 ambient = albedo * 0.34 + vec3(0.02, 0.04, 0.08);
          vec3 key = albedo * diff1 * 0.74 + vec3(0.98, 0.95, 0.92) * spec * 0.18;
          vec3 fill = albedo * diff2 * 0.22 + vec3(0.32, 0.58, 0.78) * diff2 * 0.10;
          vec3 rim = vec3(0.15, 0.85, 1.0) * fresnel * rimScale;
          gl_FragColor = vec4(ambient + key + fill + rim, 1.0);
        }
      `;

      function compile(type, src) {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
          throw new Error(gl.getShaderInfoLog(sh) || "Shader compile failed");
        }
        return sh;
      }

      try {
        const prog = gl.createProgram();
        gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSource));
        gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSource));
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          throw new Error("WebGL link error");
        }
        glRes = {
          prog,
          aPos: gl.getAttribLocation(prog, "aPos"),
          aNorm: gl.getAttribLocation(prog, "aNorm"),
          aUV: gl.getAttribLocation(prog, "aUV"),
          uProj: gl.getUniformLocation(prog, "uProj"),
          uMV: gl.getUniformLocation(prog, "uMV"),
          uBaseColor: gl.getUniformLocation(prog, "uBaseColor"),
          uMode: gl.getUniformLocation(prog, "uMode"),
          uHasTex: gl.getUniformLocation(prog, "uHasTex"),
          uTex: gl.getUniformLocation(prog, "uTex"),
        };
      } catch {
        gl = null;
      }
    }

    if (!gl) {
      ctx2d = canvas.getContext("2d");
    }

    function ensureMeshGLBuffers(mesh) {
      if (!gl || !glRes || mesh.glReady) return;
      mesh.glTextures = mesh.images.map((img) => {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        return tex;
      });

      for (const part of mesh.parts) {
        part.posBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, part.posBuf);
        gl.bufferData(gl.ARRAY_BUFFER, part.positions, gl.STATIC_DRAW);

        part.normBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, part.normBuf);
        gl.bufferData(gl.ARRAY_BUFFER, part.normals, gl.STATIC_DRAW);

        if (part.uvs) {
          part.uvBuf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, part.uvBuf);
          gl.bufferData(gl.ARRAY_BUFFER, part.uvs, gl.STATIC_DRAW);
        } else {
          part.uvBuf = null;
        }

        if (part.indices) {
          part.idxBuf = gl.createBuffer();
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, part.idxBuf);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, part.indices, gl.STATIC_DRAW);
          part.idxType = part.indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
        } else {
          part.idxBuf = null;
        }
        part.wireBuf = null;
      }
      mesh.glReady = true;
    }

    function ensurePartWireBuffer(part) {
      if (part.wireBuf) return;
      if (!part.wireLines) part.wireLines = buildWireframeLinesForPart(part);
      part.wireBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, part.wireBuf);
      gl.bufferData(gl.ARRAY_BUFFER, part.wireLines, gl.STATIC_DRAW);
      part.wireVertCount = part.wireLines.length / 3;
    }

    function resizeCanvas() {
      const rect = stage.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        state.dirty = true;
      }
    }

    function drawGLPartTriangles(part) {
      gl.bindBuffer(gl.ARRAY_BUFFER, part.posBuf);
      gl.enableVertexAttribArray(glRes.aPos);
      gl.vertexAttribPointer(glRes.aPos, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, part.normBuf);
      gl.enableVertexAttribArray(glRes.aNorm);
      gl.vertexAttribPointer(glRes.aNorm, 3, gl.FLOAT, false, 0, 0);

      if (part.uvBuf && glRes.aUV >= 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, part.uvBuf);
        gl.enableVertexAttribArray(glRes.aUV);
        gl.vertexAttribPointer(glRes.aUV, 2, gl.FLOAT, false, 0, 0);
      } else if (glRes.aUV >= 0) {
        gl.disableVertexAttribArray(glRes.aUV);
        gl.vertexAttrib2f(glRes.aUV, 0, 0);
      }

      if (part.idxBuf) {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, part.idxBuf);
        gl.drawElements(gl.TRIANGLES, part.indices.length, part.idxType, 0);
      } else {
        gl.drawArrays(gl.TRIANGLES, 0, part.triCount * 3);
      }
    }

    function renderWebGL() {
      if (!gl || !glRes || !state.mesh || !state.mesh.glReady) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0.02, 0.04, 0.09, 0.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);

      gl.useProgram(glRes.prog);
      const aspect = canvas.width / Math.max(1, canvas.height);
      const proj = createMat4Perspective(Math.PI / 4, aspect, 0.05, 50.0);
      const mv = createModelView(state.yaw, state.pitch, state.zoom);

      gl.uniformMatrix4fv(glRes.uProj, false, proj);
      gl.uniformMatrix4fv(glRes.uMV, false, mv);
      gl.uniform1i(glRes.uTex, 0);

      for (const part of state.mesh.parts) {
        gl.uniform3fv(glRes.uBaseColor, part.baseColor);
        const useTex =
          state.renderMode === "shaded" &&
          part.imageIndex >= 0 &&
          state.mesh.glTextures[part.imageIndex];

        if (useTex) {
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, state.mesh.glTextures[part.imageIndex]);
          gl.uniform1i(glRes.uHasTex, 1);
        } else {
          gl.uniform1i(glRes.uHasTex, 0);
        }

        if (state.renderMode === "wire") {
          gl.enable(gl.POLYGON_OFFSET_FILL);
          gl.polygonOffset(1.0, 1.0);
          gl.uniform1i(glRes.uMode, 1);
          drawGLPartTriangles(part);
          gl.disable(gl.POLYGON_OFFSET_FILL);

          ensurePartWireBuffer(part);
          gl.bindBuffer(gl.ARRAY_BUFFER, part.wireBuf);
          gl.enableVertexAttribArray(glRes.aPos);
          gl.vertexAttribPointer(glRes.aPos, 3, gl.FLOAT, false, 0, 0);
          gl.disableVertexAttribArray(glRes.aNorm);
          if (glRes.aUV >= 0) gl.disableVertexAttribArray(glRes.aUV);
          gl.uniform1i(glRes.uMode, 2);
          gl.drawArrays(gl.LINES, 0, part.wireVertCount);
        } else {
          gl.uniform1i(glRes.uMode, state.renderMode === "tron" ? 1 : 0);
          drawGLPartTriangles(part);
        }
      }
    }

    function renderCanvas2DFallback() {
      if (!ctx2d || !state.mesh) return;
      const w = canvas.width;
      const h = canvas.height;
      ctx2d.clearRect(0, 0, w, h);

      // Subtle glowing pedestal ellipse
      ctx2d.save();
      ctx2d.strokeStyle = "rgba(0, 229, 255, 0.35)";
      ctx2d.lineWidth = 2;
      ctx2d.beginPath();
      ctx2d.ellipse(w * 0.5, h * 0.82, Math.min(w, h) * 0.28, Math.min(w, h) * 0.065, 0, 0, Math.PI * 2);
      ctx2d.stroke();
      ctx2d.restore();

      const cy = Math.cos(state.yaw), sy = Math.sin(state.yaw);
      const cp = Math.cos(state.pitch), sp = Math.sin(state.pitch);
      const fov = Math.min(w, h) * 0.92;
      const dist = state.zoom;
      const cx = w * 0.5;
      const cyScr = h * 0.5;

      const stride = state.mesh.triCount > 45000 ? 4 : state.mesh.triCount > 16000 ? 2 : 1;
      const visible = [];
      for (const part of state.mesh.parts) {
        const pos = part.positions;
        const nrm = part.normals;
        const idx = part.indices;
        const bc = part.baseColor;
        for (let t = 0; t < part.triCount; t += stride) {
          const i0 = idx ? idx[t * 3] * 3 : t * 9;
          const i1 = idx ? idx[t * 3 + 1] * 3 : t * 9 + 3;
          const i2 = idx ? idx[t * 3 + 2] * 3 : t * 9 + 6;
          const nx0 = nrm[i0], ny0 = nrm[i0 + 1], nz0 = nrm[i0 + 2];
          const rxn = nx0 * cy + nz0 * sy;
          const rzn = -nx0 * sy + nz0 * cy;
          const ryn = ny0 * cp - rzn * sp;
          const rzn2 = ny0 * sp + rzn * cp;
          if (rzn2 <= -0.05) continue;

          const sx = [], syArr = [];
          let zSum = 0;
          const verts = [i0, i1, i2];
          for (let k = 0; k < 3; k++) {
            const vi = verts[k];
            const px = pos[vi], py = pos[vi + 1], pz = pos[vi + 2];
            const x1 = px * cy + pz * sy;
            const z1 = -px * sy + pz * cy;
            const y2 = py * cp - z1 * sp;
            const z2 = py * sp + z1 * cp;
            const denom = Math.max(0.2, dist - z2);
            sx.push(cx + (x1 * fov) / denom);
            syArr.push(cyScr - (y2 * fov) / denom);
            zSum += z2;
          }
          const light = Math.max(0.18, rxn * 0.45 + ryn * 0.65 + rzn2 * 0.62);
          const rim = Math.pow(1 - Math.max(0, rzn2), 2.2);
          visible.push({ z: zSum, sx, sy: syArr, light, rim, bc });
        }
      }

      visible.sort((a, b) => a.z - b.z);
      for (let i = 0; i < visible.length; i++) {
        const f = visible[i];
        ctx2d.beginPath();
        ctx2d.moveTo(f.sx[0], f.sy[0]);
        ctx2d.lineTo(f.sx[1], f.sy[1]);
        ctx2d.lineTo(f.sx[2], f.sy[2]);
        ctx2d.closePath();

        if (state.renderMode === "wire") {
          ctx2d.strokeStyle = `rgba(0, 229, 255, ${(0.25 + f.light * 0.65).toFixed(2)})`;
          ctx2d.lineWidth = 0.8;
          ctx2d.stroke();
        } else if (state.renderMode === "tron") {
          const r = Math.min(255, Math.round(12 + f.rim * 50));
          const g = Math.min(255, Math.round(45 + f.light * 70 + f.rim * 180));
          const b = Math.min(255, Math.round(85 + f.light * 90 + f.rim * 170));
          ctx2d.fillStyle = `rgb(${r},${g},${b})`;
          ctx2d.fill();
          ctx2d.strokeStyle = "rgba(0, 229, 255, 0.22)";
          ctx2d.lineWidth = 0.5;
          ctx2d.stroke();
        } else {
          const r = Math.min(255, Math.round(f.bc[0] * 255 * f.light + f.rim * 30));
          const g = Math.min(255, Math.round(f.bc[1] * 255 * f.light + f.rim * 140));
          const b = Math.min(255, Math.round(f.bc[2] * 255 * f.light + f.rim * 180));
          ctx2d.fillStyle = `rgb(${r},${g},${b})`;
          ctx2d.fill();
        }
      }
    }

    async function loadModel(key) {
      const cfg = VIEWER_MODELS[key];
      if (!cfg) return;
      state.modelKey = key;
      state.yaw = cfg.defaultYaw;
      state.pitch = cfg.defaultPitch;
      state.zoom = cfg.defaultZoom;

      if (statusEl) statusEl.textContent = `Loading ${cfg.url.split("/").pop()}…`;

      try {
        let mesh = state.cache[key];
        if (!mesh) {
          const res = await fetch(cfg.url);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const buf = await res.arrayBuffer();
          mesh = cfg.format === "glb"
            ? await parseBinaryGLB(buf)
            : parseBinarySTL(buf, cfg.baseColor);
          state.cache[key] = mesh;
        }
        state.mesh = mesh;
        if (gl) ensureMeshGLBuffers(mesh);
        state.dirty = true;

        const engineTag = gl
          ? (cfg.format === "glb" ? "WebGL Textured PBR" : "WebGL Hardware Phong")
          : "Canvas 2D Engine";
        if (statusEl) statusEl.textContent = `LIVE 3D // ${engineTag} · ${mesh.triCount.toLocaleString()} Tris`;
        if (statsPill) statsPill.textContent = cfg.label;
      } catch (err) {
        if (statusEl) statusEl.textContent = `3D Load Error: ${err.message}`;
      }
    }

    // Pointer orbit & wheel zoom controls
    let dragging = false;
    let lastX = 0, lastY = 0;

    stage.addEventListener("pointerdown", (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      stage.setPointerCapture(e.pointerId);
    });

    stage.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      state.yaw += dx * 0.009;
      state.pitch = Math.max(-1.35, Math.min(1.35, state.pitch + dy * 0.008));
      state.dirty = true;
    });

    const stopDrag = () => { dragging = false; };
    stage.addEventListener("pointerup", stopDrag);
    stage.addEventListener("pointercancel", stopDrag);

    stage.addEventListener("wheel", (e) => {
      e.preventDefault();
      state.zoom = Math.max(1.25, Math.min(5.2, state.zoom + Math.sign(e.deltaY) * 0.18));
      state.dirty = true;
    }, { passive: false });

    modelBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.stlModel;
        modelBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        loadModel(key);
      });
    });

    modeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.renderMode = btn.dataset.renderMode;
        modeBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        state.dirty = true;
      });
    });

    if (toggleOrbitBtn) {
      toggleOrbitBtn.addEventListener("click", () => {
        state.autoOrbit = !state.autoOrbit;
        toggleOrbitBtn.classList.toggle("active", state.autoOrbit);
        toggleOrbitBtn.setAttribute("aria-pressed", String(state.autoOrbit));
        toggleOrbitBtn.textContent = state.autoOrbit ? "Auto-Orbit: ON" : "Auto-Orbit: OFF";
      });
    }

    if (resetCamBtn) {
      resetCamBtn.addEventListener("click", () => {
        const cfg = VIEWER_MODELS[state.modelKey];
        state.yaw = cfg.defaultYaw;
        state.pitch = cfg.defaultPitch;
        state.zoom = cfg.defaultZoom;
        state.dirty = true;
      });
    }

    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();
    loadModel(initialModelKey);

    function tick() {
      resizeCanvas();
      if (state.mesh && (state.dirty || (state.autoOrbit && !dragging))) {
        if (state.autoOrbit && !dragging) {
          state.yaw += 0.0065;
        }
        if (gl) {
          renderWebGL();
        } else {
          renderCanvas2DFallback();
        }
        state.dirty = false;
      }
      window.requestAnimationFrame(tick);
    }

    window.requestAnimationFrame(tick);
  }

  /* ------------------------------------------------------------------------
     Bootstrap All Interactive Modules
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", () => {
    initFaceCompare();
    initGalleryAndLightbox();
    initTabsAndCopy();
    initSTLViewer();
  });
})();
