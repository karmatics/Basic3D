/**
 * Basic3d — Canonical Luno 3D Starter Template (Fork Me!)
 * ---------------------------------------------------------------------------
 * Core helpers (DomBasics, UITools, ThreeJSLoader, ModelLoader, Simple3dShapes)
 * are loaded from /Library/ via luno.json "library": [...].
 *
 * Optional Library/ Lego Modules you can enable by adding to luno.json "library":
 *   // "JogShuttleWheel.js",      // Tactile 2D/3D rotary encoder dial
 *   // "AccuDrawManipulator.js", // SmartPlane / AxisGesture / Dial3D / ScaleHandles3D
 *   // "CadModules.js",          // Drop-in accuCad drawing commands & snapping slices
 *   // "MaterialStudio3D.js",    // Live material/color/roughness snapshot & tinting
 *   // "SupportSurface3D.js",    // Table/wall/floor placement & soft-gravity stacking
 *   // "PlaneDrag3D.js",         // View-aligned 3D drag math
 *   // "TentativeSnap3D.js",     // LMB+RMB tentative vertex/center/edge snapping
 *   // "SelectionOutlineFX.js",  // Selection glow & bounding highlights
 *   // "SceneObjectInteractor.js"// Unified pick/hover/drag/context-bar interactor
 *   // "CameraViewTools.js",     // Smooth camera fly-to & framing presets
 *   // "DictationWidget.js",     // Voice commands & speech overlay
 */

class Basic3d {
  getThemeColors() {
    const THREE = this.app.THREE;
    return [
      new THREE.Color(0xff0000), // Red
      new THREE.Color(0x00ff00), // Green
      new THREE.Color(0x0044ff), // Blue
      new THREE.Color(0xffff00), // Yellow
      // new THREE.Color(0x00ffff), // Cyan
      // new THREE.Color(0xff00ff), // Magenta
      // new THREE.Color(0xff8800), // Orange
      new THREE.Color(0x8800ff), // Purple
      // new THREE.Color(0xff1493), // Pink
      //  new THREE.Color(0xccff00), // Lime
      //new THREE.Color(0x008080), // Teal
      //new THREE.Color(0x8b4513), // Brown
      //new THREE.Color(0x808080), // Gray
      //new THREE.Color(0x000080), // Navy
    ];
  }

  constructor() {
      this.app = null;
      this.meshes = [];
      this.grid = null;
      this.thickLine = null;
      this.raycastingEnabled = true;
      this._userHoverEnabled = true;
      this.intersected = null;
      this.loadedModel = null;
      this.isShiftDown = false;
      this.paintedObjectsThisStroke = new Set();
      this._accuDrawSlice = null;
      this._cadToolsLoaded = false;
      this._activeCadTool = 'orbit';
      this._accuDrawUiVisible = false;
    }
  _buildPrimitives() {
    const result = Simple3dShapes.buildPrimitives(this.app, this.app.scene);
    this.meshes.push(...result.meshes);
    this.grid = result.grid;
    this._assignColorsRandomly();
  }

  _assignColorsRandomly() {
    const colors = this.getThemeColors();
    const shuffled = [...colors].sort(() => Math.random() - 0.5);

    this.meshes.forEach((m, i) => {
      if (m.userData.locked !== true) {
        m.material.color.copy(shuffled[i % shuffled.length]);
      }
    });

    if (this.thickLine && this.thickLine.userData.locked !== true) {
      const randomColor = colors[Math.floor(Math.random() * colors.length)];
      this.thickLine.material.color.copy(randomColor);
    }
  }

