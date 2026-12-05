// Live crafting tree for a CPU, drawn from Lattice's snapshot (served by the Lattice Web Bridge mod).
// The graph and layout follow Lattice's own TreeModel: one node per pattern step, leaf nodes for raw inputs,
// inputs on the left flowing into the final output on the right.

const NODE_W = 170, NODE_H = 36, CHIP_H = 16, COL_W = 230, ROW_H = 64;
const POLL_MS = 1000;
const SVG = 'http://www.w3.org/2000/svg';

const TEXT = {
    en: {
        open: 'Crafting tree',
        title: 'Crafting tree',
        close: 'Close',
        fit: 'Fit',
        noJob: 'This CPU has no crafting job.',
        unsupported: 'Lattice cannot follow this kind of CPU.',
        loading: 'Loading…',
        error: 'Could not load the tree: {error}',
        lastJob: 'Last job: {name} × {amount} · {result} · took {time} · {ago} ago',
        success: 'done',
        cancelled: 'cancelled',
        elapsed: 'Elapsed {time}',
        progress: '{percent}% of items',
        remaining: '{amount} left',
        runsLeft: '{n} runs left',
        inMachines: '{n} in machines',
        stored: 'In CPU: {n}',
        active: 'In machines: {n}',
        pending: 'Expected: {n}',
        raw: 'Raw material',
        step: 'Crafting step',
        machines: 'Machines',
        noMachines: 'No machine found for this step yet.',
        servedBy: 'Outputs go to {cpu} first',
        otherWork: 'Busy with: {item}',
        select: 'Click a step to see its machines.',
        sinceOutput: 'No output for {time}',
        status: {
            DONE: 'Done', AVAILABLE: 'Ready', SCHEDULED: 'Scheduled', QUEUED: 'Waiting for machine',
            CRAFTING: 'Crafting', STALLED: 'Problem'
        },
        machine: {
            WORKING: 'Working', IDLE: 'Idle', WAITING: 'Waiting', SUSPENDED: 'Suspended', NO_FUEL: 'No fuel',
            OUTPUT_FULL: 'Output full', INPUT_FULL: 'Input blocked', UNLOADED: 'Unloaded', UNKNOWN: 'Unknown'
        }
    },
    ja: {
        open: 'クラフトツリー',
        title: 'クラフトツリー',
        close: '閉じる',
        fit: '全体を表示',
        noJob: 'このCPUはクラフト作業をしていません。',
        unsupported: 'この種類のCPUは Lattice で追跡できません。',
        loading: '読み込み中…',
        error: 'ツリーを読み込めませんでした: {error}',
        lastJob: '前回のジョブ: {name} × {amount} · {result} · 所要 {time} · {ago}前',
        success: '完了',
        cancelled: '取り消し',
        elapsed: '経過 {time}',
        progress: 'アイテム {percent}% 完了',
        remaining: '残り {amount}',
        runsLeft: '残り {n} 回',
        inMachines: '機械内 {n}',
        stored: 'CPU内: {n}',
        active: '機械内: {n}',
        pending: '戻り待ち: {n}',
        raw: '素材',
        step: 'クラフト工程',
        machines: '機械',
        noMachines: 'この工程の機械はまだ見つかっていません。',
        servedBy: '出力は先に {cpu} へ渡されます',
        otherWork: '別の作業中: {item}',
        select: '工程をクリックすると機械の状態が見られます。',
        sinceOutput: '{time} 出力なし',
        status: {
            DONE: '完了', AVAILABLE: '在庫あり', SCHEDULED: '予定', QUEUED: '機械の順番待ち',
            CRAFTING: 'クラフト中', STALLED: '問題あり'
        },
        machine: {
            WORKING: '稼働中', IDLE: '待機', WAITING: '待ち', SUSPENDED: '停止中', NO_FUEL: '燃料切れ',
            OUTPUT_FULL: '出力が満杯', INPUT_FULL: '入力が詰まっている', UNLOADED: '未ロード', UNKNOWN: '不明'
        }
    }
};

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function svg(tag, attributes = {}) {
    const node = document.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
    return node;
}

function fill(template, values) {
    return template.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ''));
}

