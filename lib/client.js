window.__ModuleLoader__.load({
  id: 'dsh-pudding-pet',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const POS_KEY = 'pudding-pet.pos.v1';
    let appCtx = null;
    const SET_KEY = 'pudding-pet.settings.v1';
    const DEFAULT_SETTINGS = { link: true, size: 1, lines: true, notify: true, sound: false };

    function readSettings() {
      try {
        const raw = window.localStorage.getItem(SET_KEY);
        if (!raw) return { ...DEFAULT_SETTINGS };
        const v = JSON.parse(raw);
        return {
          link: typeof v.link === 'boolean' ? v.link : true,
          size: typeof v.size === 'number' && v.size > 0 ? v.size : 1,
          lines: typeof v.lines === 'boolean' ? v.lines : true,
          notify: typeof v.notify === 'boolean' ? v.notify : true,
          sound: typeof v.sound === 'boolean' ? v.sound : false,
        };
      } catch (e) { return { ...DEFAULT_SETTINGS }; }
    }

    function saveSettings(s) {
      try { window.localStorage.setItem(SET_KEY, JSON.stringify(s)); } catch (e) { /* 存不了就算了 */ }
    }

    // 会话运行状态总线：由 composer.dock 里的探针写入，桌宠订阅
    const petBus = {
      state: 'idle',
      listeners: new Set(),
      set(next) {
        if (this.state === next) return;
        this.state = next;
        this.listeners.forEach((fn) => fn(next));
      },
      subscribe(fn) {
        this.listeners.add(fn);
        fn(this.state);
        return () => this.listeners.delete(fn);
      },
    };

    // 全会话状态表快照（供任务清单用）
    const sessionBus = {
      list: [],
      set(next) {
        this.list = next || [];
      },
    };

    // 不可见探针：挂在 composer 链上，只读 session.running / pendingInteraction，返回 null 让默认 composer 继续渲染
    function SessionProbe(props) {
      const session = props && props.session;
      const running = !!(session && session.running);
      const waiting = !!(props && props.pendingInteraction);
      React.useEffect(() => {
        petBus.set(waiting ? 'wait' : running ? 'think' : 'idle');
      }, [running, waiting]);
      return null;
    }

    const CSS = [
      '.pudding-pet{position:fixed;right:24px;bottom:120px;width:104px;height:132px;z-index:60;',
      'cursor:grab;pointer-events:auto;display:flex;align-items:flex-end;justify-content:center;touch-action:none;',
      'user-select:none;-webkit-user-select:none;',
      'filter:drop-shadow(0 10px 18px rgba(74,59,50,.18));transition:transform .2s ease;',
      'transform:scale(var(--pet-scale,1));transform-origin:var(--pet-origin,right bottom)}',
      '.pudding-pet[data-dragging="1"]{cursor:grabbing;transition:none}',
      '.pudding-pet:hover{transform:scale(var(--pet-scale,1)) translateY(-3px)}',
      '.pudding-pet[data-dragging="1"]:hover{transform:scale(var(--pet-scale,1))}',
      '.pudding-pet svg{width:100%;height:100%;overflow:visible;transform-origin:50% 86%;',
      'animation:pudding-breathe 4.2s ease-in-out infinite;pointer-events:none}',
      '.pudding-pet[data-mode="roll"] svg{animation:none}',
      '.pudding-pet[data-mode="puff"] svg{animation:pudding-puff .42s ease-in-out 3}',
      '.pudding-pet[data-mode="think"] svg{animation:pudding-breathe 2.2s ease-in-out infinite}',
      '.pudding-pet[data-mode="belly"] svg{animation:pudding-breathe 3.4s ease-in-out infinite}',
      '.pudding-pet[data-mode="happy"] svg{animation:pudding-hop .6s ease-in-out 2}',
      '.pudding-pet[data-mode="zen"] svg{animation:pudding-breathe 6s ease-in-out infinite}',
      '.pudding-pet[data-mode="tired"] svg{animation:pudding-breathe 5s ease-in-out infinite}',
      '.pudding-pet[data-mode="sleep"] svg{animation:pudding-sleep-breathe 4s ease-in-out infinite}',
      '.pudding-zzz{position:absolute;right:6px;top:2px;font:600 15px/1 Inter,system-ui,sans-serif;',
      'color:#6B675F;opacity:0;pointer-events:none}',
      '.pudding-pet[data-mode="sleep"] .pudding-zzz{opacity:1;animation:pudding-zzz 3s ease-in-out infinite}',
      '.pudding-shadow{position:absolute;left:50%;bottom:2px;width:72%;height:9px;transform:translateX(-50%);border-radius:50%;pointer-events:none;background:radial-gradient(ellipse at center,rgba(74,59,50,.22),rgba(74,59,50,0) 72%);animation:pudding-shadow 4.2s ease-in-out infinite}',
      '@keyframes pudding-shadow{0%,100%{transform:translateX(-50%) scaleX(1);opacity:.9}50%{transform:translateX(-50%) scaleX(1.06);opacity:.75}}',
      '.pudding-menu{position:absolute;right:0;bottom:calc(100% + 10px);width:186px;',
      'background:#FFFDF9;border:1px solid #E5DED3;border-radius:12px;padding:6px;',
      'box-shadow:0 8px 24px rgba(74,59,50,.16);font:500 12.5px/1.4 "PingFang SC","Microsoft YaHei",system-ui,sans-serif;',
      'color:#4A3B32;cursor:default;opacity:0;transform:translateY(4px);pointer-events:none;transition:opacity .16s ease,transform .16s ease}',
      '.pudding-menu[data-open="1"]{opacity:1;transform:translateY(0);pointer-events:auto}',
      '.pudding-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:8px}',
      '.pudding-row:hover{background:rgba(74,59,50,.045)}',
      '.pudding-row b{font-weight:500;font-size:12.5px}',
      '.pudding-seg{display:flex;gap:2px;background:rgba(74,59,50,.06);border-radius:7px;padding:2px}',
      '.pudding-seg button{border:0;background:transparent;font:500 11.5px/1 "PingFang SC",system-ui,sans-serif;',
      'color:#6F685D;padding:4px 7px;border-radius:5px;cursor:pointer}',
      '.pudding-seg button[data-on="1"]{background:#FFFDF9;color:#C8402F;box-shadow:0 1px 2px rgba(74,59,50,.12)}',
      '.pudding-toggle{position:relative;width:34px;height:19px;border-radius:999px;background:rgba(74,59,50,.16);',
      'border:0;cursor:pointer;transition:background .16s ease;flex:none}',
      '.pudding-toggle[data-on="1"]{background:#C8402F}',
      '.pudding-toggle::after{content:"";position:absolute;top:2px;left:2px;width:15px;height:15px;border-radius:50%;',
      'background:#FFFDF9;transition:transform .16s ease}',
      '.pudding-toggle[data-on="1"]::after{transform:translateX(15px)}',
      '.pudding-sep{height:1px;background:#E5DED3;margin:4px 8px}',
      '.pudding-badge{position:absolute;right:-2px;top:-2px;min-width:18px;height:18px;padding:0 5px;',
      'border-radius:9px;font:700 11px/18px Inter,system-ui,sans-serif;color:#FFFDF9;text-align:center;',
      'background:#9C978D;box-shadow:0 2px 6px rgba(74,59,50,.28);opacity:0;transition:opacity .16s ease}',
      '.pudding-badge[data-show="1"]{opacity:1}',
      '.pudding-badge[data-kind="wait"]{background:#C8402F}',
      '.pudding-badge[data-kind="run"]{background:#6E8D69}',
      '.pudding-badge[data-kind="done"]{background:#7C8FA6}',
      '.pudding-tasklist{position:absolute;right:0;bottom:calc(100% + 10px);width:214px;max-height:220px;overflow:auto;',
      'background:#FFFDF9;border:1px solid #E5DED3;border-radius:12px;padding:6px;',
      'box-shadow:0 8px 24px rgba(74,59,50,.16);font:500 12px/1.4 "PingFang SC","Microsoft YaHei",system-ui,sans-serif;',
      'color:#4A3B32;opacity:0;transform:translateY(4px);pointer-events:none;transition:opacity .16s ease,transform .16s ease}',
      '.pudding-tasklist[data-open="1"]{opacity:1;transform:translateY(0);pointer-events:auto}',
      '.pudding-task{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:8px;cursor:pointer}',
      '.pudding-task:hover{background:rgba(74,59,50,.045)}',
      '.pudding-task span.n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:130px}',
      '.pudding-task em{font-style:normal;font-size:10.5px;padding:1px 6px;border-radius:999px;flex:none}',
      '.pudding-task em[data-s="wait"]{background:rgba(200,64,47,.10);color:#C8402F}',
      '.pudding-task em[data-s="fail"]{background:rgba(200,64,47,.10);color:#C8402F}',
      '.pudding-task em[data-s="run"]{background:rgba(110,141,105,.12);color:#5C7A58}',
      '.pudding-task em[data-s="done"]{background:rgba(124,143,166,.14);color:#5E7288}',
      '.pudding-task em[data-s="idle"]{background:rgba(74,59,50,.06);color:#6F685D}',
      '.pudding-empty{padding:10px 8px;color:#6F685D;font-size:12px}',
      '.pudding-bubble{position:absolute;left:50%;bottom:calc(100% + 8px);transform:translateX(-50%) translateY(4px);max-width:170px;white-space:nowrap;font:500 12.5px/1.4 "PingFang SC","Microsoft YaHei",system-ui,sans-serif;color:#4A3B32;background:#FFFDF9;border:1px solid #E5DED3;border-radius:12px;padding:5px 10px;box-shadow:0 4px 12px rgba(74,59,50,.12);opacity:0;pointer-events:none;transition:opacity .18s ease,transform .18s ease}',
      '.pudding-bubble[data-show="1"]{opacity:1;transform:translateX(-50%) translateY(0)}',
      '.pudding-bubble::after{content:"";position:absolute;left:50%;top:100%;margin-left:-5px;border:5px solid transparent;border-top-color:#FFFDF9}',
      '.pudding-hint{position:absolute;left:50%;bottom:-18px;transform:translateX(-50%);',
      'white-space:nowrap;font:500 11px/1.4 "PingFang SC","Microsoft YaHei",system-ui,sans-serif;',
      'color:#6B675F;background:rgba(255,253,249,.92);border:1px solid #E5DED3;border-radius:6px;',
      'padding:2px 6px;opacity:0;transition:opacity .18s ease;pointer-events:none}',
      '.pudding-pet:hover .pudding-hint{opacity:1}',
      '@keyframes pudding-breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.035)}}',
      '@keyframes pudding-roll{',
      '0%{transform:rotate(0) translateY(0)}',
      '20%{transform:rotate(-14deg) translateY(-7px)}',
      '40%{transform:rotate(6deg) translateY(0)}',
      '60%{transform:rotate(-10deg) translateY(-5px)}',
      '80%{transform:rotate(5deg) translateY(0)}',
      '100%{transform:rotate(0) translateY(0)}}',
      '@keyframes pudding-puff{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}',
      '@keyframes pudding-sleep-breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.03)}}',
      '@keyframes pudding-hop{0%,100%{transform:translateY(0)}45%{transform:translateY(-7px)}}',
      '@keyframes pudding-zzz{0%{opacity:0;transform:translateY(6px)}30%{opacity:1}',
      '100%{opacity:0;transform:translateY(-10px)}}',
      '@media (prefers-reduced-motion: reduce){.pudding-pet svg,.pudding-pet .pudding-zzz{animation:none!important}}'
    ].join('');

    const C = {
      ink: '#4A3B32', s1: '#FDFBF7', s2: '#F1EDE6', vest: '#C8402F',
      trim: '#F6EADC', eye: '#6E8D69', eyeDk: '#33291F', nose: '#E39A94',
      earIn: '#F0B7B2', cheek: '#F2A9A4',
    };

    // 头部：宽脸版（气鼓鼓时用）
    const HEAD_D = 'M150,44 C204,44 236,84 236,130 C236,176 200,208 150,208 C100,208 64,176 64,130 C64,84 96,44 150,44 Z';
    const HEAD_PUFF = 'M150,42 C210,42 244,80 244,128 C244,176 204,210 150,210 C96,210 56,176 56,128 C56,80 90,42 150,42 Z';

    function bellyArt() {
      return [
        h('ellipse', { key: 'b0', cx: 176, cy: 286, rx: 74, ry: 40, fill: C.s2 }),
        h('ellipse', { key: 'b1', cx: 182, cy: 292, rx: 48, ry: 24, fill: C.s1 }),
        h('path', { key: 'b2', d: 'M232,296 C264,292 272,264 254,250 C248,245 242,251 246,257 C256,272 248,286 230,288 Z', fill: C.s2 }),
        h('path', { key: 'b3', d: 'M52,214 L40,176 C38,168 47,164 52,172 L86,194 Z', fill: C.s2 }),
        h('path', { key: 'b4', d: 'M60,208 L54,186 L76,198 Z', fill: C.earIn }),
        h('path', { key: 'b5', d: 'M156,214 L168,176 C170,168 161,164 156,172 L122,194 Z', fill: C.s2 }),
        h('path', { key: 'b6', d: 'M148,208 L154,186 L132,198 Z', fill: C.earIn }),
        h('path', { key: 'b7', d: 'M104,150 C150,150 180,180 180,218 C180,256 150,282 104,282 C58,282 28,256 28,218 C28,180 58,150 104,150 Z', fill: C.s2 }),
        h('path', { key: 'b8', d: 'M104,238 L96,247 Q104,253 112,247 Z', fill: C.nose, strokeWidth: 3 }),
        h('path', { key: 'b9', d: 'M88,256 Q104,274 120,256 Z', fill: '#7C3A33', strokeWidth: 3 }),
        h('path', { key: 'b10', d: 'M96,264 Q104,271 112,264', fill: C.nose, stroke: 'none' }),
        h('path', { key: 'b11', d: 'M60,208 Q76,188 92,208', fill: 'none', strokeWidth: 5.5 }),
        h('path', { key: 'b12', d: 'M116,208 Q132,188 148,208', fill: 'none', strokeWidth: 5.5 }),
        h('ellipse', { key: 'b13', cx: 152, cy: 252, rx: 13, ry: 17, fill: C.s1, transform: 'rotate(-14 152 252)' }),
        h('ellipse', { key: 'b14', cx: 194, cy: 260, rx: 13, ry: 17, fill: C.s1, transform: 'rotate(8 194 260)' }),
        h('ellipse', { key: 'b15', cx: 132, cy: 310, rx: 16, ry: 10, fill: C.s1 }),
        h('ellipse', { key: 'b16', cx: 210, cy: 312, rx: 16, ry: 10, fill: C.s1 }),
        h('g', { key: 'b17', fill: C.cheek, opacity: 0.6 },
          h('ellipse', { key: 'c1', cx: 48, cy: 226, rx: 14, ry: 9 }),
          h('ellipse', { key: 'c2', cx: 160, cy: 226, rx: 14, ry: 9 })),
      ];
    }

    function Cat(props) {
      const { sleep, puffed, think, wait, happy, zen, belly, rollFrame, tired, dumb } = props;
      const head = puffed ? HEAD_PUFF : HEAD_D;
      const eyeX = puffed ? [82, 218] : [118, 182];
      const body = [
        h('path', { key: 'tail', d: 'M198,306 C238,310 256,282 244,256 C240,247 229,250 231,259 C236,280 222,296 196,294 Z', fill: C.s2 }),
        h('path', { key: 'body', d: 'M150,192 C110,192 90,226 90,264 C90,306 114,330 150,330 C186,330 210,306 210,264 C210,226 190,192 150,192 Z', fill: C.s2 }),
        h('path', { key: 'vest', d: 'M150,204 C174,204 190,212 198,222 L204,300 C188,314 112,314 96,300 L102,222 C110,212 126,204 150,204 Z', fill: C.vest }),
        h('path', { key: 't1', d: 'M122,210 Q150,226 178,210', fill: 'none', stroke: C.trim, strokeWidth: 8 }),
        h('path', { key: 't2', d: 'M97,298 C118,312 182,312 203,298', fill: 'none', stroke: C.trim, strokeWidth: 8 }),
        h('path', { key: 'heart', d: 'M150,254 C147,248 139,250 139,256 C139,263 150,270 150,270 C150,270 161,263 161,256 C161,250 153,248 150,254 Z', fill: C.trim, stroke: 'none' }),
        h('ellipse', { key: 'p1', cx: 124, cy: 322, rx: 20, ry: 11, fill: C.s1 }),
        h('ellipse', { key: 'p2', cx: 176, cy: 322, rx: 20, ry: 11, fill: C.s1 }),
        // 耳朵：画在头之前，耳根被头盖住
        h('path', { key: 'e1', d: puffed ? 'M52,86 L42,26 C40,16 52,13 58,21 L104,56 Z' : 'M66,96 L60,30 C58,20 70,17 76,25 L124,62 Z', fill: C.s2 }),
        h('path', { key: 'ei1', d: 'M74,62 L70,36 C69,30 76,29 79,34 L92,50 Z', fill: C.earIn }),
        h('path', { key: 'e2', d: puffed ? 'M248,86 L258,26 C260,16 248,13 242,21 L196,56 Z' : 'M234,96 L240,30 C242,20 230,17 224,25 L176,62 Z', fill: C.s2 }),
        h('path', { key: 'ei2', d: 'M226,62 L230,36 C231,30 224,29 221,34 L208,50 Z', fill: C.earIn }),
        h('path', { key: 'head', d: head, fill: C.s2 }),
      ];

      const eyes = (sleep || happy)
        ? h('g', { key: 'eyes', fill: 'none', strokeWidth: 5 },
            h('path', { key: 'a', d: 'M94,132 Q118,108 142,132' }),
            h('path', { key: 'b', d: 'M158,132 Q182,108 206,132' }))
        : dumb
        ? h('g', { key: 'eyes' },
            h('circle', { key: 'l0', cx: 118, cy: 128, r: 26, fill: '#FFFFFF' }),
            h('circle', { key: 'l1', cx: 118, cy: 130, r: 20, fill: C.eye, stroke: 'none' }),
            h('circle', { key: 'l2', cx: 118, cy: 132, r: 9, fill: C.eyeDk, stroke: 'none' }),
            h('circle', { key: 'l3', cx: 108, cy: 118, r: 8, fill: '#FFFFFF', stroke: 'none' }),
            h('circle', { key: 'l4', cx: 128, cy: 140, r: 3, fill: '#FFFFFF', stroke: 'none' }),
            h('circle', { key: 'r0', cx: 182, cy: 128, r: 26, fill: '#FFFFFF' }),
            h('circle', { key: 'r1', cx: 182, cy: 130, r: 20, fill: C.eye, stroke: 'none' }),
            h('circle', { key: 'r2', cx: 182, cy: 132, r: 9, fill: C.eyeDk, stroke: 'none' }),
            h('circle', { key: 'r3', cx: 172, cy: 118, r: 8, fill: '#FFFFFF', stroke: 'none' }),
            h('circle', { key: 'r4', cx: 192, cy: 140, r: 3, fill: '#FFFFFF', stroke: 'none' }))
        : tired
        ? h('g', { key: 'eyes', strokeWidth: 3.5 },
            h('path', { key: 'l1', d: 'M96,124 Q118,138 140,124 L140,134 Q118,146 96,134 Z', fill: C.eye }),
            h('path', { key: 'l2', d: 'M96,124 Q118,138 140,124', fill: 'none', strokeWidth: 4 }),
            h('path', { key: 'r1', d: 'M160,124 Q182,138 204,124 L204,134 Q182,146 160,134 Z', fill: C.eye }),
            h('path', { key: 'r2', d: 'M160,124 Q182,138 204,124', fill: 'none', strokeWidth: 4 }),
            h('path', { key: 'b1', d: 'M100,146 Q118,152 136,146', fill: 'none', stroke: C.ink, strokeWidth: 2, opacity: 0.55 }),
            h('path', { key: 'b2', d: 'M164,146 Q182,152 200,146', fill: 'none', stroke: C.ink, strokeWidth: 2, opacity: 0.55 }))
        : zen
        ? h('g', { key: 'eyes', strokeWidth: 3.5 },
            h('path', { key: 'l', d: 'M96,118 Q118,132 140,118 L140,132 Q118,144 96,132 Z', fill: C.eye }),
            h('path', { key: 'r', d: 'M160,118 Q182,132 204,118 L204,132 Q182,144 160,132 Z', fill: C.eye }))
        : h('g', { key: 'eyes' },
            h('circle', { key: 'l1', cx: eyeX[0], cy: 128, r: puffed ? 20 : 24, fill: C.eye, strokeWidth: 3.5 }),
            h('circle', { key: 'l2', cx: eyeX[0], cy: think ? 121 : 130, r: puffed ? 10 : 12, fill: C.eyeDk, stroke: 'none' }),
            h('circle', { key: 'l3', cx: eyeX[0] - 9, cy: think ? 111 : 119, r: 8, fill: '#FFFFFF', stroke: 'none' }),
            h('circle', { key: 'r1', cx: eyeX[1], cy: 128, r: puffed ? 20 : 24, fill: C.eye, strokeWidth: 3.5 }),
            h('circle', { key: 'r2', cx: eyeX[1], cy: think ? 121 : 130, r: puffed ? 10 : 12, fill: C.eyeDk, stroke: 'none' }),
            h('circle', { key: 'r3', cx: eyeX[1] - 9, cy: think ? 111 : 119, r: 8, fill: '#FFFFFF', stroke: 'none' }));

      const brows = puffed
        ? h('g', { key: 'brows', stroke: C.ink, strokeWidth: 5, fill: 'none', strokeLinecap: 'round' },
            h('path', { key: 'b1', d: 'M64,106 L104,114' }),
            h('path', { key: 'b2', d: 'M236,106 L196,114' }))
        : null;

      const face = [eyes, brows,
        h('path', { key: 'nose', d: 'M150,166 L142,175 Q150,181 158,175 Z', fill: C.nose, strokeWidth: 3 }),
        puffed
          ? h('path', { key: 'm', d: 'M136,192 Q150,182 164,192', fill: 'none', strokeWidth: 3.5 })
          : happy
          ? h('g', { key: 'm' },
              h('path', { key: 'm1', d: 'M150,181 L150,187', fill: 'none', strokeWidth: 3 }),
              h('path', { key: 'm2', d: 'M134,187 Q150,208 166,187 Z', fill: '#7C3A33', strokeWidth: 3 }),
              h('path', { key: 'm3', d: 'M143,196 Q150,203 157,196', fill: C.nose, stroke: 'none' }))
          : dumb
          ? h('g', { key: 'm' },
              h('path', { key: 'm1', d: 'M150,181 L150,186', fill: 'none', strokeWidth: 3 }),
              h('ellipse', { key: 'm2', cx: 150, cy: 196, rx: 8, ry: 9, fill: '#7C3A33', strokeWidth: 3 }))
          : tired
          ? h('g', { key: 'm', fill: 'none', strokeWidth: 3 },
              h('path', { key: 'm1', d: 'M150,181 L150,186' }),
              h('path', { key: 'm2', d: 'M136,190 Q143,184 150,186 Q157,184 164,190' }))
          : zen
          ? h('g', { key: 'm', fill: 'none', strokeWidth: 3 },
              h('path', { key: 'm1', d: 'M150,181 L150,186' }),
              h('path', { key: 'm2', d: 'M138,189 Q150,184 162,189' }))
          : h('g', { key: 'm', fill: 'none', strokeWidth: 3 },
              h('path', { key: 'm1', d: 'M150,181 L150,187' }),
              h('path', { key: 'm2', d: 'M150,187 Q143,193 137,189' }),
              h('path', { key: 'm3', d: 'M150,187 Q157,193 163,189' })),
        h('g', { key: 'cheek', fill: C.cheek, opacity: (sleep || happy) ? 0.6 : zen ? 0.15 : 0.3 },
          h('ellipse', { key: 'c1', cx: puffed ? 74 : 84, cy: 160, rx: 17, ry: 11 }),
          h('ellipse', { key: 'c2', cx: puffed ? 226 : 216, cy: 160, rx: 17, ry: 11 })),
        puffed
          ? h('g', { key: 'steam', stroke: C.vest, strokeWidth: 4, fill: 'none', opacity: 0.85, strokeLinecap: 'round' },
              h('path', { key: 's1', d: 'M44,54 q-11,9 -4,20' }),
              h('path', { key: 's2', d: 'M34,44 q-15,13 -6,28' }),
              h('path', { key: 's3', d: 'M256,54 q11,9 4,20' }),
              h('path', { key: 's4', d: 'M266,44 q15,13 6,28' }))
          : null,
        tired ? h('path', { key: 'sweat', d: 'M232,74 q8,12 0,18 q-8,-6 0,-18',
          fill: 'none', stroke: C.ink, strokeWidth: 3, opacity: 0.7, strokeLinecap: 'round' }) : null,
        wait ? h('g', { key: 'sign' },
          h('g', { transform: 'rotate(-2 150 262)' },
            h('rect', { x: 92, y: 232, width: 116, height: 52, rx: 9, fill: '#FFFDF9', strokeWidth: 4 }),
            h('text', { x: 150, y: 258, textAnchor: 'middle', fontSize: 19, fontWeight: 700,
              fill: C.ink, stroke: 'none', fontFamily: 'Microsoft YaHei, PingFang SC, sans-serif' }, '签个字'),
            h('text', { x: 150, y: 275, textAnchor: 'middle', fontSize: 10, fill: '#6F685D', stroke: 'none',
              fontFamily: 'Microsoft YaHei, PingFang SC, sans-serif' }, '等你批准')),
          h('path', { d: 'M104,306 L104,276', fill: 'none', strokeWidth: 20 }),
          h('path', { d: 'M104,306 L104,276', fill: 'none', stroke: C.s1, strokeWidth: 14 }),
          h('path', { d: 'M196,306 L196,276', fill: 'none', strokeWidth: 20 }),
          h('path', { d: 'M196,306 L196,276', fill: 'none', stroke: C.s1, strokeWidth: 14 })) : null,
      ];

      if (sleep) {
        const sleepArt = [
          h('path', { key: 's-body', d: 'M150,182 C214,182 254,222 254,268 C254,304 212,318 150,318 C88,318 46,304 46,268 C46,222 86,182 150,182 Z', fill: C.s2 }),
          h('path', { key: 's-tail', d: 'M236,282 C246,300 226,314 202,310 C186,308 176,300 178,290 C180,282 190,280 194,287 C200,297 216,298 224,290 Z', fill: C.s1 }),
          h('path', { key: 's-head', d: 'M114,152 C158,152 186,180 186,214 C186,248 158,272 114,272 C70,272 44,248 44,214 C44,180 70,152 114,152 Z', fill: C.s2 }),
          h('path', { key: 's-earl', d: 'M66,176 L56,138 C54,130 63,126 68,134 L98,154 Z', fill: C.s2 }),
          h('path', { key: 's-earli', d: 'M74,170 L68,148 L90,160 Z', fill: C.earIn }),
          h('path', { key: 's-earr', d: 'M162,176 L172,138 C174,130 165,126 160,134 L130,154 Z', fill: C.s2 }),
          h('path', { key: 's-earri', d: 'M154,170 L160,148 L138,160 Z', fill: C.earIn }),
          h('path', { key: 's-eye1', d: 'M78,212 Q92,222 106,212', fill: 'none', strokeWidth: 4.5 }),
          h('path', { key: 's-eye2', d: 'M124,212 Q138,222 152,212', fill: 'none', strokeWidth: 4.5 }),
          h('path', { key: 's-nose', d: 'M114,232 L108,239 Q114,244 120,239 Z', fill: C.nose, strokeWidth: 2.5 }),
          h('path', { key: 's-m1', d: 'M114,244 L114,248', fill: 'none', strokeWidth: 2.5 }),
          h('path', { key: 's-m2', d: 'M114,248 Q109,252 106,250', fill: 'none', strokeWidth: 2.5 }),
          h('path', { key: 's-m3', d: 'M114,248 Q119,252 122,250', fill: 'none', strokeWidth: 2.5 }),
          h('path', { key: 's-tailnose', d: 'M232,284 C248,262 230,236 196,230 C168,225 138,226 120,236 C112,240 113,250 122,249 C146,243 172,245 190,254 C204,261 208,276 200,288 Z', fill: C.s1 }),
          h('ellipse', { key: 's-paw', cx: 176, cy: 290, rx: 20, ry: 11, fill: C.s1 }),
          h('g', { key: 's-cheek', fill: C.cheek, opacity: 0.55 },
            h('ellipse', { key: 'sc1', cx: 62, cy: 234, rx: 13, ry: 8 }),
            h('ellipse', { key: 'sc2', cx: 164, cy: 234, rx: 13, ry: 8 })),
        ];
        return h('svg', { viewBox: '0 0 300 380', 'aria-hidden': true },
          h('g', { stroke: C.ink, strokeWidth: 4, strokeLinejoin: 'round', strokeLinecap: 'round' }, sleepArt));
      }

      if (belly || typeof rollFrame === 'number') {
        let art = bellyArt();
        const marks = [];
        if (rollFrame === 2) {
          // 四爪乱蹬：加一组抬起的前爪 + 小动线
          art = art.concat([
            h('ellipse', { key: 'k1', cx: 150, cy: 226, rx: 12, ry: 16, fill: C.s1, transform: 'rotate(-28 150 226)' }),
            h('ellipse', { key: 'k2', cx: 198, cy: 232, rx: 12, ry: 16, fill: C.s1, transform: 'rotate(20 198 232)' }),
          ]);
          marks.push(h('g', { key: 'km', stroke: C.vest, strokeWidth: 3.5, fill: 'none', strokeLinecap: 'round', opacity: 0.8 },
            h('path', { key: 'a1', d: 'M118,196 q-10,6 -8,16' }),
            h('path', { key: 'a2', d: 'M230,204 q10,6 8,16' }),
            h('path', { key: 'a3', d: 'M166,182 q-8,10 -4,18' })));
        }
        if (rollFrame === 3) {
          // 蹭地：背部贴地的两道弧线
          marks.push(h('g', { key: 'rm', stroke: C.vest, strokeWidth: 3.5, fill: 'none', strokeLinecap: 'round', opacity: 0.7 },
            h('path', { key: 'r1', d: 'M60,236 q14,-10 30,-4' }),
            h('path', { key: 'r2', d: 'M84,252 q14,-10 30,-4' })));
        }
        let transform;
        if (rollFrame === 0) transform = 'rotate(-30 160 300)';
        if (rollFrame === 3) transform = 'rotate(16 160 300)';
        return h('svg', { viewBox: '0 0 300 380', 'aria-hidden': true },
          h('g', { transform },
            h('g', { stroke: C.ink, strokeWidth: 4, strokeLinejoin: 'round', strokeLinecap: 'round' }, art)),
          marks);
      }

      return h('svg', { viewBox: '0 0 300 380', 'aria-hidden': true },
        h('g', { stroke: C.ink, strokeWidth: 4, strokeLinejoin: 'round', strokeLinecap: 'round' },
          body.concat(face)));
    }

    function readPos() {
      try {
        const raw = window.localStorage.getItem(POS_KEY);
        if (!raw) return null;
        const p = JSON.parse(raw);
        if (typeof p.x === 'number' && typeof p.y === 'number') return p;
      } catch (e) { /* 忽略损坏的位置 */ }
      return null;
    }

    const FACE_LINES = ['别戳脸。', '再戳就跳了。', '手拿开。', '我在生气，看不出来？', '哼。'];
    const BODY_LINES = ['再来一下。', '肚皮只给你看。', '摸得不错。', '别摸秃了。', '就这一下。'];
    const DONE_LINES = ['搞定。', '又完一单。', '收工。', '可以，这活干得漂亮。'];
    const FAIL_LINES = ['又出错了。', '这次不赖我。', '出问题了，你看看。'];
    const WAIT_LINES = ['签个字。', '等你点头呢。', '到底批不批？'];

    function pick(list, last) {
      if (!list.length) return '';
      let next = list[Math.floor(Math.random() * list.length)];
      if (list.length > 1 && next === last) next = list[(list.indexOf(next) + 1) % list.length];
      return next;
    }

    function hintOf(mode) {
      if (mode === 'sleep') return 'Zzz · 双击归位';
      if (mode === 'puff') return '气鼓鼓';
      if (mode === 'think') return '思考中…';
      if (mode === 'done') return '搞定';
      if (mode === 'wait') return '等你批准';
      if (mode === 'belly') return '搞定，翻个肚皮';
      if (mode === 'happy') return '开心';
      if (mode === 'zen') return '发呆中';
      if (mode === 'tired') return '等累了…';
      if (mode === 'dumb') return '刚收到…';
      if (mode === 'roll') return '打滚中…';
      return '拖我 · 双击归位';
    }

    function Pet() {
      const [mode, setModeState] = React.useState('idle');
      const modeRef = React.useRef('idle');
      const setMode = React.useCallback((next) => {
        const val = typeof next === 'function' ? next(modeRef.current) : next;
        modeRef.current = val;
        setModeState(val);
      }, []);
      const [pos, setPos] = React.useState(readPos);
      const [dragging, setDragging] = React.useState(false);
      const [scale, setScale] = React.useState(1);
      const [rollFrame, setRollFrame] = React.useState(null);
      const [tasks, setTasks] = React.useState([]);
      const [listOpen, setListOpen] = React.useState(false);
      const listRef = React.useRef(null);
      const [settings, setSettings] = React.useState(readSettings);
      const rollTimers = React.useRef([]);
      const [menuOpen, setMenuOpen] = React.useState(false);
      const menuRef = React.useRef(null);
      const settingsRef = React.useRef(settings);
      settingsRef.current = settings;
      const update = React.useCallback((patch) => {
        setSettings((prev) => {
          const next = { ...prev, ...patch };
          saveSettings(next);
          return next;
        });
      }, []);
      const idle = React.useRef(null);
      const clicks = React.useRef([]);
      const dragRef = React.useRef(null);
      const movedRef = React.useRef(false);
      const [bubble, setBubble] = React.useState('');
      const bubbleTimer = React.useRef(null);
      const bubbleRef = React.useRef(null);
      const lastNotify = React.useRef({});
      const hiddenRef = React.useRef(false);
      const origTitle = React.useRef('');

      const isHidden = () => document.visibilityState === 'hidden' || !document.hasFocus();

      React.useEffect(() => {
        const update = () => {
          hiddenRef.current = isHidden();
          if (!hiddenRef.current && origTitle.current) {
            try { document.title = origTitle.current; } catch (e) { /* 忽略 */ }
          }
        };
        update();
        window.addEventListener('focus', update);
        window.addEventListener('blur', update);
        document.addEventListener('visibilitychange', update);
        return () => {
          window.removeEventListener('focus', update);
          window.removeEventListener('blur', update);
          document.removeEventListener('visibilitychange', update);
        };
      }, []);

      const beep = () => {
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          const ac = new AC();
          const o = ac.createOscillator();
          const g = ac.createGain();
          o.type = 'sine';
          o.frequency.value = 880;
          g.gain.value = 0.0001;
          o.connect(g); g.connect(ac.destination);
          o.start();
          g.gain.exponentialRampToValueAtTime(0.12, ac.currentTime + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.22);
          o.stop(ac.currentTime + 0.24);
        } catch (e) { /* 没声音就算了 */ }
      };

      const flashTitle = (state) => {
        try {
          if (!origTitle.current) origTitle.current = document.title || '';
          const mark = state === 'wait' ? '● 待审批' : state === 'fail' ? '● 有失败' : '● 有完成';
          document.title = mark + ' · ' + origTitle.current;
        } catch (e) { /* 忽略 */ }
      };

      const notifyBackground = (state) => {
        if (!settingsRef.current.notify) return;
        if (!hiddenRef.current) return;
        if (state !== 'wait' && state !== 'fail' && state !== 'done') return;
        const now = Date.now();
        const prev = lastNotify.current[state] || 0;
        if (now - prev < 60000) return;
        lastNotify.current[state] = now;
        const target = sessionBus.list.find((s) =>
          state === 'wait' ? s.pendingInteraction
            : state === 'fail' ? s.completionFailed
              : s.completionUnread);
        const name = (target && target.title) ? target.title : '会话';
        const text = state === 'wait' ? '等你签个字' : state === 'fail' ? '这个任务出错了' : '这个任务跑完了';
        try {
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            const n = new Notification('布丁 · ' + text, { body: name, tag: 'pudding-' + state, silent: true });
            n.onclick = () => { try { window.focus(); } catch (e) { /* 忽略 */ } n.close(); };
          }
        } catch (e) { /* 通知失败不影响别的 */ }
        if (settingsRef.current.sound) beep();
        flashTitle(state);
      };
      const say = React.useCallback((line, ms) => {
        if (!line) return;
        if (!settingsRef.current.lines) return;
        if (bubbleRef.current === line) return;
        bubbleRef.current = line;
        setBubble(line);
        if (bubbleTimer.current) clearTimeout(bubbleTimer.current);
        bubbleTimer.current = setTimeout(() => { setBubble(''); bubbleRef.current = null; }, ms || 2600);
      }, []);
      React.useEffect(() => () => { if (bubbleTimer.current) clearTimeout(bubbleTimer.current); rollTimers.current.forEach(clearTimeout); if (tickTimer.current) clearInterval(tickTimer.current); if (dumbTimer.current) clearTimeout(dumbTimer.current); }, []);
      const posRef = React.useRef(pos);

      const moveTo = (p) => { posRef.current = p; setPos(p); };

      const zenTimer = React.useRef(null);
      const tickTimer = React.useRef(null);
      const dumbTimer = React.useRef(null);
      const armIdle = React.useCallback(() => {
        if (idle.current) clearTimeout(idle.current);
        if (zenTimer.current) clearTimeout(zenTimer.current);
        // 25 秒后发呆，60 秒后睡觉
        zenTimer.current = setTimeout(() => {
          setMode((prev) => (prev === 'idle' ? 'zen' : prev));
        }, 20000);
        idle.current = setTimeout(() => setMode('sleep'), 30000);
      }, []);

      React.useEffect(() => {
        const timer = setInterval(() => setTasks(sessionBus.list.slice()), 700);
        setTasks(sessionBus.list.slice());
        return () => clearInterval(timer);
      }, []);

      React.useEffect(() => {
        if (!listOpen) return;
        const close = (e) => {
          const el = listRef.current;
          if (el && e.target instanceof Node && el.contains(e.target)) return;
          setListOpen(false);
        };
        window.addEventListener('pointerdown', close, true);
        return () => window.removeEventListener('pointerdown', close, true);
      }, [listOpen]);

      React.useEffect(() => petBus.subscribe((state) => {
        if (!settingsRef.current.link) return;
        if (idle.current) clearTimeout(idle.current);
        if (tickTimer.current) { clearInterval(tickTimer.current); tickTimer.current = null; }
        if (dumbTimer.current) { clearTimeout(dumbTimer.current); dumbTimer.current = null; }
        if (state === 'wait') { setMode('wait'); say(pick(WAIT_LINES, bubbleRef.current)); notifyBackground(state); return; }
        if (state === 'think') {
          setMode('dumb');
          if (dumbTimer.current) clearTimeout(dumbTimer.current);
          dumbTimer.current = setTimeout(() => {
            setMode((prev) => (prev === 'dumb' ? 'think' : prev));
          }, 2200);
          const started = Date.now();
          tickTimer.current = setInterval(() => {
            const sec = Math.floor((Date.now() - started) / 1000);
            if (sec >= 30) {
              setMode('tired');
              say('已等 ' + sec + ' 秒…', 1500);
            }
          }, 1000);
          return;
        }
        if (state === 'fail') { setMode('puff'); say(pick(FAIL_LINES, bubbleRef.current)); notifyBackground(state); idle.current = setTimeout(() => setMode('idle'), 2600); return; }
        notifyBackground(state === 'done' ? 'done' : 'idle');
        const prev = modeRef.current;
        if (prev === 'think' || prev === 'wait' || prev === 'tired' || prev === 'dumb') {
          setMode('belly');
          say(pick(DONE_LINES, bubbleRef.current), 3000);
          idle.current = setTimeout(() => {
            setMode('happy');
            idle.current = setTimeout(() => setMode('idle'), 1400);
          }, 1600);
        } else {
          setMode(prev === 'zen' ? 'zen' : 'idle');
          idle.current = setTimeout(() => setMode('idle'), 1200);
        }
      }), []);

      // 每次回到待机都重新起算发呆/睡觉计时（否则一轮对话后计时器就没了）
      React.useEffect(() => {
        if (mode === 'idle') armIdle();
      }, [mode, armIdle]);

      React.useEffect(() => {
        const p = readPos();
        if (p) {
          const x = Math.min(Math.max(0, p.x), Math.max(0, window.innerWidth - 104));
          const y = Math.min(Math.max(0, p.y), Math.max(0, window.innerHeight - 132));
          moveTo({ x, y });
        }
        armIdle();
        return () => { if (idle.current) clearTimeout(idle.current); };
      }, [armIdle]);

      // 视口变化：把猫夹回可视区；太窄时整只缩小，不挡内容
      React.useEffect(() => {
        const onResize = () => {
          const w = window.innerWidth;
          const h = window.innerHeight;
          const base = w < 560 ? 0.62 : w < 760 ? 0.8 : 1;
          const scale = base * (settingsRef.current.size || 1);
          setScale(scale);
          const cw = 104 * scale;
          const ch = 132 * scale;
          const p = posRef.current;
          if (p) {
            moveTo({
              x: Math.min(Math.max(0, p.x), Math.max(0, w - cw)),
              y: Math.min(Math.max(0, p.y), Math.max(0, h - ch)),
            });
          }
        };
        onResize();
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
      }, [settings.size]);

      const onPointerDown = React.useCallback((e) => {
        if (e.button !== undefined && e.button !== 0) return;
        const rect = e.currentTarget.getBoundingClientRect();
        dragRef.current = { dx: e.clientX - rect.left, dy: e.clientY - rect.top, sx: e.clientX, sy: e.clientY };
        movedRef.current = false;
        setDragging(true);
        e.currentTarget.setPointerCapture?.(e.pointerId);
      }, []);

      const onPointerMove = React.useCallback((e) => {
        const d = dragRef.current;
        if (!d) return;
        const dist = Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy);
        if (dist <= 5) return;              // 5px 以内视为手抖，不算拖动
        movedRef.current = true;
        const w = 104 * scale, hgt = 132 * scale;
        const x = Math.min(Math.max(0, e.clientX - d.dx), Math.max(0, window.innerWidth - w));
        const y = Math.min(Math.max(0, e.clientY - d.dy), Math.max(0, window.innerHeight - hgt));
        moveTo({ x, y });
      }, [scale]);

      const onPointerUp = React.useCallback((e) => {
        const wasDrag = movedRef.current;
        dragRef.current = null;
        setDragging(false);
        try { e.currentTarget.releasePointerCapture?.(e.pointerId); } catch (err) { /* 已释放 */ }

        if (wasDrag) {
          const p = posRef.current;
          if (p) {
            try { window.localStorage.setItem(POS_KEY, JSON.stringify(p)); } catch (err) { /* 存不了就算了 */ }
          }
          return;
        }

        // 点脸 = 气鼓鼓，点身体 = 打滚
        const rect = e.currentTarget.getBoundingClientRect();
        const ly = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0.5;
        const onFace = ly < 0.55;
        if (idle.current) clearTimeout(idle.current);
        if (onFace) {
          setMode('puff');
          say(pick(FACE_LINES, bubbleRef.current));
          idle.current = setTimeout(() => setMode('idle'), 2600);
        } else {
          setMode('roll');
          say(pick(BODY_LINES, bubbleRef.current));
          startRoll();
        }
      }, []);

      const startRoll = React.useCallback(() => {
        rollTimers.current.forEach(clearTimeout);
        rollTimers.current = [];
        setRollFrame(0);
        const seq = [[500, 1], [1100, 2], [1900, 3], [2500, null]];
        seq.forEach(([ms, f]) => {
          rollTimers.current.push(setTimeout(() => {
            setRollFrame(f);
            if (f === null) setMode('idle');
          }, ms));
        });
      }, []);

      const onContextMenu = React.useCallback((e) => {
        e.preventDefault();
        e.stopPropagation();
        setMenuOpen((v) => !v);
      }, []);

      React.useEffect(() => {
        if (!menuOpen) return;
        const close = (e) => {
          const el = menuRef.current;
          if (el && e.target instanceof Node && el.contains(e.target)) return;
          setMenuOpen(false);
        };
        window.addEventListener('pointerdown', close, true);
        return () => window.removeEventListener('pointerdown', close, true);
      }, [menuOpen]);

      const onDoubleClick = React.useCallback(() => {
        try { window.localStorage.removeItem(POS_KEY); } catch (e) { /* 忽略 */ }
        posRef.current = null;
        setPos(null);
      }, []);

      const style = pos
        ? { left: pos.x + 'px', top: pos.y + 'px', right: 'auto', bottom: 'auto', '--pet-scale': scale, '--pet-origin': 'left top' }
        : { '--pet-scale': scale, '--pet-origin': 'right bottom' };

      const nWait = tasks.filter((s) => s.pendingInteraction).length;
      const nRun = tasks.filter((s) => s.running).length;
      const nDone = tasks.filter((s) => s.completionUnread).length;
      const badgeKind = nWait ? 'wait' : nRun ? 'run' : nDone ? 'done' : 'idle';
      const badgeNum = nWait || nRun || nDone;
      const badge = h('span', {
        className: 'pudding-badge',
        'data-show': badgeNum ? '1' : '0',
        'data-kind': badgeKind,
        title: nWait ? (nWait + ' 个待审批') : nRun ? (nRun + ' 个在跑') : nDone ? (nDone + ' 个已完成') : '',
        onClick: (e) => { e.stopPropagation(); setListOpen((v) => !v); },
        onPointerDown: (e) => e.stopPropagation(),
      }, String(badgeNum || ''));

      const label = mode === 'sleep' ? '布丁 · 睡着了' : mode === 'puff' ? '布丁 · 生气了' : '布丁 · 点一下';

      return h('div', {
        className: 'pudding-pet',
        'data-mode': mode,
        'data-dragging': dragging ? '1' : '0',
        style,
        title: label,
        role: 'img',
        'aria-label': label,
        onPointerDown,
        onPointerMove,
        onPointerUp,
        onPointerCancel: onPointerUp,
        onDoubleClick,
        onContextMenu,
      },
      h('style', null, CSS),
      h('span', { className: 'pudding-shadow' }),
      h('span', { className: 'pudding-bubble', 'data-show': bubble ? '1' : '0' }, bubble),
      h(Cat, { sleep: mode === 'sleep', puffed: mode === 'puff', think: mode === 'think', wait: mode === 'wait', happy: mode === 'happy', zen: mode === 'zen', belly: mode === 'belly', rollFrame: rollFrame, tired: mode === 'tired', dumb: mode === 'dumb' }),
      h('span', { className: 'pudding-zzz' }, 'Z'),
      h('span', { className: 'pudding-hint' }, hintOf(mode)),
      badge,
      h('div', {
        ref: listRef,
        className: 'pudding-tasklist',
        'data-open': listOpen ? '1' : '0',
        onPointerDown: (e) => e.stopPropagation(),
      },
      tasks.length === 0
        ? h('div', { className: 'pudding-empty' }, '现在没有别的任务')
        : tasks.slice(0, 8).map((s) => {
          const st = s.pendingInteraction ? 'wait'
            : s.completionFailed ? 'fail'
              : s.running ? 'run'
                : s.completionUnread ? 'done' : 'idle';
          const label = st === 'wait' ? '待审批' : st === 'fail' ? '失败'
            : st === 'run' ? '在跑' : st === 'done' ? '完成' : '空闲';
          return h('div', {
            key: s.id,
            className: 'pudding-task',
            title: '打开这个会话',
            onClick: (e) => {
              e.stopPropagation();
              try {
                const ws = appCtx && appCtx.get('uiWorkspace');
                if (ws && typeof ws.openSession === 'function') ws.openSession(s.id);
              } catch (err) { /* 打开失败不影响面板 */ }
              setListOpen(false);
            },
          },
            h('span', { className: 'n' }, s.title || String(s.id).slice(0, 6)),
            h('em', { 'data-s': st }, label));
        })),
      h('div', {
        ref: menuRef,
        className: 'pudding-menu',
        'data-open': menuOpen ? '1' : '0',
        onPointerDown: (e) => e.stopPropagation(),
        onContextMenu: (e) => e.preventDefault(),
      },
      h('div', { className: 'pudding-row' },
        h('b', null, '状态联动'),
        h('button', {
          className: 'pudding-toggle',
          'data-on': settings.link ? '1' : '0',
          onClick: () => update({ link: !settings.link }),
          'aria-label': '状态联动',
        })),
      h('div', { className: 'pudding-row' },
        h('b', null, '大小'),
        h('div', { className: 'pudding-seg' },
          [0.8, 1, 1.25].map((v) => h('button', {
            key: v,
            'data-on': Math.abs(settings.size - v) < 0.01 ? '1' : '0',
            onClick: () => update({ size: v }),
          }, v === 0.8 ? '小' : v === 1 ? '中' : '大')))),
      h('div', { className: 'pudding-row' },
        h('b', null, '台词气泡'),
        h('button', {
          className: 'pudding-toggle',
          'data-on': settings.lines ? '1' : '0',
          onClick: () => update({ lines: !settings.lines }),
          'aria-label': '台词气泡',
        })),
      h('div', { className: 'pudding-row' },
        h('b', null, '后台通知'),
        h('button', {
          className: 'pudding-toggle',
          'data-on': settings.notify ? '1' : '0',
          onClick: () => {
            const next = !settings.notify;
            update({ notify: next });
            if (next && typeof Notification !== 'undefined' && Notification.permission === 'default') {
              try { Notification.requestPermission(); } catch (e) { /* 忽略 */ }
            }
          },
          'aria-label': '后台通知',
        })),
      h('div', { className: 'pudding-row' },
        h('b', null, '提示音'),
        h('button', {
          className: 'pudding-toggle',
          'data-on': settings.sound ? '1' : '0',
          onClick: () => update({ sound: !settings.sound }),
          'aria-label': '提示音',
        })),
      h('div', { className: 'pudding-sep' }),
      h('div', {
        className: 'pudding-row',
        style: { cursor: 'pointer' },
        onClick: () => {
          try { window.localStorage.removeItem(POS_KEY); } catch (e) { /* 忽略 */ }
          posRef.current = null;
          setPos(null);
          setMenuOpen(false);
        },
      }, h('b', null, '回到右下角'), h('span', { style: { color: '#6F685D', fontSize: '11px' } }, '↩'))));
    }

    return {
      inject: ['slots', 'sessions', 'uiWorkspace', 'uiSession', 'uiSession.sessionStatus'],
      apply(ctx) {
        appCtx = ctx;
        // 轮询 uiSession 的当前绑定：running / 待审批。只读，不接管任何 UI。
        ctx.effect(() => {
          const read = () => {
            try {
              const ui = ctx.get('uiSession');
              if (!ui) return { state: 'idle', sessions: [] };
              const table = ui.sessionStatus;
              if (!table || typeof table.getSnapshot !== 'function') return { state: 'idle', sessions: [] };
              const snap = table.getSnapshot();
              const sessions = [];
              let titles = {};
              try {
                const svc = ctx.get('sessions');
                const byId = svc && svc.list && svc.list.getSnapshot && svc.list.getSnapshot().byId;
                if (byId) titles = byId;
              } catch (e) { /* 拿不到标题就显示短 id */ }
              if (snap && typeof snap.forEach === 'function') {
                snap.forEach((v, id) => {
                  if (!v) return;
                  const meta = titles[id] || {};
                  sessions.push({ id, ...v, title: meta.title || meta.name || '' });
                });
              }
              let state = 'idle';
              if (sessions.some((s) => s.pendingInteraction)) state = 'wait';
              else if (sessions.some((s) => s.completionFailed)) state = 'fail';
              else if (sessions.some((s) => s.running)) state = 'think';
              else if (sessions.some((s) => s.completionUnread)) state = 'done';
              return { state, sessions };
            } catch (err) {
              return { state: 'idle', sessions: [] };
            }
          };
          const timer = setInterval(() => {
            const r = read();
            sessionBus.set(r.sessions);
            petBus.set(r.state);
          }, 700);
          const first = read();
          sessionBus.set(first.sessions);
          petBus.set(first.state);
          return () => clearInterval(timer);
        });
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'dsh-pudding-pet',
          order: 40,
        }, Pet));
      },
    };
  },
});