  _setupUI() {
      if (this.env && this.env.hideUi) {
        return;
      }

      const feedback = makeElement(
        'div',
        { style: { marginTop: '6px', fontSize: '11px', color: '#888', fontFamily: 'monospace' } },
        'Ready.'
      );

      const btn = makeElement(
        'button',
        {
          style: {
            display: 'block',
            margin: '0 auto',
            width: '100%',
            padding: '5px',
            cursor: 'pointer'
          },
        },
        'Randomize Colors'
      );
      btn.onclick = () => {
        this._assignColorsRandomly();
        feedback.textContent =
          'Colors updated at ' + new Date().toLocaleTimeString();
      };

      const gridChk = makeElement('input', {
        type: 'checkbox',
        id: 'gridToggle',
        checked: true,
      });
      const gridLbl = makeElement(
        'label',
        { htmlFor: 'gridToggle', style: { marginLeft: '4px', fontSize: '11.5px', cursor: 'pointer' } },
        'Show grid'
      );
      gridChk.onchange = () => {
        if (this.grid) this.grid.visible = gridChk.checked;
        feedback.textContent = gridChk.checked ? 'Grid ON' : 'Grid OFF';
      };
      const gridDiv = makeElement(
        'div',
        { style: { marginTop: '6px', display: 'flex', alignItems: 'center' } },
        [gridChk, gridLbl]
      );

      const thickLineChk = makeElement('input', {
        type: 'checkbox',
        id: 'thickLineToggle',
        checked: true,
      });
      const thickLineLbl = makeElement(
        'label',
        { htmlFor: 'thickLineToggle', style: { marginLeft: '4px', fontSize: '11.5px', cursor: 'pointer' } },
        'Show thick line'
      );
      thickLineChk.onchange = () => {
        if (this.thickLine) {
          this.thickLine.visible = thickLineChk.checked;
          feedback.textContent = thickLineChk.checked
            ? 'Thick line ON'
            : 'Thick line OFF';
        }
      };
      const thickLineDiv = makeElement(
        'div',
        { style: { marginTop: '4px', display: 'flex', alignItems: 'center' } },
        [thickLineChk, thickLineLbl]
      );

      const raycastChk = makeElement('input', {
        type: 'checkbox',
        id: 'raycastToggle',
        checked: true,
      });
      const raycastLbl = makeElement(
        'label',
        { htmlFor: 'raycastToggle', style: { marginLeft: '4px', fontSize: '11.5px', cursor: 'pointer' } },
        'Enable hover'
      );
      raycastChk.onchange = () => {
        this._userHoverEnabled = raycastChk.checked;
        this.raycastingEnabled = raycastChk.checked && (!this._cadToolsLoaded || this._activeCadTool === 'orbit');
        feedback.textContent = this.raycastingEnabled ? 'Hover ON' : 'Hover OFF';
        if (!this.raycastingEnabled && this.intersected) {
          this._unhighlight(this.intersected);
          this.intersected = null;
        }
      };
      const raycastDiv = makeElement(
        'div',
        { style: { marginTop: '4px', display: 'flex', alignItems: 'center' } },
        [raycastChk, raycastLbl]
      );

      const deltaReadout = makeElement('div', {
        style: {
          marginTop: '4px',
          padding: '4px 6px',
          background: '#11161f',
          border: '1px solid #263042',
          borderRadius: '4px',
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#00f2fe',
          textAlign: 'center',
          display: 'none'
        }
      }, 'DX: 0.00  DY: 0.00');

      const btnStyle = { padding: '2px 5px', fontSize: '10px', cursor: 'pointer', fontFamily: 'monospace' };

      const btnKeys = makeElement('button', {
        style: { ...btnStyle, color: '#10b981' },
        title: 'Toggle cooperative keyboard shortcuts for this viewport',
        onclick: () => {
          if (!this._accuDrawSlice) return;
          const next = !this._accuDrawSlice.isKeyboardEnabled();
          this._accuDrawSlice.setKeyboardEnabled(next);
          btnKeys.textContent = next ? '⌨️ Keys:ON' : '⌨️ Keys:OFF';
          btnKeys.style.color = next ? '#10b981' : '#888';
          feedback.textContent = next ? 'Keyboard shortcuts ON (hover/click canvas)' : 'Keyboard shortcuts OFF (yielded)';
        }
      }, '⌨️ Keys:ON');

      const btnHud = makeElement('button', {
        style: btnStyle,
        title: 'Toggle floating AccuDraw coordinate box',
        onclick: () => {
          if (!this._accuDrawSlice) return;
          this._accuDrawUiVisible = !this._accuDrawUiVisible;
          this._accuDrawSlice.setUiVisible(this._accuDrawUiVisible);
          btnHud.style.color = this._accuDrawUiVisible ? '#00f2fe' : '';
        }
      }, 'HUD');

      const touchTray = makeElement('div', {
        style: { display: 'none', marginTop: '4px', padding: '6px', background: '#0e131d', border: '1px solid #263042', borderRadius: '5px' }
      });

      const btnPhone = makeElement('button', {
        style: btnStyle,
        title: 'Load wireless mobile TouchController slice',
        onclick: async () => {
          if (!this._accuDrawSlice) return;
          const showing = touchTray.style.display !== 'none';
          if (showing) {
            touchTray.style.display = 'none';
            return;
          }
          btnPhone.textContent = '⏳';
          try {
            await this._accuDrawSlice.loadTouchController(touchTray);
            touchTray.style.display = 'block';
            btnPhone.textContent = '📱';
            feedback.textContent = 'TouchController P2P slice ready!';
          } catch (err) {
            btnPhone.textContent = '📱';
            feedback.textContent = 'Touch note: ' + err.message;
          }
        }
      }, '📱');

      const accuStrip = makeElement('div', {
        style: { display: 'none', flexDirection: 'column', gap: '4px', marginTop: '5px' }
      }, [
        makeElement('div', { style: { display: 'flex', justifyContent: 'center', gap: '3px', flexWrap: 'wrap' } }, [
          makeElement('button', { style: btnStyle, onclick: () => { this._accuDrawSlice?.setPlane('top'); feedback.textContent = 'Plane: Top'; } }, 'T'),
          makeElement('button', { style: btnStyle, onclick: () => { this._accuDrawSlice?.setPlane('front'); feedback.textContent = 'Plane: Front'; } }, 'F'),
          makeElement('button', { style: btnStyle, onclick: () => { this._accuDrawSlice?.setPlane('side'); feedback.textContent = 'Plane: Side'; } }, 'S'),
          makeElement('button', { style: btnStyle, onclick: () => { this._accuDrawSlice?.setPlane('view'); feedback.textContent = 'Plane: View'; } }, 'V'),
          makeElement('button', { style: btnStyle, onclick: () => { this._accuDrawSlice?.logic?.switchMode(); feedback.textContent = 'Mode: ' + (this._accuDrawSlice?.logic?.mode || 'toggled'); } }, 'Space')
        ]),
        makeElement('div', { style: { display: 'flex', justifyContent: 'center', gap: '3px', flexWrap: 'wrap' } }, [
          makeElement('button', { style: btnStyle, title: 'Smart Lock [L]', onclick: () => { this._accuDrawSlice?.logic?.handleSmartLock(); feedback.textContent = 'Smart Lock toggled'; } }, 'L'),
          makeElement('button', { style: btnStyle, title: 'Set Origin [G]', onclick: () => { const pt = this._accuDrawSlice?.adapter?.getLastWorldPoint(); if (pt) { this._accuDrawSlice.setOrigin(pt); feedback.textContent = 'Origin moved'; } } }, 'G'),
          btnHud,
          btnKeys,
          btnPhone,
          makeElement('button', { style: btnStyle, title: 'Shortcuts [?]', onclick: () => { if (typeof SmartDrawKeys !== 'undefined' && this._accuDrawSlice) SmartDrawKeys.showHelpDialog(this._accuDrawSlice.adapter, this._accuDrawSlice.adapter.keyScope); } }, '?')
        ]),
        deltaReadout,
        touchTray
      ]);

      const toolsStrip = makeElement('div', {
        style: { display: 'none', flexDirection: 'column', gap: '5px', marginTop: '6px', padding: '6px', background: '#141923', border: '1px solid #2b3545', borderRadius: '5px' }
      });

      const toolButtonsMap = {};
      const toolDefs = [
        { id: 'orbit', label: '🖱️ Orbit' },
        { id: 'rectangle', label: 'Rect' },
        { id: 'path', label: 'Path' },
        { id: 'curve', label: 'Curve' },
        { id: 'circle', label: 'Circle' },
        { id: 'arc', label: 'Arc' },
        { id: 'capsule', label: 'Capsule' },
        { id: 'move', label: 'Move' },
        { id: 'rotate', label: 'Rotate' },
        { id: 'scale', label: 'Scale' },
        { id: 'delete', label: 'Delete' }
      ];

      const navModeSelect = makeElement('select', {
        style: {
          width: '100%',
          background: '#0d1117',
          color: '#38bdf8',
          border: '1px solid #30363d',
          borderRadius: '3px',
          padding: '3px 4px',
          fontSize: '10px',
          fontFamily: 'monospace'
        },
        title: 'Choose how camera orbit/pan behaves while drawing',
        onchange: (e) => {
          const m = e.target.value;
          this._accuDrawSlice?.setViewMode(m);
          if (m === 'smart-drag') feedback.textContent = 'Nav: Click=Draw, Drag=Orbit, R-Drag=Pan';
          else if (m === 'middle-right') feedback.textContent = 'Nav: R-Drag=Orbit, Mid-Drag=Pan';
          else feedback.textContent = 'Nav: Alt+Drag=Orbit, Shift+Drag=Pan';
        }
      }, [
        makeElement('option', { value: 'smart-drag', selected: true }, 'Nav: Click=Draw | L-Drag=Orbit'),
        makeElement('option', { value: 'middle-right' }, 'Nav: R-Drag=Orbit | Mid=Pan'),
        makeElement('option', { value: 'modifiers' }, 'Nav: Alt+Drag=Orbit | Shift=Pan')
      ]);

      const selectTool = async (toolId) => {
        if (toolId !== 'orbit') {
          const ok = await ensureAccuDrawLoaded();
          if (!ok || !this._accuDrawSlice) return;
        }
        this._activeCadTool = toolId;
        if (this._accuDrawSlice) {
          await this._accuDrawSlice.setTool(toolId);
        }
        this.raycastingEnabled = this._userHoverEnabled && (toolId === 'orbit');
        if (!this.raycastingEnabled && this.intersected) {
          this._unhighlight(this.intersected);
          this.intersected = null;
        }
        Object.entries(toolButtonsMap).forEach(([k, b]) => {
          const active = k === toolId;
          b.style.background = active ? '#00f2fe' : '#1f2937';
          b.style.color = active ? '#050811' : '#e2e8f0';
          b.style.fontWeight = active ? 'bold' : 'normal';
        });
        if (toolId === 'orbit') {
          feedback.textContent = 'Orbit Mode (left-drag rotates view)';
        } else {
          const m = this._accuDrawSlice?.getViewMode() || 'smart-drag';
          feedback.textContent = m === 'smart-drag'
            ? `Tool: ${toolId} (Click=Draw, Drag=Orbit, L+R=Snap)`
            : `Tool: ${toolId} (L+R=Snap, R-Click=Reset)`;
        }
      };

      const toolGrid = makeElement('div', {
        style: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '3px' }
      });
      toolDefs.forEach((t) => {
        const b = makeElement('button', {
          style: { padding: '3px 4px', fontSize: '10px', cursor: 'pointer', borderRadius: '3px', border: '1px solid #374151', background: '#1f2937', color: '#e2e8f0', fontFamily: 'monospace' },
          onclick: () => selectTool(t.id)
        }, t.label);
        toolButtonsMap[t.id] = b;
        toolGrid.appendChild(b);
      });
      const btnLoadAllTools = makeElement('button', {
        style: { padding: '3px 4px', fontSize: '10px', cursor: 'pointer', borderRadius: '3px', border: '1px solid #38bdf866', background: '#0e1a2b', color: '#38bdf8', fontFamily: 'monospace' },
        title: 'Preload all 10 CAD tools now',
        onclick: async () => {
          btnLoadAllTools.textContent = '⏳';
          const ok = await ensureAccuDrawLoaded();
          if (ok && this._accuDrawSlice) {
            await this._accuDrawSlice.loadTools({ initialTool: this._activeCadTool === 'orbit' ? 'rectangle' : this._activeCadTool });
            btnLoadAllTools.textContent = '✓ All';
            feedback.textContent = 'All 10 CAD tools loaded.';
          }
        }
      }, '+ All');
      toolGrid.appendChild(btnLoadAllTools);