function duration(ms, ja) {
    let s = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    s %= 60;
    if (ja) return (h ? h + '時間' : '') + (h || m ? m + '分' : '') + s + '秒';
    return (h ? h + 'h ' : '') + (h || m ? m + 'm ' : '') + s + 's';
}

// ---------------------------------------------------------------------------------------------------------
// model (port of Lattice's TreeModel)

function buildGraph(data) {
    const nodes = [], edges = [];
    const byPattern = new Map(), producer = new Map(), leaves = new Map();
    for (const p of data.patterns) {
        if (!p.primary) continue;
        const n = { key: p.primary.k, patternId: p.id, rank: -1, x: 0, y: 0, in: [], out: [] };
        nodes.push(n);
        byPattern.set(p.id, n);
        if (!producer.has(p.primary.k)) producer.set(p.primary.k, n);
    }
    for (const p of data.patterns) {
        const n = byPattern.get(p.id);
        if (!n) continue;
        for (const o of p.outputs) if (!producer.has(o.k)) producer.set(o.k, n);
    }
    for (const p of data.patterns) {
        const to = byPattern.get(p.id);
        if (!to) continue;
        const merged = new Map();
        for (const input of p.inputs) {
            let from = producer.get(input.k);
            if (!from || from === to) {
                from = leaves.get(input.k);
                if (!from) {
                    from = { key: input.k, patternId: -1, rank: -1, x: 0, y: 0, in: [], out: [] };
                    leaves.set(input.k, from);
                    nodes.push(from);
                }
            }
            const existing = merged.get(from);
            if (existing && existing.key === input.k) {
                existing.perRun += input.n;
                continue;
            }
            const e = { from, to, key: input.k, perRun: input.n };
            merged.set(from, e);
            edges.push(e);
            from.out.push(e);
            to.in.push(e);
        }
    }
    let root = null;
    if (data.finalOutput) {
        root = producer.get(data.finalOutput.k) ?? null;
        if (!root) {
            root = { key: data.finalOutput.k, patternId: -1, rank: -1, x: 0, y: 0, in: [], out: [] };
            nodes.push(root);
        }
    }
    layout(nodes, edges, root);
    return { nodes, edges, root };
}

function relax(edges, cap) {
    let changed = true, guard = 0;
    while (changed && guard++ < cap) {
        changed = false;
        for (const e of edges) {
            if (e.to.rank >= 0 && e.from.rank < e.to.rank + 1 && e.to.rank + 1 <= cap) {
                e.from.rank = e.to.rank + 1;
                changed = true;
            }
        }
    }
}

function layout(nodes, edges, root) {
    if (!nodes.length) return;
    const cap = nodes.length + 1;
    if (root) root.rank = 0;
    relax(edges, cap);
    for (const n of nodes) if (n.rank < 0 && !n.out.some((e) => e.to.rank >= 0)) n.rank = 1;
    relax(edges, cap);
    for (const n of nodes) if (n.rank < 0) n.rank = 1;
    const maxRank = Math.max(0, ...nodes.map((n) => n.rank));
    const byRank = new Map();
    for (const n of nodes) (byRank.get(n.rank) ?? byRank.set(n.rank, []).get(n.rank)).push(n);
    const placed = new Map();
    for (let r = 0; r <= maxRank; r++) {
        const desired = (byRank.get(r) ?? []).map((n) => {
            let sum = 0, count = 0;
            for (const e of n.out) {
                if (placed.has(e.to)) {
                    sum += placed.get(e.to);
                    count++;
                }
            }
            return { n, d: count ? sum / count : 0 };
        });
        desired.sort((a, b) => a.d - b.d);
        let prev = -Infinity, shift = 0;
        const ys = desired.map((item) => {
            const y = Math.max(item.d, prev + ROW_H);
            prev = y;
            shift += item.d - y;
            return y;
        });
        if (desired.length) shift /= desired.length;
        desired.forEach((item, i) => {
            item.n.y = ys[i] + shift;
            item.n.x = (maxRank - item.n.rank) * COL_W;
            placed.set(item.n, item.n.y);
        });
    }
}

