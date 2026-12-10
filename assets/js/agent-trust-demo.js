/* Interactive 5-stage Agent Trust protocol simulator for outreach.html.
   Vanilla JS, zero external dependencies, inherits CSS theme variables. */
(() => {
  'use strict';

  const root = document.getElementById('agent-trust-model');
  if (!root) return;

  const $ = (id) => document.getElementById(id);

  // Stage switching inside the demo panel (independent of main.js page tabs)
  const stageBtns = [...root.querySelectorAll('[data-demo-stage]')];
  const stagePanels = [...root.querySelectorAll('.demo-stage')];

  const selectStage = (stageId) => {
    stageBtns.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.demoStage === stageId));
    });
    stagePanels.forEach((panel) => {
      panel.classList.toggle('is-active', panel.id === `demo-stage-${stageId}`);
    });
  };

  stageBtns.forEach((btn) => {
    btn.addEventListener('click', () => selectStage(btn.dataset.demoStage));
  });

  const addLog = (boxId, cls, html) => {
    const box = $(boxId);
    const item = document.createElement('div');
    item.className = cls ? `demo-log-item ${cls}` : 'demo-log-item';
    item.innerHTML = html;
    box.prepend(item);
  };

  /* =====================================================================
     Shared 4-leaf MLS ratchet tree SVG renderer
     ===================================================================== */
  const renderRatchetTree = (svgId, cfg) => {
    const svg = $(svgId);
    const nodes = [
      { id: 'root', x: 270, y: 42, r: 25, label: cfg.rootLabel, sub: 'Epoch key', kind: 'root',
        info: `Root secret ${cfg.rootLabel}. Feeds the MLS group key. Computed by every active leaf in the tree.` },
      { id: 'pL', x: 145, y: 128, r: 21, label: cfg.pLLabel, sub: 'Left node', kind: 'internal',
        info: `Internal left node ${cfg.pLLabel}. Shared by active leaves on the left subtree (Alice, Bob).` },
      { id: 'pR', x: 395, y: 128, r: 21, label: cfg.pRLabel, sub: 'Right node', kind: 'internal',
        info: `Internal right node ${cfg.pRLabel}. Shared by active leaves on the right subtree (Carol, Dave).` },
      { id: 'A', x: 75, y: 222, r: 21, label: 'Alice', sub: cfg.aliceSub, kind: 'leaf', state: cfg.aliceState,
        info: cfg.aliceInfo },
      { id: 'B', x: 215, y: 222, r: 21, label: 'Bob', sub: 'Active', kind: 'leaf', state: 'ok',
        info: `Bob (active leaf). Holds a personal leaf key and computes path secrets up to ${cfg.rootLabel}.` },
      { id: 'C', x: 325, y: 222, r: 21, label: 'Carol', sub: 'Active', kind: 'leaf', state: 'ok',
        info: `Carol (active leaf). Holds a personal leaf key and computes path secrets up to ${cfg.rootLabel}.` },
      { id: 'D', x: 465, y: 222, r: 21, label: 'Dave', sub: 'Active', kind: 'leaf', state: 'ok',
        info: `Dave (active leaf). Holds a personal leaf key and computes path secrets up to ${cfg.rootLabel}.` },
    ];

    const edges = [
      ['root', 'pL', cfg.highlightPath],
      ['root', 'pR', false],
      ['pL', 'A', false],
      ['pL', 'B', cfg.highlightPath],
      ['pR', 'C', false],
      ['pR', 'D', false],
    ];

    const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
    let html = '';

    edges.forEach(([u, v, hi]) => {
      const a = byId[u];
      const b = byId[v];
      const dead = v === 'A' && cfg.aliceState === 'blank';
      const stroke = hi ? 'var(--ok)' : (dead ? 'var(--rule)' : 'var(--muted)');
      const dash = dead ? 'stroke-dasharray="5,4"' : '';
      const w = hi ? 3 : 1.5;
      html += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${stroke}" stroke-width="${w}" ${dash}/>`;
    });

    if (cfg.highlightPath) {
      html += '<text x="196" y="92" fill="var(--ok)" font-size="11" font-family="var(--mono)" font-weight="700">rotated direct path</text>';
    }
    if (cfg.leakPulse) {
      html += '<rect x="12" y="8" width="516" height="260" rx="2" fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-dasharray="6,4"/>';
      html += `<text x="270" y="263" text-anchor="middle" fill="var(--accent)" font-size="11" font-family="var(--mono)" font-weight="700">DISCORDANCE: Alice revoked on ledger yet still computes ${cfg.rootLabel}</text>`;
    }

    nodes.forEach((n) => {
      let fill = 'var(--paper)';
      let stroke = 'var(--ink)';
      let textFill = 'var(--ink)';
      if (n.kind === 'root') {
        fill = cfg.highlightPath ? 'var(--demo-ok-soft)' : 'var(--paper)';
        stroke = cfg.highlightPath ? 'var(--ok)' : 'var(--ink)';
      } else if (n.kind === 'internal' && cfg.highlightPath && n.id === 'pL') {
        fill = 'var(--demo-ok-soft)';
        stroke = 'var(--ok)';
      } else if (n.id === 'A') {
        if (n.state === 'leaking') { fill = 'var(--accent-soft)'; stroke = 'var(--accent)'; textFill = 'var(--accent)'; }
        else if (n.state === 'fenced') { fill = 'var(--demo-warn-soft)'; stroke = 'var(--demo-warn)'; textFill = 'var(--demo-warn)'; }
        else if (n.state === 'blank') { fill = 'var(--panel)'; stroke = 'var(--rule)'; textFill = 'var(--muted)'; }
      }
      html += `<g class="demo-svg-node" data-nid="${n.id}">
        <circle cx="${n.x}" cy="${n.y}" r="${n.r}" fill="${fill}" stroke="${stroke}" stroke-width="1.7"/>
        <text x="${n.x}" y="${n.y + 4}" text-anchor="middle" font-size="11.5" font-family="var(--mono)" font-weight="700" fill="${textFill}">${n.label}</text>
        <text x="${n.x}" y="${n.y + n.r + 13}" text-anchor="middle" font-size="10.5" font-family="var(--serif)" fill="var(--muted)">${n.sub}</text>
      </g>`;
    });

    svg.innerHTML = html;
    svg.querySelectorAll('.demo-svg-node').forEach((el) => {
      el.addEventListener('click', () => {
        const n = byId[el.dataset.nid];
        $(cfg.inspectorId).innerHTML = `<strong>${n.label} (${n.sub}):</strong> ${n.info}`;
      });
    });
  };

  /* =====================================================================
     Stage 1: Two Clocks Leak
     ===================================================================== */
  let s1 = {};
  const renderS1 = () => {
    $('s1-v').textContent = `v = ${s1.v}`;
    $('s1-e').textContent = `e = ${s1.e}`;
    $('s1-key-badge').textContent = `K(e${s1.e})`;
    $('s1-revoke-btn').disabled = !s1.aliceAuth;
    $('s1-repair-btn').disabled = !s1.aliceInTree;

    const agents = [
      { name: 'Alice', auth: s1.aliceAuth, inTree: s1.aliceInTree },
      { name: 'Bob', auth: true, inTree: true },
      { name: 'Carol', auth: true, inTree: true },
      { name: 'Dave', auth: true, inTree: true },
    ];
    $('s1-agents').innerHTML = agents.map((a) => `
      <div class="demo-agent">
        <div><div class="demo-agent-name">${a.name}</div><div class="demo-agent-meta">leaf: ${a.inTree ? `epoch e${s1.e}` : 'blanked'}</div></div>
        <span class="demo-badge ${a.auth ? 'ok' : 'bad'}">${a.auth ? 'Allowed' : 'Revoked'}</span>
      </div>`).join('');

    const discord = !s1.aliceAuth && s1.aliceInTree;
    renderRatchetTree('s1-tree', {
      rootLabel: `K(e${s1.e})`,
      pLLabel: s1.e === 0 ? 'N_L0' : 'N_L1',
      pRLabel: 'N_R0',
      aliceState: !s1.aliceInTree ? 'blank' : (discord ? 'leaking' : 'ok'),
      aliceSub: !s1.aliceInTree ? 'Evicted' : (discord ? 'Revoked, holds key' : 'Active'),
      aliceInfo: !s1.aliceInTree
        ? 'Alice was evicted in epoch 1. Her leaf is blanked and she cannot derive K(e1).'
        : (discord ? 'Alice is revoked on the permission ledger yet still sits in epoch 0 and computes K(e0).' : 'Alice is authorized and holds epoch 0.'),
      highlightPath: s1.e > 0,
      leakPulse: discord,
      inspectorId: 's1-inspector',
    });

    const st = $('s1-status');
    if (s1.leakSeen && discord) {
      st.className = 'demo-status bad';
      st.textContent = 'Leak: Bob encrypted under K(e0) while Alice was revoked at v = 1. Alice decrypted the message.';
    } else if (discord) {
      st.className = 'demo-status warn';
      st.textContent = 'Gap open: policy is v = 1 (Alice revoked) while the tree stays at e = 0. Send a message from Bob to see the leak.';
    } else if (!s1.aliceInTree) {
      st.className = 'demo-status ok';
      st.textContent = 'Alice is evicted in epoch e = 1. Future messages under K(e1) are unreadable to Alice.';
    } else {
      st.className = 'demo-status';
      st.textContent = 'Ready. All four agents are authorized at v = 0 and present in epoch 0.';
    }
  };

  const resetS1 = () => {
    s1 = { v: 0, e: 0, aliceAuth: true, aliceInTree: true, leakSeen: false };
    $('s1-log').innerHTML = '';
    addLog('s1-log', '', 'Initial state: all 4 agents authorized at v = 0 and present in epoch e = 0.');
    renderS1();
  };

  $('s1-reset-btn').addEventListener('click', resetS1);
  $('s1-revoke-btn').addEventListener('click', () => {
    s1.v += 1;
    s1.aliceAuth = false;
    addLog('s1-log', 'warn', `Ledger ticks to <strong>v = ${s1.v}</strong>: Alice is revoked. Without a release gate, the tree stays at epoch e = ${s1.e}.`);
    renderS1();
  });
  $('s1-send-btn').addEventListener('click', () => {
    if (!s1.aliceAuth && s1.aliceInTree) {
      s1.leakSeen = true;
      addLog('s1-log', 'bad', `<strong>Leak at the seam:</strong> Bob encrypts under K(e0). Alice is revoked at v = ${s1.v} yet still holds K(e0) and reads the plaintext.`);
    } else {
      addLog('s1-log', 'ok', `Bob encrypts under K(e${s1.e}). Only authorized readers decrypt.`);
    }
    renderS1();
  });
  $('s1-repair-btn').addEventListener('click', () => {
    s1.e += 1;
    s1.aliceInTree = false;
    s1.leakSeen = false;
    addLog('s1-log', 'ok', `Manual commit rotates the left path to <strong>K(e${s1.e})</strong> and blanks Alice. Past leaks remain exposed, while future epochs are isolated.`);
    renderS1();
  });

  /* =====================================================================
     Stage 2: Release Fence & Ratchet Tree Repair
     ===================================================================== */
  let s2 = {};
  const renderS2 = () => {
    $('s2-v').textContent = `v = ${s2.v}`;
    $('s2-e').textContent = `e* = ${s2.e}`;
    $('s2-key-badge').textContent = `K(e${s2.e})`;
    $('s2-revoke-btn').disabled = !s2.aliceAuth;
    $('s2-repair-btn').disabled = s2.fenceOpen;

    const f = $('s2-fence');
    if (s2.fenceOpen) {
      f.className = 'demo-fence is-open';
      f.textContent = 'GATE OPEN (tree roster subset of policy)';
    } else {
      f.className = 'demo-fence is-closed';
      f.textContent = 'GATE LOCKED (Rule F blocks releases)';
    }

    const agents = [
      { name: 'Alice', auth: s2.aliceAuth, inTree: s2.aliceInTree },
      { name: 'Bob', auth: true, inTree: true },
      { name: 'Carol', auth: true, inTree: true },
      { name: 'Dave', auth: true, inTree: true },
    ];
    $('s2-agents').innerHTML = agents.map((a) => `
      <div class="demo-agent">
        <div><div class="demo-agent-name">${a.name}</div><div class="demo-agent-meta">record: ${a.inTree ? (a.auth ? 'live' : 'dead') : 'removed'}</div></div>
        <span class="demo-badge ${a.auth ? 'ok' : 'bad'}">${a.auth ? 'Allowed' : 'Revoked'}</span>
      </div>`).join('');

    renderRatchetTree('s2-tree', {
      rootLabel: `K(e${s2.e})`,
      pLLabel: s2.e === 0 ? 'N_L0' : 'N_L1*',
      pRLabel: 'N_R0',
      aliceState: !s2.aliceInTree ? 'blank' : (s2.fenceOpen ? 'ok' : 'fenced'),
      aliceSub: !s2.aliceInTree ? 'Evicted' : (s2.fenceOpen ? 'Active' : 'Fenced'),
      aliceInfo: !s2.aliceInTree
        ? 'Repair evicted Alice and rotated Bob -> N_L1* -> K(e1). Alice cannot derive K(e1).'
        : (s2.fenceOpen ? 'Alice holds a live roster record in epoch 0.' : 'Alice has a dead record. The release gate locked atomically so no message leaves under K(e0).'),
      highlightPath: s2.e > 0,
      leakPulse: false,
      inspectorId: 's2-inspector',
    });
  };

  const resetS2 = () => {
    s2 = { v: 0, e: 0, aliceAuth: true, aliceInTree: true, fenceOpen: true };
    $('s2-log').innerHTML = '';
    addLog('s2-log', 'ok', 'Initialized: v = 0, canonical epoch e* = 0, release gate open.');
    $('s2-status').className = 'demo-status ok';
    $('s2-status').textContent = 'Gate open at cut v = 0, epoch e* = 0. Concordance holds.';
    renderS2();
  };

  $('s2-reset-btn').addEventListener('click', resetS2);
  $('s2-revoke-btn').addEventListener('click', () => {
    s2.v += 1;
    s2.aliceAuth = false;
    s2.fenceOpen = false;
    $('s2-status').className = 'demo-status warn';
    $('s2-status').textContent = 'Revocation fired at v = 1: Alice record marked dead and release gate locked atomically.';
    addLog('s2-log', 'warn', '<strong>Gate locked:</strong> Alice revoked at v = 1 in the same atomic step.');
    renderS2();
  });
  $('s2-send-btn').addEventListener('click', () => {
    const st = $('s2-status');
    if (!s2.fenceOpen) {
      st.className = 'demo-status ok';
      st.textContent = 'Blocked safely: gate is locked, so Bob cannot release under stale key K(e0). Zero leak.';
      addLog('s2-log', 'ok', `<strong>Release blocked:</strong> gate is locked at v = ${s2.v}.`);
    } else {
      st.className = 'demo-status ok';
      st.textContent = `Concordant release: salted certificate signed at cut v = ${s2.v}, epoch e* = ${s2.e}.`;
      addLog('s2-log', 'ok', `<strong>Released (v = ${s2.v}, e${s2.e}):</strong> salted stamp signed. ${s2.aliceInTree ? 'All 4 members authorized.' : `Alice cannot compute K(e${s2.e}).`}`);
    }
  });
  $('s2-repair-btn').addEventListener('click', () => {
    s2.e += 1;
    s2.aliceInTree = false;
    s2.fenceOpen = true;
    $('s2-status').className = 'demo-status ok';
    $('s2-status').textContent = `Repair complete: Alice evicted, path rotated to K(e${s2.e}), gate unlocked.`;
    addLog('s2-log', 'ok', `<strong>Tree repaired:</strong> Alice leaf blanked, path rotated to <strong>K(e${s2.e})</strong>, gate reopened.`);
    renderS2();
  });
  $('s2-guess-bad').addEventListener('click', () => {
    addLog('s2-log', 'bad', '<strong>Unsalted fingerprint leak:</strong> attacker hashes "YES" or "NO" and matches the public stamp without breaking MLS.');
  });
  $('s2-guess-good').addEventListener('click', () => {
    addLog('s2-log', 'ok', '<strong>Salted stamp defense:</strong> secret random salt travels inside the ciphertext and enters the stamp hash, defeating offline guessing.');
  });

  /* =====================================================================
     Stage 3: Unplug Bob (Offline Leases & Causal Views)
     ===================================================================== */
  let s3 = { mode: 'lease', relayed: false, lastAction: 'idle' };

  const renderS3 = () => {
    const t = Number($('s3-time').value);
    const delta = Number($('s3-delta').value);
    const tr = 4;
    const revokedNow = s3.mode === 'causal' || t >= tr;
    const leaseExpired = s3.mode === 'lease' && t >= delta;
    const bobBlocks = leaseExpired || (s3.mode === 'causal' && s3.relayed);

    $('s3-time-val').textContent = `t = ${t}s`;
    $('s3-delta-val').textContent = `${delta}s`;

    if (s3.mode === 'lease') {
      const rem = Math.max(0, delta - t);
      $('s3-lease-rem').textContent = rem > 0 ? `${rem}s left` : 'EXPIRED';
      $('s3-lease-label').textContent = leaseExpired
        ? 'Timed ticket: expired (sends blocked)'
        : (revokedNow ? 'Timed ticket: valid (bounded stale window)' : 'Timed ticket: valid (Alice allowed)');
      const bar = $('s3-lease-bar');
      bar.style.width = `${Math.max(3, (rem / delta) * 100)}%`;
      bar.style.background = leaseExpired ? 'var(--accent)' : (revokedNow ? 'var(--demo-warn)' : 'var(--ok)');
    }

    const svg = $('s3-network');
    let html = '';
    const lx = 270;
    const ly = 42;
    const bob = { x: 108, y: 164 };
    const carol = { x: 332, y: 164 };
    const dave = { x: 462, y: 164 };
    const alice = { x: 240, y: 252 };

    html += `<line x1="${lx + 30}" y1="${ly + 22}" x2="${carol.x}" y2="${carol.y - 24}" stroke="var(--ok)" stroke-width="1.6"/>`;
    html += `<line x1="${lx + 65}" y1="${ly + 22}" x2="${dave.x}" y2="${dave.y - 24}" stroke="var(--ok)" stroke-width="1.6"/>`;
    html += `<text x="392" y="94" font-size="10.5" font-family="var(--mono)" fill="var(--ok)">online (${revokedNow ? 'v = 1' : 'v = 0'})</text>`;

    html += `<line x1="${lx - 45}" y1="${ly + 22}" x2="${bob.x}" y2="${bob.y - 24}" stroke="var(--accent)" stroke-width="1.6" stroke-dasharray="5,5"/>`;
    html += '<text x="148" y="94" text-anchor="middle" font-size="10.5" font-family="var(--mono)" font-weight="700" fill="var(--accent)">LINK DOWN (offline)</text>';

    if (s3.mode === 'causal' && s3.relayed) {
      html += `<line x1="${carol.x - 28}" y1="${carol.y}" x2="${bob.x + 29}" y2="${bob.y}" stroke="var(--ok)" stroke-width="2.2"/>`;
      html += `<polygon points="${bob.x + 29},${bob.y} ${bob.x + 39},${bob.y - 5} ${bob.x + 39},${bob.y + 5}" fill="var(--ok)"/>`;
      html += `<text x="220" y="${bob.y - 9}" text-anchor="middle" font-size="10.5" font-family="var(--mono)" font-weight="700" fill="var(--ok)">honest msg + signed v = 1</text>`;
    }

    const showWire = s3.lastAction === 'sent-stale' || s3.lastAction === 'receiver-myth';
    if (showWire) {
      html += `<path d="M ${bob.x + 22} ${bob.y + 18} Q 220 214 ${carol.x - 20} ${carol.y + 18}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="5,3"/>`;
      html += `<line x1="224" y1="201" x2="${alice.x}" y2="${alice.y - 22}" stroke="var(--accent)" stroke-width="2"/>`;
      html += '<text x="224" y="196" text-anchor="middle" font-size="10.5" font-family="var(--mono)" font-weight="700" fill="var(--accent)">ciphertext under K(e0) tapped</text>';
      if (s3.lastAction === 'receiver-myth') {
        html += `<text x="${carol.x}" y="${carol.y + 42}" text-anchor="middle" font-size="10.5" font-family="var(--mono)" font-weight="700" fill="var(--demo-warn)">Carol drops msg (too late)</text>`;
      }
    } else if (s3.lastAction === 'sent-ok') {
      html += `<path d="M ${bob.x + 22} ${bob.y + 16} Q 220 208 ${carol.x - 20} ${carol.y + 16}" fill="none" stroke="var(--ok)" stroke-width="1.8"/>`;
      html += '<text x="220" y="201" text-anchor="middle" font-size="10.5" font-family="var(--mono)" font-weight="700" fill="var(--ok)">concordant msg (t &lt; 4s)</text>';
    }

    const ledStroke = revokedNow ? 'var(--accent)' : 'var(--ink)';
    const ledFill = revokedNow ? 'var(--accent-soft)' : 'var(--paper)';
    html += `<rect x="${lx - 118}" y="${ly - 22}" width="236" height="44" rx="2" fill="${ledFill}" stroke="${ledStroke}" stroke-width="1.7"/>`;
    html += `<text x="${lx}" y="${ly - 3}" text-anchor="middle" font-size="11.5" font-family="var(--mono)" font-weight="700" fill="var(--ink)">Permission Ledger (${revokedNow ? 'v = 1' : 'v = 0'})</text>`;
    html += `<text x="${lx}" y="${ly + 14}" text-anchor="middle" font-size="10.5" font-family="var(--serif)" fill="${revokedNow ? 'var(--accent)' : 'var(--muted)'}">${revokedNow ? 'Alice revoked on ledger' : 'All 4 agents allowed'}</text>`;

    const bobFill = bobBlocks ? 'var(--demo-ok-soft)' : (revokedNow ? 'var(--demo-warn-soft)' : 'var(--paper)');
    const bobStroke = bobBlocks ? 'var(--ok)' : (revokedNow ? 'var(--demo-warn)' : 'var(--ink)');
    const bobSub = s3.mode === 'lease'
      ? (leaseExpired ? 'Ticket expired' : 'Ticket v=0, K(e0)')
      : (s3.relayed ? 'View v=1 (blocks)' : 'View v=0, K(e0)');
    html += `<circle cx="${bob.x}" cy="${bob.y}" r="24" fill="${bobFill}" stroke="${bobStroke}" stroke-width="1.8"/>`;
    html += `<text x="${bob.x}" y="${bob.y + 4}" text-anchor="middle" font-size="11.5" font-family="var(--mono)" font-weight="700" fill="var(--ink)">Bob</text>`;
    html += `<text x="${bob.x}" y="${bob.y + 38}" text-anchor="middle" font-size="10" font-family="var(--mono)" fill="${bobStroke}" font-weight="700">${bobSub}</text>`;

    [{ n: 'Carol', p: carol }, { n: 'Dave', p: dave }].forEach(({ n, p }) => {
      html += `<circle cx="${p.x}" cy="${p.y}" r="21" fill="var(--demo-ok-soft)" stroke="var(--ok)" stroke-width="1.6"/>`;
      html += `<text x="${p.x}" y="${p.y + 4}" text-anchor="middle" font-size="11.5" font-family="var(--mono)" font-weight="700" fill="var(--ink)">${n}</text>`;
      html += `<text x="${p.x}" y="${p.y + 35}" text-anchor="middle" font-size="10" font-family="var(--mono)" fill="var(--muted)">online ${revokedNow ? 'v=1' : 'v=0'}</text>`;
    });

    const alFill = showWire ? 'var(--accent-soft)' : (revokedNow ? 'var(--panel)' : 'var(--paper)');
    const alStroke = revokedNow ? 'var(--accent)' : 'var(--ink)';
    html += `<circle cx="${alice.x}" cy="${alice.y}" r="21" fill="${alFill}" stroke="${alStroke}" stroke-width="${showWire ? 2.4 : 1.5}"/>`;
    html += `<text x="${alice.x}" y="${alice.y + 4}" text-anchor="middle" font-size="11.5" font-family="var(--mono)" font-weight="700" fill="${alStroke}">Alice</text>`;
    html += `<text x="${alice.x}" y="${alice.y + 34}" text-anchor="middle" font-size="10" font-family="var(--mono)" fill="${alStroke}">${showWire ? 'DECRYPTS VIA K(e0)' : (revokedNow ? 'Revoked (holds K(e0))' : 'Allowed, holds K(e0)')}</text>`;

    svg.innerHTML = html;

    const ex = $('s3-explain');
    if (s3.mode === 'lease') {
      if (!revokedNow) {
        ex.innerHTML = '<strong>Before revocation (t &lt; 4s):</strong> Alice is still allowed on both the ledger and Bob timed ticket.';
      } else if (!leaseExpired) {
        ex.innerHTML = `<strong>Bounded stale window (4s &le; t &lt; ${delta}s):</strong> Bob is offline, so his ticket still clears sends under K(e0). Exposure ends automatically once t reaches Delta = ${delta}s.`;
      } else {
        ex.innerHTML = `<strong>Ticket expired (t &ge; ${delta}s):</strong> Bob local clock check stops offline encryption automatically.`;
      }
    } else {
      ex.innerHTML = s3.relayed
        ? '<strong>Causal exclusion active:</strong> Carol honest message carried signed view v = 1 to Bob. Bob merges max(0, 1) = 1 and refuses stale encryption under K(e0).'
        : '<strong>Before honest contact:</strong> No honest peer update has reached Bob. Without a ledger link or clock, no available offline protocol can detect Alice revocation.';
    }
  };

  const setS3Mode = (m) => {
    s3.mode = m;
    s3.lastAction = 'idle';
    $('s3-mode-lease').className = m === 'lease' ? 'demo-btn primary' : 'demo-btn';
    $('s3-mode-causal').className = m === 'causal' ? 'demo-btn primary' : 'demo-btn';
    $('s3-lease-controls').style.display = m === 'lease' ? 'block' : 'none';
    $('s3-causal-controls').style.display = m === 'causal' ? 'block' : 'none';
    $('s3-mode-badge').textContent = m === 'lease' ? 'Lease ticket' : 'Causal view';
    $('s3-status').className = 'demo-status';
    $('s3-status').textContent = m === 'lease'
      ? 'Slide elapsed time past revocation (4s) and expiry (Delta), then send from Bob.'
      : 'Toggle Carol honest peer relay, then send from Bob.';
    renderS3();
  };

  const resetS3 = () => {
    s3 = { mode: 'lease', relayed: false, lastAction: 'idle' };
    $('s3-time').value = 2;
    $('s3-delta').value = 10;
    $('s3-relay-btn').textContent = 'Carol sends honest message to Bob (signed v = 1)';
    setS3Mode('lease');
  };

  $('s3-reset-btn').addEventListener('click', resetS3);
  $('s3-mode-lease').addEventListener('click', () => setS3Mode('lease'));
  $('s3-mode-causal').addEventListener('click', () => setS3Mode('causal'));
  $('s3-time').addEventListener('input', () => { s3.lastAction = 'idle'; renderS3(); });
  $('s3-delta').addEventListener('input', () => { s3.lastAction = 'idle'; renderS3(); });
  $('s3-relay-btn').addEventListener('click', () => {
    s3.relayed = !s3.relayed;
    s3.lastAction = 'idle';
    $('s3-relay-btn').textContent = s3.relayed
      ? 'Withhold Carol honest message'
      : 'Carol sends honest message to Bob (signed v = 1)';
    renderS3();
  });
  $('s3-send-btn').addEventListener('click', () => {
    const st = $('s3-status');
    if (s3.mode === 'lease') {
      const t = Number($('s3-time').value);
      const delta = Number($('s3-delta').value);
      if (t >= delta) {
        s3.lastAction = 'blocked';
        st.className = 'demo-status ok';
        st.textContent = `Ticket expired (t = ${t}s >= ${delta}s): Bob refuses offline encryption. Staleness bound enforced.`;
      } else if (t >= 4) {
        s3.lastAction = 'sent-stale';
        st.className = 'demo-status warn';
        st.textContent = `Sent under lease cut v = 0 (t = ${t}s): Alice decrypts K(e0) during this bounded window, ending strictly before ${delta}s.`;
      } else {
        s3.lastAction = 'sent-ok';
        st.className = 'demo-status ok';
        st.textContent = `Sent under lease cut v = 0 (t = ${t}s): Alice is not yet revoked.`;
      }
    } else if (s3.relayed) {
      s3.lastAction = 'blocked';
      st.className = 'demo-status ok';
      st.textContent = 'Causally excluded: signed view v = 1 arrived from Carol, blocking encryption under stale key K(e0).';
    } else {
      s3.lastAction = 'sent-stale';
      st.className = 'demo-status warn';
      st.textContent = 'Sent under causal cut v = 0: no honest update has reached Bob yet, so Alice decrypts K(e0). Optimal without clocks.';
    }
    renderS3();
  });
  $('s3-myth-btn').addEventListener('click', () => {
    s3.lastAction = 'receiver-myth';
    $('s3-status').className = 'demo-status bad';
    $('s3-status').textContent = 'Impossibility: even when Carol drops the stale message at arrival, Alice already tapped the ciphertext on the wire and decrypted K(e0).';
    renderS3();
  });

  /* =====================================================================
     Stage 4: Multiple Groups & Pending Commit Recovery (Rules 8)
     ===================================================================== */
  let s4 = {};
  const renderS4Fsm = () => {
    const svg = $('s4-fsm');
    const states = [
      { id: 'OPEN', x: 85, y: 100, w: 118, h: 52, title: 'OPEN', sub: `Parent e${s4.alphaEpoch} live` },
      { id: 'CLOSED', x: 265, y: 100, w: 124, h: 52, title: 'FENCED', sub: `Hold parent e${s4.alphaEpoch}` },
      { id: 'PENDING', x: 445, y: 100, w: 138, h: 52, title: 'PENDING', sub: 'Await confirms' },
    ];
    let html = '';
    html += '<line x1="145" y1="88" x2="200" y2="88" stroke="var(--demo-warn)" stroke-width="1.6"/>';
    html += '<text x="172" y="79" text-anchor="middle" font-size="10" font-family="var(--mono)" fill="var(--demo-warn)" font-weight="700">Fence all</text>';
    html += '<line x1="328" y1="88" x2="373" y2="88" stroke="var(--accent)" stroke-width="1.6"/>';
    html += '<text x="351" y="79" text-anchor="middle" font-size="10" font-family="var(--mono)" fill="var(--accent)" font-weight="700">Stage</text>';
    html += '<path d="M 445 128 Q 355 178 265 128" fill="none" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="4,3"/>';
    html += '<text x="355" y="172" text-anchor="middle" font-size="10" font-family="var(--mono)" fill="var(--ink)">Replace (parent e0 preserved)</text>';
    html += '<path d="M 445 72 Q 265 12 85 72" fill="none" stroke="var(--ok)" stroke-width="1.6"/>';
    html += '<text x="265" y="28" text-anchor="middle" font-size="10" font-family="var(--mono)" fill="var(--ok)" font-weight="700">All continuing admins confirm -> Merge &amp; Open</text>';

    states.forEach((s) => {
      const act = s.id === s4.fsmState;
      const fill = act ? (s.id === 'OPEN' ? 'var(--demo-ok-soft)' : (s.id === 'CLOSED' ? 'var(--demo-warn-soft)' : 'var(--accent-soft)')) : 'var(--paper)';
      const stroke = act ? (s.id === 'OPEN' ? 'var(--ok)' : (s.id === 'CLOSED' ? 'var(--demo-warn)' : 'var(--accent)')) : 'var(--rule)';
      html += `<rect x="${s.x - s.w / 2}" y="${s.y - s.h / 2}" width="${s.w}" height="${s.h}" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="${act ? 2.2 : 1.3}"/>`;
      html += `<text x="${s.x}" y="${s.y - 3}" text-anchor="middle" font-size="12" font-family="var(--mono)" font-weight="700" fill="var(--ink)">${s.title}</text>`;
      html += `<text x="${s.x}" y="${s.y + 13}" text-anchor="middle" font-size="10.5" font-family="var(--serif)" fill="var(--muted)">${s.sub}</text>`;
    });
    svg.innerHTML = html;
  };

  const renderS4 = () => {
    const af = $('s4-alpha-fence');
    af.textContent = s4.alphaFenceOpen ? 'OPEN' : (s4.pending !== 'none' ? 'PENDING' : 'CLOSED');
    af.className = `demo-badge ${s4.alphaFenceOpen ? 'ok' : (s4.pending !== 'none' ? 'bad' : 'warn')}`;

    $('s4-alpha-roster').textContent = `${s4.alphaAliceInTree ? 'Alice, ' : ''}Bob (Admin), Carol (Admin)`;
    $('s4-alpha-epoch').textContent = `Epoch e${s4.alphaEpoch} | Pending: ${s4.pending === 'none' ? 'none' : (s4.pending === 'good' ? 'readable repair' : 'unreadable commit')}`;
    $('s4-beta-roster').textContent = `${s4.reassigned ? 'Alice, ' : ''}Bob (Admin), Dave`;

    $('s4-reparent-btn').disabled = s4.reassigned;
    const canStage = !s4.alphaFenceOpen && s4.pending === 'none';
    $('s4-stage-good').disabled = !canStage;
    $('s4-stage-bad').disabled = !canStage;
    $('s4-confirm-btn').disabled = s4.pending !== 'good';
    $('s4-replace-btn').disabled = s4.pending === 'none';
    renderS4Fsm();
  };

  const setS4Mode = (r8) => {
    $('s4-r8-btn').className = r8 ? 'demo-btn primary' : 'demo-btn';
    $('s4-naive-btn').className = !r8 ? 'demo-btn danger' : 'demo-btn';
    $('s4-mode-desc').textContent = r8
      ? 'Atomic multi group fencing: every policy event checks and fences every affected group atomically, including its own context group.'
      : 'Naive mode: reassignment updates only the target group and forgets to lock Project Alpha.';
    s4 = { rules8: r8, reassigned: false, alphaFenceOpen: true, alphaAliceInTree: true, alphaEpoch: 0, pending: 'none', fsmState: 'OPEN' };
    $('s4-log').innerHTML = '';
    addLog('s4-log', '', `Switched to ${r8 ? 'Atomic Fencing' : 'Naive Fencing'} mode and reset both trees.`);
    $('s4-status').className = 'demo-status ok';
    $('s4-status').textContent = 'Both groups open. Reassign Alice to compare naive fencing against atomic multi group fencing.';
    renderS4();
  };

  $('s4-reset-btn').addEventListener('click', () => setS4Mode(true));
  $('s4-r8-btn').addEventListener('click', () => setS4Mode(true));
  $('s4-naive-btn').addEventListener('click', () => setS4Mode(false));
  $('s4-reparent-btn').addEventListener('click', () => {
    s4.reassigned = true;
    const st = $('s4-status');
    if (s4.rules8) {
      s4.alphaFenceOpen = false;
      s4.fsmState = 'CLOSED';
      st.className = 'demo-status warn';
      st.textContent = 'Project Alpha locked atomically. Stage either a readable or an unreadable repair commit.';
      addLog('s4-log', 'warn', '<strong>Reassign Alice (atomic fencing):</strong> Alice lost Project Alpha scope; Alpha locked atomically.');
    } else {
      st.className = 'demo-status bad';
      st.textContent = 'Cross group fault: Alice lost Project Alpha scope, yet Alpha stayed open. Send an Alpha message to observe the leak.';
      addLog('s4-log', 'bad', '<strong>Naive reassign:</strong> Project Alpha gate remained open.');
    }
    renderS4();
  });
  $('s4-send-alpha').addEventListener('click', () => {
    const st = $('s4-status');
    if (!s4.alphaFenceOpen) {
      st.className = 'demo-status ok';
      st.textContent = 'Safe: Project Alpha is locked or pending; no stale ciphertext leaves Alpha.';
      addLog('s4-log', 'ok', 'Alpha release blocked safely while gate is not open.');
    } else if (s4.reassigned && s4.alphaAliceInTree) {
      st.className = 'demo-status bad';
      st.textContent = 'Cross group leak: Alice was reassigned out of Alpha yet decrypted a fresh Alpha message.';
      addLog('s4-log', 'bad', '<strong>Cross group leak:</strong> Alice decrypted Project Alpha message after reassignment.');
    } else {
      st.className = 'demo-status ok';
      st.textContent = 'Concordant release: only authorized Project Alpha members decrypt.';
      addLog('s4-log', 'ok', `Concordant Alpha release at epoch e${s4.alphaEpoch}.`);
    }
  });
  $('s4-stage-good').addEventListener('click', () => {
    s4.pending = 'good';
    s4.fsmState = 'PENDING';
    $('s4-status').className = 'demo-status ok';
    $('s4-status').textContent = 'Readable repair staged. Bob and Carol verify locally without merging early, then confirm to open.';
    addLog('s4-log', '', '<strong>Staged readable commit:</strong> Bob and Carol can decrypt the path; awaiting confirmations.');
    renderS4();
  });
  $('s4-stage-bad').addEventListener('click', () => {
    s4.pending = 'bad';
    s4.fsmState = 'PENDING';
    $('s4-status').className = 'demo-status warn';
    $('s4-status').textContent = 'Unreadable commit staged: Carol cannot decrypt it, so she withholds confirmation. Click Replace to recover from shared parent e0.';
    addLog('s4-log', 'warn', '<strong>Staged corrupt commit:</strong> sequencer saw valid public syntax, yet Carol cannot decrypt it. Delayed merge preserves parent e0.');
    renderS4();
  });
  $('s4-confirm-btn').addEventListener('click', () => {
    s4.alphaEpoch += 1;
    s4.alphaAliceInTree = false;
    s4.pending = 'none';
    s4.alphaFenceOpen = true;
    s4.fsmState = 'OPEN';
    $('s4-status').className = 'demo-status ok';
    $('s4-status').textContent = `Opened at epoch e${s4.alphaEpoch}: both continuing admins confirmed. Alice evicted cleanly.`;
    addLog('s4-log', 'ok', `<strong>Confirmed and opened:</strong> both continuing admins merged epoch e${s4.alphaEpoch}.`);
    renderS4();
  });
  $('s4-replace-btn').addEventListener('click', () => {
    s4.pending = 'none';
    s4.fsmState = 'CLOSED';
    $('s4-status').className = 'demo-status ok';
    $('s4-status').textContent = 'Recovered cleanly: unreadable pending commit replaced while both admins still hold shared parent e0.';
    addLog('s4-log', 'ok', '<strong>Replaced pending commit:</strong> Bob and Carol remained aligned on parent e0.');
    renderS4();
  });

  /* =====================================================================
     Stage 5: Quantum Binary Detectors & Exact Theorem 1 Calculator
     ===================================================================== */
  let s5 = { mode: 'binary', fired: false };

  const renderS5Viz = () => {
    const svg = $('s5-viz');
    const collapsed = s5.fired && s5.mode === 'classical';
    const survived = s5.fired && s5.mode === 'binary';
    let html = '';

    html += '<rect x="14" y="28" width="136" height="164" rx="2" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.4"/>';
    html += '<text x="82" y="52" text-anchor="middle" font-size="11" font-family="var(--mono)" font-weight="700" fill="var(--ink)">Quantum query</text>';
    html += '<text x="82" y="70" text-anchor="middle" font-size="10.5" font-family="var(--mono)" fill="var(--muted)">sum_x a_x |x&gt;</text>';
    html += '<path d="M 30 122 Q 48 86 66 122 T 102 122 T 134 122" fill="none" stroke="var(--ink)" stroke-width="2.2"/>';
    html += '<text x="82" y="174" text-anchor="middle" font-size="10.5" font-family="var(--serif)" fill="var(--muted)">Superposition intact</text>';

    const midFill = s5.mode === 'binary' ? 'var(--demo-ok-soft)' : 'var(--accent-soft)';
    const midStroke = s5.mode === 'binary' ? 'var(--ok)' : 'var(--accent)';
    html += `<rect x="190" y="28" width="160" height="164" rx="2" fill="${midFill}" stroke="${midStroke}" stroke-width="1.7"/>`;
    html += `<text x="270" y="52" text-anchor="middle" font-size="11" font-family="var(--mono)" font-weight="700" fill="${midStroke}">${s5.mode === 'binary' ? 'Binary detector' : 'Full query read'}</text>`;
    html += `<text x="270" y="80" text-anchor="middle" font-size="10.5" font-family="var(--serif)" fill="var(--ink)">${s5.mode === 'binary' ? 'Coarse yes/no check:' : 'Which path read:'}</text>`;
    html += `<text x="270" y="98" text-anchor="middle" font-size="10.5" font-family="var(--mono)" fill="var(--muted)">${s5.mode === 'binary' ? 'x in Hidden?' : 'exact input x?'}</text>`;
    html += `<text x="270" y="136" text-anchor="middle" font-size="10.5" font-family="var(--mono)" font-weight="700" fill="${midStroke}">${s5.fired ? (s5.mode === 'binary' ? 'Outcome: 0 (silent)' : 'Collapsed to 1 state') : 'Armed'}</text>`;
    html += `<text x="270" y="174" text-anchor="middle" font-size="10.5" font-family="var(--serif)" fill="var(--muted)">${s5.mode === 'binary' ? 'Disturbance: sqrt(Pr)' : 'Destroys interference'}</text>`;

    const outFill = collapsed ? 'var(--accent-soft)' : (survived ? 'var(--demo-ok-soft)' : 'var(--paper)');
    const outStroke = collapsed ? 'var(--accent)' : (survived ? 'var(--ok)' : 'var(--rule)');
    html += `<rect x="390" y="28" width="136" height="164" rx="2" fill="${outFill}" stroke="${outStroke}" stroke-width="1.7"/>`;
    html += '<text x="458" y="52" text-anchor="middle" font-size="11" font-family="var(--mono)" font-weight="700" fill="var(--ink)">Post oracle state</text>';
    if (collapsed) {
      html += '<line x1="414" y1="122" x2="502" y2="122" stroke="var(--accent)" stroke-width="1.8"/>';
      html += '<line x1="458" y1="86" x2="458" y2="122" stroke="var(--accent)" stroke-width="3"/>';
      html += '<text x="458" y="156" text-anchor="middle" font-size="10.5" font-family="var(--mono)" font-weight="700" fill="var(--accent)">Wave collapsed</text>';
      html += '<text x="458" y="174" text-anchor="middle" font-size="10.5" font-family="var(--serif)" fill="var(--accent)">Reduction fails</text>';
    } else {
      html += `<path d="M 406 122 Q 424 86 442 122 T 478 122 T 510 122" fill="none" stroke="${survived ? 'var(--ok)' : 'var(--muted)'}" stroke-width="2.2"/>`;
      html += `<text x="458" y="156" text-anchor="middle" font-size="10.5" font-family="var(--mono)" font-weight="700" fill="${survived ? 'var(--ok)' : 'var(--muted)'}">${survived ? 'Exact resampling' : 'Awaiting query'}</text>`;
      html += `<text x="458" y="174" text-anchor="middle" font-size="10.5" font-family="var(--serif)" fill="var(--muted)">${survived ? 'Reduction holds' : 'Fire query'}</text>`;
    }

    html += '<line x1="151" y1="110" x2="188" y2="110" stroke="var(--muted)" stroke-width="1.5"/>';
    html += '<line x1="351" y1="110" x2="388" y2="110" stroke="var(--muted)" stroke-width="1.5"/>';
    svg.innerHTML = html;
  };

  const log2Sum = (exps) => {
    const m = Math.max(...exps);
    let sum = 0;
    exps.forEach((e) => { sum += 2 ** (e - m); });
    return m + Math.log2(sum);
  };

  const renderS5Bounds = () => {
    const n = Number($('s5-n').value);
    const epsBits = Number($('s5-eps').value);
    const logq = Number($('s5-q').value);
    const logN = Number($('s5-N').value);
    $('s5-n-val').textContent = `${n} bit`;
    $('s5-eps-val').textContent = `${epsBits} bit`;
    $('s5-q-val').textContent = `2^${logq}`;
    $('s5-N-val').textContent = `2^${logN}`;

    const kappa = 2;
    const logK = 2 * logN;
    const logEps = -epsBits;
    const classExp = 1 + 2 * logN + logEps;

    const log9q4N = log2Sum([Math.log2(9) + logq, Math.log2(4) + logN]);
    const logEtaG = Math.log2(2 * kappa) + logN + log9q4N - n;
    const logDcoll = Math.log2(2 * (1 + kappa)) + 2 * logN - n;
    const logGamma = log2Sum([Math.log2(1.5) + logK + logEps, logEtaG, logDcoll]);

    const logMeas = log2Sum([logq, 1 + logN, 0]);
    const logSqrtTerm = 1 + 0.5 * (logMeas + logGamma);
    const quantExp = log2Sum([logK + logEps, logDcoll, logSqrtTerm]);

    const fmt = (e) => (e >= 0 ? 'VACUOUS (>= 1)' : `2^(${e.toFixed(2)})`);
    $('s5-class-bound').textContent = fmt(classExp);
    $('s5-quant-bound').textContent = fmt(quantExp);

    const cMargin = Math.max(0, -classExp);
    const qMargin = Math.max(0, -quantExp);
    const cBar = $('s5-class-bar');
    const qBar = $('s5-quant-bar');
    cBar.style.width = `${Math.max(4, Math.min(100, (cMargin / 192) * 100))}%`;
    cBar.style.background = cMargin < 20 ? 'var(--accent)' : 'var(--ok)';
    qBar.style.width = `${quantExp >= 0 ? 4 : Math.max(6, Math.min(100, (qMargin / 192) * 100))}%`;
    qBar.style.background = quantExp >= 0 ? 'var(--accent)' : (qMargin < 30 ? 'var(--demo-warn)' : 'var(--ink)');

    const note = $('s5-bound-note');
    if (quantExp >= 0) {
      note.innerHTML = `<strong>Bound vacuous:</strong> the square root loss exhausts the margin (find bound Gamma = <span class="demo-mono">${fmt(logGamma)}</span>). Increase IND-CCA security or n.`;
    } else {
      note.innerHTML = `<strong>Theorem 1 breakdown:</strong> find bound Gamma = <span class="demo-mono">${fmt(logGamma)}</span>. Paying one square root across <span class="demo-mono">q + 2N + 1</span> binary measurements moves the margin from <span class="demo-mono">${cMargin.toFixed(1)}</span> bits classically to <span class="demo-mono">${qMargin.toFixed(1)}</span> bits in the QROM.`;
    }
  };

  const setS5Mode = (m) => {
    s5.mode = m;
    s5.fired = false;
    $('s5-binary-btn').className = m === 'binary' ? 'demo-btn primary' : 'demo-btn';
    $('s5-classic-btn').className = m === 'classical' ? 'demo-btn danger' : 'demo-btn';
    $('s5-status').className = 'demo-status';
    $('s5-status').textContent = m === 'binary'
      ? 'Binary detector armed: asks only whether the query register touches any hidden seed.'
      : 'Classical full measurement armed: attempts to read the exact query input in superposition.';
    renderS5Viz();
  };

  const resetS5 = () => {
    s5 = { mode: 'binary', fired: false };
    $('s5-n').value = 384;
    $('s5-eps').value = 192;
    $('s5-q').value = 64;
    $('s5-N').value = 20;
    setS5Mode('binary');
    renderS5Bounds();
  };

  $('s5-reset-btn').addEventListener('click', resetS5);
  $('s5-binary-btn').addEventListener('click', () => setS5Mode('binary'));
  $('s5-classic-btn').addEventListener('click', () => setS5Mode('classical'));
  $('s5-fire-btn').addEventListener('click', () => {
    s5.fired = true;
    const st = $('s5-status');
    if (s5.mode === 'classical') {
      st.className = 'demo-status bad';
      st.textContent = 'Proof broken: reading the exact query input collapsed the quantum superposition.';
    } else {
      st.className = 'demo-status ok';
      st.textContent = 'No click (outcome 0): superposition survives intact, paying only one square root cost across all queries.';
    }
    renderS5Viz();
  });
  ['s5-n', 's5-eps', 's5-q', 's5-N'].forEach((id) => {
    $(id).addEventListener('input', renderS5Bounds);
  });

  // Initialize all 5 stages
  resetS1();
  resetS2();
  resetS3();
  setS4Mode(true);
  resetS5();
})();