      toolsStrip.appendChild(toolGrid);
      toolsStrip.appendChild(navModeSelect);

      const colorInput = makeElement('input', {
        type: 'color',
        value: '#00f2fe',
        style: { width: '28px', height: '20px', border: 'none', padding: 0, background: 'transparent', cursor: 'pointer' },
        oninput: (e) => { this._accuDrawSlice?.setColor(e.target.value); }
      });
      const widthInput = makeElement('input', {
        type: 'range',
        min: 1,
        max: 10,
        value: 3,
        style: { width: '75px', cursor: 'pointer' },
        oninput: (e) => { this._accuDrawSlice?.setLineWidth(Number(e.target.value)); }
      });
      const clearBtn = makeElement('button', {
        style: { padding: '2px 6px', fontSize: '10px', cursor: 'pointer', color: '#ff7b72', background: '#2a1215', border: '1px solid #da363366', borderRadius: '3px' },
        onclick: () => {
          this._accuDrawSlice?.clearElements();
          feedback.textContent = 'Cleared drawn CAD elements.';
        }
      }, 'Clear');

      toolsStrip.appendChild(makeElement('div', {
        style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px', marginTop: '2px' }
      }, [colorInput, widthInput, clearBtn]));

      const ensureAccuDrawLoaded = async () => {
        if (this._accuDrawSlice) return true;
        btnAccuDraw.textContent = '⏳ Loading...';
        try {
          const extraContainers = this.controlsDialog?.element
            ? [this.controlsDialog.element]
            : (this._inlineControlsEl ? [this._inlineControlsEl] : []);
          this._accuDrawSlice = await this.app.loadAccuDraw({
            size: 0.9,
            center: [0, 0.02, 0],
            showUi: false,
            keyboard: this.env?.keyboard !== false,
            snapping: true,
            viewMode: this.env?.viewMode || navModeSelect.value || 'smart-drag',
            wheelZoomMode: (this.env && (this.env.inlineUi || this.env.uiContainer)) ? 'when-focused' : 'always',
            keyboardContainer: this.rootElement,
            extraContainers,
            onToolChange: (cmd) => {
              if (!cmd) return;
              const match = Object.keys(this._accuDrawSlice?.adapter?.commands || {}).find(k => this._accuDrawSlice.adapter.commands[k] === cmd);
              if (match && toolButtonsMap[match]) {
                this._activeCadTool = match;
                Object.entries(toolButtonsMap).forEach(([k, b]) => {
                  const active = k === match;
                  b.style.background = active ? '#00f2fe' : '#1f2937';
                  b.style.color = active ? '#050811' : '#e2e8f0';
                });
              }
            },
            onMotion: (delta, logic) => {
              if (!delta) return;
              const locks = [];
              if (logic.isLocked?.x) locks.push('X');
              if (logic.isLocked?.y) locks.push('Y');
              if (logic.isLocked?.z) locks.push('Z');
              const lockTag = locks.length ? ` [${locks.join('+')}]` : '';
              if (logic.inputActive) {
                deltaReadout.textContent = `${logic.currentAxis.toUpperCase()}: "${logic.inputBuffer}"${lockTag}`;
              } else if (logic.mode === 'polar') {
                deltaReadout.textContent = `D:${delta.dist.toFixed(2)} ∠:${delta.angle.toFixed(1)}°${lockTag}`;
              } else {
                deltaReadout.textContent = `DX:${delta.x.toFixed(2)} DY:${delta.y.toFixed(2)}${lockTag}`;
              }
            },
            onKeyboardFocusChange: (focused) => {
              deltaReadout.style.borderColor = focused ? '#00f2fe' : '#263042';
              if (typeof this.env?.onKeyboardFocusChange === 'function') {
                this.env.onKeyboardFocusChange(Boolean(focused));
              }
            }
          });
          accuStrip.style.display = 'flex';
          deltaReadout.style.display = 'block';
          btnAccuDraw.textContent = '🧭 Unload AccuDraw';
          feedback.textContent = 'AccuDraw active (L+R snap, Q normal, G origin)!';
          if (typeof this.env?.onSliceStateChange === 'function') {
            this.env.onSliceStateChange({ accuDraw: true, tools: this._cadToolsLoaded });
          }
          return true;
        } catch (err) {
          btnAccuDraw.textContent = '🧭 Load AccuDraw';
          feedback.textContent = 'AccuDraw unavailable: ' + err.message;
          return false;
        }
      };