function createStatus(data) {
    const states = new Map(data.states.map((s) => [s.id, s]));
    const amounts = new Map(data.amounts.map((a) => [a.k, a]));
    const state = (n) => (n.patternId < 0 ? null : states.get(n.patternId) ?? null);
    const hasProblem = (s) => !!s && (s.inMachines > 0 || s.remainingRuns > 0) && s.problem;
    const isQueued = (s) => {
        let anyKnown = false;
        for (const m of s.machines) {
            if (m.target === 'THIS_STEP' || m.target === 'UNKNOWN') return false;
            anyKnown = true;
        }
        return anyKnown;
    };
    const consumersHaveRunsLeft = (leaf) => leaf.out.some((e) => (state(e.to)?.remainingRuns ?? 0) > 0);
    return {
        state,
        amount: (key) => amounts.get(key),
        edgeLive: (e) => {
            const s = state(e.to);
            return !!s && (s.remainingRuns > 0 || s.inMachines > 0);
        },
        status(n, root) {
            const a = amounts.get(n.key);
            if (n.patternId < 0) {
                if (n === root && data.remainingAmount > 0) return 'SCHEDULED';
                if (a && a.active > 0) return 'CRAFTING';
                if (a && a.stored > 0) return 'AVAILABLE';
                if ((a && a.pending > 0) || consumersHaveRunsLeft(n)) return 'SCHEDULED';
                return 'DONE';
            }
            const s = states.get(n.patternId);
            if (hasProblem(s)) return 'STALLED';
            if (s && s.inMachines > 0 && isQueued(s)) return 'QUEUED';
            if ((s && s.inMachines > 0) || (a && a.active > 0)) return 'CRAFTING';
            if (s && s.remainingRuns > 0) return 'SCHEDULED';
            if (a && a.stored > 0) return 'AVAILABLE';
            return 'DONE';
        }
    };
}

// ---------------------------------------------------------------------------------------------------------
// view