      this._ensureAccuDrawLoaded = ensureAccuDrawLoaded;
      this._selectCadTool = selectTool;

      const btnAccuDraw = makeElement('button', {
        style: {
          display: 'block',
          margin: '6px auto 0',
          width: '100%',
          padding: '4px 6px',
          fontSize: '11px',
          cursor: 'pointer'
        },
        onclick: async () => {
          if (this._accuDrawSlice) {
            this._accuDrawSlice.destroy();
            this._accuDrawSlice = null;
            this._cadToolsLoaded = false;
            this._activeCadTool = 'orbit';
            this._accuDrawUiVisible = false;
            this.raycastingEnabled = this._userHoverEnabled;
            accuStrip.style.display = 'none';
            deltaReadout.style.display = 'none';
            toolsStrip.style.display = 'none';
            touchTray.style.display = 'none';
            touchTray.innerHTML = '';
            btnAccuDraw.textContent = '🧭 Load AccuDraw';
            btnTools.textContent = '🛠️ CAD Tools';
            feedback.textContent = 'AccuDraw unloaded.';
            if (typeof this.env?.onSliceStateChange === 'function') {
              this.env.onSliceStateChange({ accuDraw: false, tools: false });
            }
            return;
          }
          await ensureAccuDrawLoaded();
        }
      }, '🧭 Load AccuDraw');

      const btnTools = makeElement('button', {
        style: {
          display: 'block',
          margin: '5px auto 0',
          width: '100%',
          padding: '4px 6px',
          fontSize: '11px',
          cursor: 'pointer'
        },
        onclick: async () => {
          if (this._cadToolsLoaded) {
            const showing = toolsStrip.style.display !== 'none';
            toolsStrip.style.display = showing ? 'none' : 'flex';
            if (showing) {
              await selectTool('orbit');
              btnTools.textContent = '🛠️ Show CAD Tools';
            } else {
              await selectTool(this._activeCadTool === 'orbit' ? 'rectangle' : this._activeCadTool);
              btnTools.textContent = '🛠️ Hide CAD Tools';
            }
            return;
          }
          this._cadToolsLoaded = true;
          toolsStrip.style.display = 'flex';
          btnTools.textContent = '🛠️ Hide CAD Tools';
          await selectTool('rectangle');
          if (typeof this.env?.onSliceStateChange === 'function') {
            this.env.onSliceStateChange({ accuDraw: Boolean(this._accuDrawSlice), tools: true });
          }
        }
      }, '🛠️ CAD Tools (Lazy)');

      const dropZone = makeElement(
        'div',
        {
          id: 'drop-zone',
          style: {
            border: '2px dashed #555',
            borderRadius: '5px',
            padding: '8px',
            textAlign: 'center',
            marginTop: '8px',
            color: '#888',
            fontSize: '11px',
          },
        },
        'Drop .glb file here'
      );

      dropZone.ondragover = (event) => {
        event.preventDefault();
        dropZone.style.backgroundColor = '#444';
        dropZone.style.borderColor = '#888';
      };
      dropZone.ondragleave = () => {
        dropZone.style.backgroundColor = 'transparent';
        dropZone.style.borderColor = '#555';
      };
      dropZone.ondrop = (event) => {
        event.preventDefault();
        dropZone.style.backgroundColor = 'transparent';
        dropZone.style.borderColor = '#555';
        const file = event.dataTransfer.files[0];
        if (file && file.name.toLowerCase().endsWith('.glb')) {
          this._loadGLB(file, feedback);
        } else {
          feedback.textContent = 'Please drop a .glb file.';
        }
      };

      const content = makeElement('div', {}, [
        btn,
        gridDiv,
        thickLineDiv,
        raycastDiv,
        btnAccuDraw,
        accuStrip,
        btnTools,
        toolsStrip,
        dropZone,
        feedback,
      ]);