export function createTreeView(root, application, context, apiBase) {
    let language = 'en';
    let route = null;
    let open = false;
    let timer = 0;
    let controller = null;
    let data = null;
    let graph = null;
    let signature = '';
    let selected = null; // pattern id or 'k<key>' for leaves
    let camera = { x: 0, y: 0, scale: 1 };
    let needsFit = true;

    const t = () => (language.toLowerCase().startsWith('ja') ? TEXT.ja : TEXT.en);
    const ja = () => language.toLowerCase().startsWith('ja');
    const number = (n) => new Intl.NumberFormat(language).format(n);
    const keyOf = (k) => data?.keys[k] ?? { id: '?', name: '?', fluid: false, unit: 1 };
    const amountText = (k, n) => {
        const key = keyOf(k);
        if (!key.fluid || !key.unit || key.unit === 1) return number(n);
        return n >= key.unit ? number(Math.round((n / key.unit) * 100) / 100) + ' B' : number(n) + ' mB';
    };

    const button = el('button', 'lw-open');
    button.type = 'button';
    button.hidden = true;
    button.addEventListener('click', () => show(true));

    const overlay = el('div', 'lw-overlay');
    overlay.hidden = true;
    overlay.setAttribute('role', 'dialog');
    const header = el('div', 'lw-header');
    const title = el('h2', 'lw-title');
    const summary = el('div', 'lw-summary');
    const actions = el('div', 'lw-actions');
    const fitButton = el('button', 'lw-button');
    fitButton.type = 'button';
    fitButton.addEventListener('click', () => fit());
    const closeButton = el('button', 'lw-button');
    closeButton.type = 'button';
    closeButton.addEventListener('click', () => show(false));
    actions.append(fitButton, closeButton);
    header.append(title, summary, actions);
    const legend = el('div', 'lw-legend');
    const body = el('div', 'lw-body');
    const canvas = svg('svg', { class: 'lw-canvas' });
    const world = svg('g');
    canvas.append(world);
    const message = el('div', 'lw-message');
    // Not an <aside>: the default theme draws every aside as a grey window frame.
    const detail = el('div', 'lw-detail');
    detail.setAttribute('role', 'complementary');
    body.append(canvas, message, detail);
    overlay.append(header, legend, body);
    document.body.append(button, overlay);

    // pan and zoom
    let drag = null;
    canvas.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        // Read the node now: after setPointerCapture, pointerup is targeted at the canvas, not at the node.
        const node = event.target.closest?.('[data-node]');
        drag = { x: event.clientX, y: event.clientY, cx: camera.x, cy: camera.y, moved: false, node };
        canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', (event) => {
        if (!drag) return;
        const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
        camera.x = drag.cx + dx;
        camera.y = drag.cy + dy;
        applyCamera();
    });
    canvas.addEventListener('pointerup', () => {
        if (!drag) return;
        const { moved, node } = drag;
        drag = null;
        if (moved) return;
        selected = node ? node.getAttribute('data-node') : null;
        render();
    });
    canvas.addEventListener('pointercancel', () => {
        drag = null;
    });
    canvas.addEventListener(
        'wheel',
        (event) => {
            event.preventDefault();
            const rect = canvas.getBoundingClientRect();
            const px = event.clientX - rect.left, py = event.clientY - rect.top;
            const factor = Math.exp(-event.deltaY * 0.0015);
            const scale = Math.min(3, Math.max(0.1, camera.scale * factor));
            camera.x = px - ((px - camera.x) * scale) / camera.scale;
            camera.y = py - ((py - camera.y) * scale) / camera.scale;
            camera.scale = scale;
            applyCamera();
        },
        { passive: false }
    );
    const onKey = (event) => {
        if (open && event.key === 'Escape') show(false);
    };
    document.addEventListener('keydown', onKey);

    function applyCamera() {
        world.setAttribute('transform', `translate(${camera.x} ${camera.y}) scale(${camera.scale})`);
    }

    function fit() {
        if (!graph || !graph.nodes.length) return;
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const n of graph.nodes) {
            minX = Math.min(minX, n.x);
            minY = Math.min(minY, n.y);
            maxX = Math.max(maxX, n.x + NODE_W);
            maxY = Math.max(maxY, n.y + NODE_H + CHIP_H);
        }
        const pad = 40;
        const scale = Math.min(1.4, (rect.width - pad * 2) / (maxX - minX), (rect.height - pad * 2) / (maxY - minY));
        camera.scale = Math.max(0.1, scale);
        camera.x = (rect.width - (maxX - minX) * camera.scale) / 2 - minX * camera.scale;
        camera.y = (rect.height - (maxY - minY) * camera.scale) / 2 - minY * camera.scale;
        applyCamera();
    }

    function show(value) {
        open = value;
        overlay.hidden = !open;
        if (open) {
            needsFit = true;
            data = null;
            signature = '';
            selected = null;
            render();
            poll();
        } else {
            stopPolling();
        }
    }

    function stopPolling() {
        clearTimeout(timer);
        controller?.abort();
        controller = null;
    }

    async function poll() {
        stopPolling();
        if (!open || route?.view !== 'cpus' || !route.cpuKey) return;
        const own = (controller = new AbortController());
        const url = new URL(
            `grids/${encodeURIComponent(route.gridKey)}/cpus/${encodeURIComponent(route.cpuKey)}/tree`,
            apiBase
        );
        let error = null;
        try {
            if (document.visibilityState !== 'hidden') {
                const response = await fetch(url, { credentials: 'same-origin', signal: own.signal });
                const json = await response.json().catch(() => null);
                if (json && json.status === 'OK' && json.data) accept(json.data);
                else error = json?.status ?? `HTTP ${response.status}`;
            }
        } catch (e) {
            if (own.signal.aborted) return;
            error = 'NETWORK_ERROR';
        }
        if (own !== controller) return;
        if (error) {
            data = { error };
            graph = null;
        }
        render();
        timer = setTimeout(poll, POLL_MS);
    }

    function accept(next) {
        data = next;
        if (!next.hasJob) {
            graph = null;
            signature = '';
            return;
        }
        const sig = next.jobUid + ':' + next.patterns.map((p) => p.id).join(',');
        // Keys are numbered per response, so the graph is rebuilt each time; the camera stays unless the job changed.
        graph = buildGraph(next);
        if (sig.split(':')[0] !== signature.split(':')[0]) needsFit = true;
        signature = sig;
    }

    function render() {
        const text = t();
        button.textContent = text.open;
        title.textContent = text.title;
        fitButton.textContent = text.fit;
        closeButton.textContent = text.close;
        overlay.setAttribute('aria-label', text.title);
        legend.replaceChildren(
            ...Object.entries(text.status).map(([status, label]) => {
                const item = el('span', 'lw-legend-item lw-' + status.toLowerCase());
                item.append(el('i'), document.createTextNode(label));
                return item;
            })
        );
        if (!open) return;
        world.replaceChildren();
        summary.replaceChildren();
        detail.replaceChildren();
        message.hidden = false;
        detail.hidden = true;
        if (!data) {
            message.textContent = text.loading;
            return;
        }
        if (data.error) {
            message.textContent = fill(text.error, { error: data.error });
            return;
        }
        if (!data.hasJob || !graph) {
            message.replaceChildren(el('p', '', data.unsupported ? text.unsupported : text.noJob));
            if (data.finished) {
                const f = data.finished;
                const key = f.keys?.[f.output?.k] ?? { name: '?' };
                message.append(
                    el(
                        'p',
                        'lw-muted',
                        fill(text.lastJob, {
                            name: key.name,
                            amount: number(f.output?.n ?? 0),
                            result: f.success ? text.success : text.cancelled,
                            time: duration(f.elapsedMs, ja()),
                            ago: duration(f.ageSeconds * 1000, ja())
                        })
                    )
                );
            }
            return;
        }
        message.hidden = true;

        const out = data.finalOutput;
        const done = data.startItems > 0 ? Math.round((1 - data.remainingItems / data.startItems) * 100) : 0;
        summary.append(
            el('strong', '', `${keyOf(out.k).name} × ${amountText(out.k, out.n)}`),
            el('span', '', fill(text.elapsed, { time: duration(data.elapsedMs, ja()) })),
            el('span', '', fill(text.progress, { percent: Math.max(0, Math.min(100, done)) }))
        );
        const bar = el('span', 'lw-bar');
        const barFill = el('span', 'lw-bar-fill');
        barFill.style.width = Math.max(0, Math.min(100, done)) + '%';
        bar.append(barFill);
        summary.append(bar);

        const status = createStatus(data);
        const edgeLayer = svg('g', { class: 'lw-edges' });
        const nodeLayer = svg('g', { class: 'lw-nodes' });
        world.append(edgeLayer, nodeLayer);
        for (const e of graph.edges) {
            const x1 = e.from.x + NODE_W, y1 = e.from.y + NODE_H / 2;
            const x2 = e.to.x, y2 = e.to.y + NODE_H / 2;
            const mx = (x1 + x2) / 2;
            const live = status.edgeLive(e);
            const path = svg('path', {
                d: `M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`,
                class: 'lw-edge' + (live ? ' lw-live' : '')
            });
            edgeLayer.append(path);
        }
        for (const n of graph.nodes) {
            const id = n.patternId >= 0 ? String(n.patternId) : 'k' + n.key;
            const st = status.status(n, graph.root);
            const g = svg('g', {
                class: `lw-node lw-${st.toLowerCase()}` + (selected === id ? ' lw-selected' : '') + (n === graph.root ? ' lw-root' : ''),
                transform: `translate(${n.x} ${n.y})`,
                'data-node': id
            });
            g.append(svg('rect', { width: NODE_W, height: NODE_H, rx: 5, class: 'lw-box' }));
            const name = svg('text', { x: 8, y: 15, class: 'lw-name' });
            const label = keyOf(n.key).name;
            name.textContent = label.length > 18 ? label.slice(0, 17) + '…' : label;
            const tip = svg('title');
            tip.textContent = `${label}\n${keyOf(n.key).id}\n${text.status[st]}`;
            g.append(tip, name);
            const sub = svg('text', { x: 8, y: 30, class: 'lw-sub' });
            const s = status.state(n);
            const a = status.amount(n.key);
            if (s) {
                const parts = [];
                if (s.remainingRuns > 0) parts.push(fill(text.runsLeft, { n: number(s.remainingRuns) }));
                if (s.inMachines > 0) parts.push(fill(text.inMachines, { n: amountText(n.key, s.inMachines) }));
                sub.textContent = parts.join(' · ') || text.status[st];
            } else {
                sub.textContent = a && a.stored > 0 ? fill(text.stored, { n: amountText(n.key, a.stored) }) : text.raw;
            }
            g.append(sub);
            if (s && s.machines.some((m) => m.maxProgress > 0 && m.target !== 'OTHER')) {
                const m = s.machines.find((m) => m.maxProgress > 0 && m.target !== 'OTHER');
                const width = (NODE_W - 2) * Math.max(0, Math.min(1, m.progress / m.maxProgress));
                g.append(svg('rect', { x: 1, y: NODE_H - 4, width, height: 3, class: 'lw-progress' }));
            }
            nodeLayer.append(g);
        }
        if (needsFit) {
            needsFit = false;
            requestAnimationFrame(fit);
        } else {
            applyCamera();
        }
        renderDetail(status, text);
    }

    function renderDetail(status, text) {
        detail.hidden = false;
        const n = selected === null ? null : graph.nodes.find((n) => (n.patternId >= 0 ? String(n.patternId) : 'k' + n.key) === selected);
        if (!n) {
            detail.append(el('p', 'lw-muted', text.select));
            return;
        }
        const key = keyOf(n.key);
        const st = status.status(n, graph.root);
        detail.append(el('h3', '', key.name), el('p', 'lw-muted', key.id));
        detail.append(el('p', `lw-pill lw-${st.toLowerCase()}`, text.status[st]));
        const s = status.state(n);
        const a = status.amount(n.key);
        const facts = el('ul', 'lw-facts');
        if (s) {
            facts.append(el('li', '', fill(text.runsLeft, { n: number(s.remainingRuns) })));
            facts.append(el('li', '', fill(text.inMachines, { n: amountText(n.key, s.inMachines) })));
            if (s.inMachines > 0 && s.sinceOutputTicks > 200)
                facts.append(el('li', '', fill(text.sinceOutput, { time: duration(s.sinceOutputTicks * 50, ja()) })));
            if (s.servedBy) facts.append(el('li', 'lw-warn', fill(text.servedBy, { cpu: s.servedBy })));
        } else {
            facts.append(el('li', '', text.raw));
        }
        if (a) {
            facts.append(el('li', '', fill(text.stored, { n: amountText(n.key, a.stored) })));
            if (a.active > 0) facts.append(el('li', '', fill(text.active, { n: amountText(n.key, a.active) })));
            if (a.pending > 0) facts.append(el('li', '', fill(text.pending, { n: amountText(n.key, a.pending) })));
        }
        detail.append(facts);
        if (!s) return;
        detail.append(el('h4', '', text.machines));
        if (!s.machines.length) {
            detail.append(el('p', 'lw-muted', text.noMachines));
            return;
        }
        for (const m of s.machines) {
            const card = el('div', 'lw-machine' + (m.problem ? ' lw-machine-problem' : ''));
            card.append(el('strong', '', m.name), el('span', 'lw-machine-state', text.machine[m.state] ?? m.state));
            if (m.maxProgress > 0) {
                const bar = el('span', 'lw-bar');
                const fillBar = el('span', 'lw-bar-fill');
                fillBar.style.width = Math.round((m.progress / m.maxProgress) * 100) + '%';
                bar.append(fillBar);
                card.append(bar);
            }
            if (m.reason) card.append(el('p', 'lw-warn', m.reason));
            if (m.busyWith) card.append(el('p', 'lw-muted', fill(text.otherWork, { item: m.busyWith })));
            card.append(el('p', 'lw-muted', `${m.dimension} · ${m.pos}`));
            detail.append(card);
        }
    }

    const unsubscribe = application.subscribe((state) => {
        const nextRoute = state.route;
        const nextLanguage = state.preferences?.language ?? language;
        const changed =
            nextLanguage !== language ||
            nextRoute?.view !== route?.view ||
            nextRoute?.gridKey !== route?.gridKey ||
            nextRoute?.cpuKey !== route?.cpuKey;
        language = nextLanguage;
        const cpuChanged = nextRoute?.cpuKey !== route?.cpuKey || nextRoute?.gridKey !== route?.gridKey;
        route = nextRoute;
        if (!changed) return;
        const onCpu = route?.view === 'cpus' && !!route.cpuKey;
        button.hidden = !onCpu;
        if (!onCpu && open) show(false);
        else if (open && cpuChanged) show(true);
        else render();
    });

    context.lifetime.onCleanup(() => {
        stopPolling();
        unsubscribe?.();
        document.removeEventListener('keydown', onKey);
        button.remove();
        overlay.remove();
    });
    render();
}