      if (this.env && (this.env.inlineUi || this.env.uiContainer)) {
        const host = this.env.uiContainer || this.rootElement;
        const panel = makeElement('div', {
          style: {
            position: this.env.uiContainer ? 'relative' : 'absolute',
            top: this.env.uiContainer ? 'auto' : '10px',
            left: this.env.uiContainer ? 'auto' : '10px',
            width: this.env.uiContainer ? '100%' : '225px',
            maxHeight: this.env.uiContainer ? 'none' : 'calc(100% - 20px)',
            overflowY: 'auto',
            background: 'rgba(15, 20, 28, 0.94)',
            border: this.env.uiContainer ? 'none' : '1px solid #30363d',
            borderRadius: '8px',
            padding: '10px',
            zIndex: 20,
            color: '#c9d1d9',
            fontSize: '12px',
            boxSizing: 'border-box'
          }
        }, [content]);
        host.appendChild(panel);
        this._inlineControlsEl = panel;
      } else {
        this.controlsDialog = UITools.makeDialog({
          env: this.env,
          title: 'Controls',
          contentElement: content,
          size: [236, 'auto'],
          position: [20, 40],
          onGeometryChange: (boxInstance, geometry) => {
            if (geometry && geometry.inner) {
              feedback.textContent =
                'size … ' +
                geometry.inner.width.toFixed(0) +
                ' × ' +
                geometry.inner.height.toFixed(0);
            }
          },
        });
      }
    }
  _buildThickLine() {
    const { Line2, LineGeometry, LineMaterial } = this.app.modules;
    if (!Line2 || !LineGeometry || !LineMaterial) {
      console.warn('Thick lines modules not loaded. Cannot build thick line.');
      return;
    }

    const points = [];
    const radius = 0.8;
    const y = 0.56;
    const segments = 64;

    for (let i = 0; i <= segments; i++) {
      const theta = (i / segments) * Math.PI * 2;
      points.push(radius * Math.cos(theta), y, radius * Math.sin(theta));
    }

    const geometry = new LineGeometry();
    geometry.setPositions(points);

    const material = new LineMaterial({
      color: 0xffaa00,
      linewidth: 5,
    });

    const line = new Line2(geometry, material);
    line.computeLineDistances();
    line.scale.set(1, 1, 1);
    line.userData.locked = false;
    this.app.scene.add(line);
    this.thickLine = line;

    const { clientWidth, clientHeight } = this.app.renderer.domElement;
    material.resolution.set(clientWidth, clientHeight);

    const chk = document.getElementById('thickLineToggle');
    if (chk) {
      this.thickLine.visible = chk.checked;
    }

    this._assignColorsRandomly();
  }

  _setupRaycasting() {
    if (!this.app.raycaster) return;

    const THREE = this.app.THREE;
    this.pointer = new THREE.Vector2();
    this.intersected = null;

    const onPointerMove = (event) => {
      if (!this.raycastingEnabled) return;
      const rect = this.app.renderer.domElement.getBoundingClientRect();
      this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    };

    this.app.renderer.domElement.addEventListener('pointermove', onPointerMove);

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Shift' && !this.isShiftDown) {
        this.isShiftDown = true;
        this.paintedObjectsThisStroke.clear();
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === 'Shift') this.isShiftDown = false;
    });

    const originalOnUpdate = this.app.onUpdateCallback;
    this.app.onUpdateCallback = () => {
      if (originalOnUpdate) originalOnUpdate();
      this._updateRaycasting();
    };
  }

  _updateRaycasting() {
      if (this._cadToolsLoaded && this._activeCadTool !== 'orbit') {
        if (this.intersected) {
          this._unhighlight(this.intersected);
          this.intersected = null;
        }
        return;
      }

      if (!this.app.raycaster || !this.raycastingEnabled) {
        if (this.intersected) {
          this._unhighlight(this.intersected);
          this.intersected = null;
        }
        return;
      }

      this.app.raycaster.setFromCamera(this.pointer, this.app.camera);
      if (this.thickLine) this.app.raycaster.params.Line.threshold = 0.02;

      const objectsToTest = this.thickLine
        ? [...this.meshes, this.thickLine]
        : this.meshes;
      const intersects = this.app.raycaster.intersectObjects(
        objectsToTest.filter((o) => o && o.visible),
        false
      );
      const newIntersect = intersects.length > 0 ? intersects[0] : null;

      if (this.isShiftDown) {
        if (this.intersected) {
          this._unhighlight(this.intersected);
          this.intersected = null;
        }

        if (
          newIntersect &&
          !this.paintedObjectsThisStroke.has(newIntersect.object)
        ) {
          this._applyPaintToObject(newIntersect);
          this.paintedObjectsThisStroke.add(newIntersect.object);
        }
        return;
      }

      const newIntersectedObject = newIntersect ? newIntersect.object : null;

      if (this.intersected !== newIntersectedObject) {
        this._unhighlight(this.intersected);
        this.intersected = newIntersectedObject;
        this._highlight(this.intersected);
      }
    }
  _loadGLB(file, feedbackElement) {
    ModelLoader.loadGLB(file, this.app, feedbackElement, (loadedModel) => {
      this._clearSceneGeometry();
      this.loadedModel = loadedModel;
      this.app.add(this.loadedModel);
      this.loadedModel.traverse((child) => {
        if (child.isMesh) {
          this.meshes.push(child);
        }
      });
    });
  }

  _clearSceneGeometry() {
    ModelLoader.clearSceneGeometry(this.app, this.meshes, this.loadedModel);
    this.loadedModel = null;
  }

  _generateSaturatedColor() {
    const THREE = this.app.THREE;
    const c = new THREE.Color(),
      v = [0, 1, Math.random()];
    v.sort(() => Math.random() - 0.5);
    return c.setRGB(v[0], v[1], v[2]), c;
  }

  _applyPaintToObject(intersect) {
    const THREE = this.app.THREE;
    const object = intersect.object;
    if (!object) return;

    object.userData.locked = true;

    if (object.isLine2) {
      const colors = this.getThemeColors();
      const randomColor = colors[Math.floor(Math.random() * colors.length)];
      object.material.color.copy(randomColor);
      return;
    }

    if (object.isMesh) {
      const newMaterial = new THREE.MeshPhysicalMaterial({});
      newMaterial.color.set(this._generateSaturatedColor());

      if (Math.random() > 0.4) {
        newMaterial.metalness = Math.random();
        newMaterial.roughness = Math.random() * 0.4;
        newMaterial.clearcoat = Math.random() > 0.5 ? Math.random() : 0.0;
        newMaterial.clearcoatRoughness = Math.random() * 0.3;
      } else {
        newMaterial.metalness = 0.0;
        newMaterial.roughness = 0.9;
        newMaterial.clearcoat = 0.0;
      }

      if (Array.isArray(object.material)) {
        const materialIndex = intersect.face.materialIndex;
        if (materialIndex !== undefined) {
          const oldMaterial = object.material[materialIndex];
          if (oldMaterial.map) newMaterial.map = oldMaterial.map;

          const newMaterials = object.material.slice();
          newMaterials[materialIndex] = newMaterial;
          object.material = newMaterials;
          if (oldMaterial.dispose) oldMaterial.dispose();
        }
      } else {
        const oldMaterial = object.material;
        if (oldMaterial.map) newMaterial.map = oldMaterial.map;

        object.material = newMaterial;
        if (oldMaterial.dispose) oldMaterial.dispose();
      }
    }
  }

  _highlight(object) {
    const THREE = this.app.THREE;
    if (!object) return;

    if (object.isMesh && object.material && object.material.emissive) {
      object.originalEmissive = object.material.emissive.getHex();
      object.material.emissive.setHex(0xff0000);
    } else if (object.isLine2) {
      object.originalColor = object.material.color.clone();
      object.material.color.lerp(new THREE.Color(0xffffff), 0.3);
    }
  }

  _unhighlight(object) {
    if (!object) return;

    if (
      object.isMesh &&
      object.material &&
      object.material.emissive &&
      object.originalEmissive !== undefined
    ) {
      object.material.emissive.setHex(object.originalEmissive);
    } else if (object.isLine2 && object.originalColor) {
      object.material.color.copy(object.originalColor);
    }
  }

  destroy() {
      this.destroyed = true;

      if (this._accuDrawSlice) {
        try { this._accuDrawSlice.destroy(); } catch (e) {}
        this._accuDrawSlice = null;
      }
      this._cadToolsLoaded = false;
      this._activeCadTool = 'orbit';

      if (this._inlineControlsEl && this._inlineControlsEl.parentElement) {
        this._inlineControlsEl.parentElement.removeChild(this._inlineControlsEl);
        this._inlineControlsEl = null;
      }

      if (Array.isArray(this.cleanupFns)) {
        for (const cleanup of this.cleanupFns.splice(0)) {
          try {
            cleanup();
          } catch (error) {}
        }
      }

      if (
        this.controlsDialog &&
        typeof this.controlsDialog.close === 'function'
      ) {
        try {
          this.controlsDialog.close();
        } catch (e) {}
        this.controlsDialog = null;
      }

      if (this.rootElement?.parentElement?._vibesAppResizeObserver) {
        try {
          this.rootElement.parentElement._vibesAppResizeObserver.disconnect();
          delete this.rootElement.parentElement._vibesAppResizeObserver;
        } catch (e) {}
      }

      if (this.app && typeof this.app.destroy === 'function') {
        try {
          this.app.destroy();
        } catch (error) {}
      }

      if (this.rootElement && this.rootElement.parentElement) {
        this.rootElement.parentElement.removeChild(this.rootElement);
      }

      this.rootElement = null;
      this.app = null;
      this.meshes = [];
      this.grid = null;
      this.thickLine = null;
      this.intersected = null;
      this.loadedModel = null;

      if (window.basic3d === this) {
        window.basic3d = null;
      }
    }

  async run(env) {
      if (this.rootElement) {
        this.destroy();
      }

      const params = (typeof window !== 'undefined' && window.location?.search)
        ? new URLSearchParams(window.location.search)
        : null;

      const mergedEnv = Object.assign({}, env || {});
      if (params) {
        if (params.get('inline') === '1') mergedEnv.inlineUi = true;
        if (params.get('hideUi') === '1') mergedEnv.hideUi = true;
        if (params.get('accudraw') === '1') mergedEnv.autoAccuDraw = true;
        if (params.get('tools') === '1') mergedEnv.autoTools = true;
        if (params.get('tool')) mergedEnv.autoTool = params.get('tool');
        if (params.get('viewMode')) mergedEnv.viewMode = params.get('viewMode');
        if (params.get('keys') === '0') mergedEnv.keyboard = false;
      }

      this.destroyed = false;
      this.cleanupFns = [];
      this.env = mergedEnv;

      if (!mergedEnv || !mergedEnv.container) {
        throw new Error("[Basic3d] run() requires an environment object with a valid container.");
      }

      const parentElement = mergedEnv.container;

      parentElement.style.position = 'relative';
      parentElement.style.width = '100%';
      parentElement.style.height = '100%';
      parentElement.style.margin = '0';
      parentElement.style.padding = '0';
      parentElement.style.overflow = 'hidden';
      parentElement.style.background = '#222';

      const canvasId = 'basic3d-canvas-' + Math.random().toString(36).slice(2);
      const canvasContainer = makeElement('div', {
        id: canvasId,
        tabIndex: 0,
        style: {
          position: 'absolute',
          top: '0',
          left: '0',
          right: '0',
          bottom: '0',
          overflow: 'hidden',
          background: '#222',
          outline: 'none'
        },
      });
      parentElement.appendChild(canvasContainer);
      this.rootElement = canvasContainer;

      if (
        !parentElement._vibesAppResizeObserver &&
        typeof ResizeObserver !== 'undefined'
      ) {
        const ro = new ResizeObserver((entries) => {
          for (const entry of entries) {
            if (typeof this.onResize === 'function') {
              this.onResize(entry.contentRect.width, entry.contentRect.height);
            }
          }
        });
        ro.observe(parentElement);
        parentElement._vibesAppResizeObserver = ro;
      }

      this.app = new ThreeJSLoader(canvasId, {
        cameraPos: { x: 0.8, y: 1.5, z: 2.2 },
        enableControls: true,
        useThickLines: true,
        useRaycaster: true,
        commonLoaders: true,
        hdrPath:
          'https://recursi.dev/thirdparty/three-js-r153/assets/textures/venice_sunset_1k.hdr',
      });

      await this.app.init(canvasContainer);

      if (this.app.scene) {
        this.app.scene.background = null;
      }

      const initialRect = parentElement.getBoundingClientRect();
      if (
        initialRect.width > 0 &&
        initialRect.height > 0 &&
        typeof this.onResize === 'function'
      ) {
        this.onResize(initialRect.width, initialRect.height);
      }

      const THREE = this.app.getTHREE ? this.app.getTHREE() : (this.app.THREE || window.THREE);
      this.pointer = new THREE.Vector2();

      this._buildPrimitives();
      this._setupUI();
      this._buildThickLine();
      this._setupRaycasting();

      if (mergedEnv && typeof mergedEnv.requestKeystrokeControl === 'function') {
        mergedEnv.requestKeystrokeControl((active) => {
          this.isKeystrokeCaptureActive = active;
          this.raycastingEnabled = active && this._userHoverEnabled && (!this._cadToolsLoaded || this._activeCadTool === 'orbit');
          if (this._accuDrawSlice) {
            this._accuDrawSlice.setKeyboardEnabled(active);
          }
        });
      } else {
        this.isKeystrokeCaptureActive = true;
      }

      // Support URL-requested or iframe host-requested Lego slice auto-boot
      if (mergedEnv.autoAccuDraw || mergedEnv.autoTools || mergedEnv.autoTool) {
        if (typeof this._ensureAccuDrawLoaded === 'function') {
          await this._ensureAccuDrawLoaded();
        } else {
          this._accuDrawSlice = await this.app.loadAccuDraw({
            size: 0.9,
            center: [0, 0.02, 0],
            showUi: false,
            keyboard: mergedEnv.keyboard !== false,
            snapping: true,
            viewMode: mergedEnv.viewMode || 'smart-drag',
            wheelZoomMode: mergedEnv.inlineUi ? 'when-focused' : 'always',
            keyboardContainer: this.rootElement
          });
        }
        if (this._accuDrawSlice) {
          if (mergedEnv.autoTools) {
            await this._accuDrawSlice.loadTools({ initialTool: mergedEnv.autoTool || 'rectangle' });
            this._cadToolsLoaded = true;
          } else if (mergedEnv.autoTool) {
            if (typeof this._selectCadTool === 'function') await this._selectCadTool(mergedEnv.autoTool);
            else await this._accuDrawSlice.loadTool(mergedEnv.autoTool, true);
            this._cadToolsLoaded = true;
          }
        }
      }

      const msgHandler = async (event) => {
        const d = event.data;
        if (!d || typeof d !== 'object' || typeof d.type !== 'string') return;
        if (!d.type.startsWith('basic3d:')) return;

        if (d.type === 'basic3d:loadAccuDraw') {
          if (!this._accuDrawSlice) {
            if (typeof this._ensureAccuDrawLoaded === 'function') await this._ensureAccuDrawLoaded();
            else this._accuDrawSlice = await this.app.loadAccuDraw(d.options || {});
          }
        } else if (d.type === 'basic3d:loadTool') {
          if (!this._accuDrawSlice && typeof this._ensureAccuDrawLoaded === 'function') await this._ensureAccuDrawLoaded();
          if (this._accuDrawSlice) await this._accuDrawSlice.loadTool(d.tool || 'rectangle', true);
        } else if (d.type === 'basic3d:setPlane') {
          this._accuDrawSlice?.setPlane(d.plane || 'top');
        } else if (d.type === 'basic3d:setViewMode') {
          this._accuDrawSlice?.setViewMode(d.mode || 'smart-drag');
        } else if (d.type === 'basic3d:setKeyboard') {
          this._accuDrawSlice?.setKeyboardEnabled(d.enabled !== false);
        }
      };
      window.addEventListener('message', msgHandler);
      this.cleanupFns.push(() => window.removeEventListener('message', msgHandler));

      window.threeApp = this.app;
      window.basic3d = this;

      return this;
    }
  onResize(width, height) {
    if (this.app && typeof this.app.resize === 'function') {
      this.app.resize(width, height);
    }
  }

  buildInto(THREE, parentObj, opts = {}) {
      const group = new THREE.Group();
      group.name = 'Basic3dRoot';
      if (opts.scale !== undefined) group.scale.setScalar(opts.scale);
      if (parentObj && group.parent !== parentObj) {
        parentObj.add(group);
      }
      this.rootGroup = group;
      this.app = opts.app || { THREE, scene: group };
      const result = Simple3dShapes.buildPrimitives(this.app, group);
      this.meshes.push(...result.meshes);
      if (result.grid && opts.includeGrid === false) {
        group.remove(result.grid);
        this.grid = null;
      } else {
        this.grid = result.grid;
      }
      this._assignColorsRandomly();
      group.userData.basic3dInstance = this;
      return group;
    }

  static buildWirePreview(THREE, opts = {}) {
      const scale = opts.scale !== undefined ? opts.scale : 1.0;
      const grp = new THREE.Group();
      grp.name = 'Basic3dWirePreview';
      grp.scale.setScalar(scale);

      const mat = new THREE.MeshBasicMaterial({ color: 0x34d399, wireframe: true, transparent: true, opacity: 0.7 });
      const S = 0.8;
      const r = 0.9;
      const items = [
        new THREE.Mesh(new THREE.BoxGeometry(S, S, S), mat),
        new THREE.Mesh(new THREE.SphereGeometry(S * 0.55, 12, 8), mat),
        new THREE.Mesh(new THREE.CylinderGeometry(S * 0.35, S * 0.35, S, 12), mat),
      ];
      items.forEach((m, i) => {
        const ang = i * ((2 * Math.PI) / 3);
        m.position.set(r * Math.cos(ang), S * 0.5, r * Math.sin(ang));
        grp.add(m);
      });
      return grp;
    }
}

globalThis.Basic3d = Basic3d;
window.Basic3d = Basic3d;
if (typeof module !== "undefined" && module.exports) module.exports = Basic3d;