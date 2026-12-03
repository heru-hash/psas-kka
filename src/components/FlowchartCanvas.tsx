import React, { useId, useRef, useState } from "react";
import {
  ArrowRight,
  Diamond,
  Grid,
  LayoutGrid,
  PlayCircle,
  Plus,
  RotateCcw,
  Square,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { FlowEdge, FlowNode, FlowNodeColor, FlowNodeType } from "../types";

interface FlowchartCanvasProps {
  nodes: FlowNode[];
  edges: FlowEdge[];
  onChange?: (nodes: FlowNode[], edges: FlowEdge[]) => void;
  onLoadStarter?: () => void;
  readOnly?: boolean;
  compactHeight?: boolean;
}

const NODE_WIDTH = 196;
const NODE_HEIGHT = 68;
const CANVAS_W = 860;
const CANVAS_H = 680;

const COLOR_STYLES: Record<
  FlowNodeColor,
  { fill: string; stroke: string; text: string; dot: string; name: string }
> = {
  sky: {
    fill: "#E0F2FE",
    stroke: "#0284C7",
    text: "#0C4A6E",
    dot: "#0284C7",
    name: "Biru Laut",
  },
  emerald: {
    fill: "#D1FAE5",
    stroke: "#059669",
    text: "#064E3B",
    dot: "#059669",
    name: "Hijau Mutu",
  },
  amber: {
    fill: "#FEF3C7",
    stroke: "#D97706",
    text: "#78350F",
    dot: "#D97706",
    name: "Kuning Kritis",
  },
  rose: {
    fill: "#FFE4E6",
    stroke: "#E11D48",
    text: "#881337",
    dot: "#E11D48",
    name: "Merah Korektif",
  },
  slate: {
    fill: "#F1F5F9",
    stroke: "#475569",
    text: "#0F172A",
    dot: "#475569",
    name: "Abu Netral",
  },
};

function getNodeCenter(node: FlowNode) {
  return { x: node.x + NODE_WIDTH / 2, y: node.y + NODE_HEIGHT / 2 };
}

function getEdgeAnchorPoints(fromNode: FlowNode, toNode: FlowNode) {
  const c1 = getNodeCenter(fromNode);
  const c2 = getNodeCenter(toNode);
  const dx = c2.x - c1.x;
  const dy = c2.y - c1.y;

  let startX = c1.x;
  let startY = c1.y;
  let endX = c2.x;
  let endY = c2.y;
  const gap = 3;

  if (Math.abs(dy) >= Math.abs(dx) * 0.65) {
    if (dy >= 0) {
      startY = fromNode.y + NODE_HEIGHT;
      endY = toNode.y - gap;
    } else {
      startY = fromNode.y;
      endY = toNode.y + NODE_HEIGHT + gap;
    }
  } else {
    if (dx >= 0) {
      startX = fromNode.x + NODE_WIDTH;
      endX = toNode.x - gap;
    } else {
      startX = fromNode.x;
      endX = toNode.x + NODE_WIDTH + gap;
    }
  }
  return { startX, startY, endX, endY };
}

export const FlowchartCanvas: React.FC<FlowchartCanvasProps> = ({
  nodes,
  edges,
  onChange,
  onLoadStarter,
  readOnly = false,
  compactHeight = false,
}) => {
  const uid = useId().replace(/:/g, "");
  const arrowId = `arrowhead-${uid}`;
  const arrowActiveId = `arrowhead-active-${uid}`;
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [connectMode, setConnectMode] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);
  const [nextEdgeLabel, setNextEdgeLabel] = useState<string>("");
  const [showGrid, setShowGrid] = useState(true);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [history, setHistory] = useState<{ nodes: FlowNode[]; edges: FlowEdge[] }[]>([]);

  const dragState = useRef<{
    nodeId: string;
    offsetX: number;
    offsetY: number;
    snapshotSaved: boolean;
  } | null>(null);

  const pushHistory = () => {
    setHistory((prev) => [...prev.slice(-19), { nodes: structuredClone(nodes), edges: structuredClone(edges) }]);
  };

  const commitChange = (nextNodes: FlowNode[], nextEdges: FlowEdge[], recordHistory = true) => {
    if (!onChange) return;
    if (recordHistory) pushHistory();
    onChange(nextNodes, nextEdges);
  };

  const handleUndo = () => {
    if (!onChange || history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    onChange(prev.nodes, prev.edges);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
  };

  const addNode = (type: FlowNodeType) => {
    if (readOnly) return;
    const defaults: Record<FlowNodeType, { label: string; color: FlowNodeColor }> = {
      start: { label: "Mulai", color: "emerald" },
      process: { label: "Langkah Proses APHPI", color: "sky" },
      decision: { label: "Apakah Memenuhi Standar?", color: "amber" },
      io: { label: "Input / Catat Data Lot", color: "sky" },
      end: { label: "Selesai", color: "slate" },
    };
    const count = nodes.length;
    const x = 140 + (count % 3) * 210;
    const y = 40 + Math.floor(count / 3) * 115;
    const newNode: FlowNode = {
      id: `node-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      type,
      label: defaults[type].label,
      x: Math.min(CANVAS_W - NODE_WIDTH - 20, x),
      y: Math.min(CANVAS_H - NODE_HEIGHT - 20, y),
      color: defaults[type].color,
    };
    commitChange([...nodes, newNode], edges);
    setSelectedNodeId(newNode.id);
    setSelectedEdgeId(null);
  };

  const handleAutoLayout = () => {
    if (readOnly || nodes.length === 0) return;
    // BFS topological layering from start node(s)
    const startNodes = nodes.filter((n) => n.type === "start");
    const roots = startNodes.length > 0 ? startNodes : [nodes[0]];
    const levelMap = new Map<string, number>();
    const queue: string[] = [];

    roots.forEach((r) => {
      levelMap.set(r.id, 0);
      queue.push(r.id);
    });

    while (queue.length > 0) {
      const curr = queue.shift()!;
      const currLv = levelMap.get(curr) || 0;
      for (const e of edges) {
        if (e.from === curr && !levelMap.has(e.to)) {
          levelMap.set(e.to, currLv + 1);
          queue.push(e.to);
        }
      }
    }

    let maxLv = Math.max(0, ...Array.from(levelMap.values()));
    nodes.forEach((n) => {
      if (!levelMap.has(n.id)) {
        maxLv += 1;
        levelMap.set(n.id, maxLv);
      }
    });

    const buckets = new Map<number, FlowNode[]>();
    nodes.forEach((n) => {
      const lv = levelMap.get(n.id) || 0;
      const arr = buckets.get(lv) || [];
      arr.push(n);
      buckets.set(lv, arr);
    });

    const laidOut: FlowNode[] = [];
    Array.from(buckets.entries())
      .sort((a, b) => a[0] - b[0])
      .forEach(([lv, group]) => {
        const totalWidth = group.length * NODE_WIDTH + (group.length - 1) * 44;
        const startX = Math.max(24, Math.round((CANVAS_W - totalWidth) / 2));
        group.forEach((node, idx) => {
          laidOut.push({
            ...node,
            x: startX + idx * (NODE_WIDTH + 44),
            y: 36 + lv * 108,
          });
        });
      });

    commitChange(laidOut, edges);
  };

  const getSvgCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const handleNodePointerDown = (e: React.PointerEvent, node: FlowNode) => {
    e.stopPropagation();
    if (readOnly) {
      setSelectedNodeId(node.id);
      return;
    }

    if (connectMode) {
      if (!connectSourceId) {
        setConnectSourceId(node.id);
        setSelectedNodeId(node.id);
        setPointerPos(getNodeCenter(node));
      } else if (connectSourceId === node.id) {
        setConnectSourceId(null);
        setPointerPos(null);
      } else {
        const duplicate = edges.some((ed) => ed.from === connectSourceId && ed.to === node.id);
        if (!duplicate) {
          const newEdge: FlowEdge = {
            id: `edge-${Date.now()}`,
            from: connectSourceId,
            to: node.id,
            label: nextEdgeLabel,
          };
          commitChange(nodes, [...edges, newEdge]);
          setSelectedEdgeId(newEdge.id);
        }
        setConnectSourceId(null);
        setConnectMode(false);
        setPointerPos(null);
        setNextEdgeLabel("");
      }
      return;
    }

    setSelectedNodeId(node.id);
    setSelectedEdgeId(null);
    const coords = getSvgCoords(e.clientX, e.clientY);
    dragState.current = {
      nodeId: node.id,
      offsetX: coords.x - node.x,
      offsetY: coords.y - node.y,
      snapshotSaved: false,
    };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };

  const handleSvgPointerMove = (e: React.PointerEvent) => {
    const coords = getSvgCoords(e.clientX, e.clientY);
    if (connectMode && connectSourceId) {
      setPointerPos(coords);
    }
    if (!dragState.current || readOnly || !onChange) return;
    let nx = coords.x - dragState.current.offsetX;
    let ny = coords.y - dragState.current.offsetY;

    if (snapToGrid) {
      nx = Math.round(nx / 12) * 12;
      ny = Math.round(ny / 12) * 12;
    }

    nx = Math.max(12, Math.min(CANVAS_W - NODE_WIDTH - 12, nx));
    ny = Math.max(12, Math.min(CANVAS_H - NODE_HEIGHT - 12, ny));

    if (!dragState.current.snapshotSaved) {
      pushHistory();
      dragState.current.snapshotSaved = true;
    }

    const movedId = dragState.current.nodeId;
    onChange(
      nodes.map((n) => (n.id === movedId ? { ...n, x: nx, y: ny } : n)),
      edges
    );
  };

  const handleSvgPointerUp = () => {
    dragState.current = null;
  };

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;
  const selectedEdge = edges.find((e) => e.id === selectedEdgeId) || null;

  const updateSelectedNode = (patch: Partial<FlowNode>) => {
    if (!selectedNode || readOnly) return;
    commitChange(
      nodes.map((n) => (n.id === selectedNode.id ? { ...n, ...patch } : n)),
      edges
    );
  };

  const deleteSelectedNode = () => {
    if (!selectedNode || readOnly) return;
    commitChange(
      nodes.filter((n) => n.id !== selectedNode.id),
      edges.filter((e) => e.from !== selectedNode.id && e.to !== selectedNode.id)
    );
    setSelectedNodeId(null);
  };

  const updateSelectedEdge = (label: string) => {
    if (!selectedEdge || readOnly) return;
    commitChange(
      nodes,
      edges.map((e) => (e.id === selectedEdge.id ? { ...e, label } : e))
    );
  };

  const deleteSelectedEdge = () => {
    if (!selectedEdge || readOnly) return;
    commitChange(
      nodes,
      edges.filter((e) => e.id !== selectedEdge.id)
    );
    setSelectedEdgeId(null);
  };

  const renderNodeShape = (node: FlowNode, isSelected: boolean, isConnectSrc: boolean) => {
    const palette = COLOR_STYLES[node.color] || COLOR_STYLES.sky;
    const strokeColor = isConnectSrc ? "#0369A1" : isSelected ? "#0F2337" : palette.stroke;
    const strokeWidth = isConnectSrc || isSelected ? 2.6 : 1.7;

    if (node.type === "start" || node.type === "end") {
      return (
        <rect
          x={0}
          y={0}
          width={NODE_WIDTH}
          height={NODE_HEIGHT}
          rx={NODE_HEIGHT / 2}
          ry={NODE_HEIGHT / 2}
          fill={palette.fill}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
        />
      );
    }

    if (node.type === "decision") {
      const hw = NODE_WIDTH / 2;
      const hh = NODE_HEIGHT / 2;
      const points = `${hw},0 ${NODE_WIDTH},${hh} ${hw},${NODE_HEIGHT} 0,${hh}`;
      return (
        <polygon
          points={points}
          fill={palette.fill}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
        />
      );
    }

    if (node.type === "io") {
      const skew = 18;
      const points = `${skew},0 ${NODE_WIDTH},0 ${NODE_WIDTH - skew},${NODE_HEIGHT} 0,${NODE_HEIGHT}`;
      return (
        <polygon
          points={points}
          fill={palette.fill}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
        />
      );
    }

    return (
      <rect
        x={0}
        y={0}
        width={NODE_WIDTH}
        height={NODE_HEIGHT}
        rx={10}
        ry={10}
        fill={palette.fill}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
      />
    );
  };

  return (
    <div className="space-y-3">
      {!readOnly && (
        <div className="bg-white border border-[#DCE7F0] rounded-2xl p-3 space-y-3">
          {/* Row 1: Add standard symbols */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 mr-1">Tambah Simbol:</span>
            <button
              type="button"
              onClick={() => addNode("start")}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              Mulai
            </button>
            <button
              type="button"
              onClick={() => addNode("process")}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Square className="w-3.5 h-3.5" />
              Proses
            </button>
            <button
              type="button"
              onClick={() => addNode("decision")}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Diamond className="w-3.5 h-3.5" />
              Keputusan
            </button>
            <button
              type="button"
              onClick={() => addNode("io")}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-cyan-50 hover:bg-cyan-100 text-cyan-900 border border-cyan-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Input / Output
            </button>
            <button
              type="button"
              onClick={() => addNode("end")}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              Selesai
            </button>
            <button
              type="button"
              onClick={() => {
                setConnectMode((m) => !m);
                setConnectSourceId(null);
                setPointerPos(null);
              }}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                connectMode
                  ? "bg-[#0369A1] text-white border-[#0369A1]"
                  : "bg-[#F4F8FB] text-[#0369A1] border-sky-300 hover:bg-sky-50"
              }`}
            >
              <ArrowRight className="w-4 h-4" />
              {connectMode
                ? connectSourceId
                  ? "Klik Simbol Tujuan..."
                  : "Klik Simbol Asal..."
                : "Tambah Panah"}
            </button>
          </div>

          {/* Row 2: Arrow Label Options & Canvas Utilities */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              {connectMode ? (
                <div className="inline-flex items-center gap-1.5 bg-sky-50 border border-sky-200 rounded-xl px-2.5 py-1">
                  <span className="text-xs text-sky-900 font-medium">Label Panah:</span>
                  {["", "Ya", "Tidak"].map((lbl) => (
                    <button
                      key={lbl || "kosong"}
                      type="button"
                      onClick={() => setNextEdgeLabel(lbl)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                        nextEdgeLabel === lbl
                          ? "bg-[#0369A1] text-white"
                          : "bg-white text-slate-700 border border-slate-200"
                      }`}
                    >
                      {lbl || "Polos"}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setConnectMode(false);
                      setConnectSourceId(null);
                      setPointerPos(null);
                    }}
                    className="ml-1 px-2 py-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <span className="text-xs text-slate-500">
                  Klik simbol untuk edit teks/warna atau tarik panah ke simbol lain.
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowGrid((g) => !g)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium border inline-flex items-center gap-1.5 whitespace-nowrap ${
                  showGrid
                    ? "bg-sky-50 text-sky-900 border-sky-200"
                    : "bg-white text-slate-600 border-slate-200"
                }`}
              >
                <Grid className="w-3.5 h-3.5" />
                Grid
              </button>
              <button
                type="button"
                onClick={() => setSnapToGrid((s) => !s)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium border whitespace-nowrap ${
                  snapToGrid
                    ? "bg-sky-50 text-sky-900 border-sky-200"
                    : "bg-white text-slate-600 border-slate-200"
                }`}
              >
                Snap: {snapToGrid ? "Aktif" : "Mati"}
              </button>
              <button
                type="button"
                onClick={handleAutoLayout}
                className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Rapikan Otomatis
              </button>
              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0}
                className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-700 border border-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Undo
              </button>
              {onLoadStarter && (
                <button
                  type="button"
                  onClick={() => {
                    pushHistory();
                    onLoadStarter();
                    setSelectedNodeId(null);
                    setSelectedEdgeId(null);
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Muat Kerangka Awal
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Selected Node or Edge Quick Inspector */}
      {!readOnly && (selectedNode || selectedEdge) && (
        <div className="bg-white border border-[#0284C7]/40 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
          {selectedNode && (
            <>
              <div className="flex-1 min-w-[220px] flex flex-wrap items-center gap-3">
                <span className="text-xs font-semibold text-slate-500">Edit Simbol:</span>
                <input
                  type="text"
                  value={selectedNode.label}
                  onChange={(e) => updateSelectedNode({ label: e.target.value })}
                  placeholder="Tulis teks langkah atau kondisi..."
                  className="flex-1 min-w-[200px] min-h-[40px] px-3 py-1.5 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-sm text-[#0F2337] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                />
                <div className="flex items-center gap-1.5">
                  {(Object.keys(COLOR_STYLES) as FlowNodeColor[]).map((cKey) => (
                    <button
                      key={cKey}
                      type="button"
                      title={COLOR_STYLES[cKey].name}
                      onClick={() => updateSelectedNode({ color: cKey })}
                      className={`w-7 h-7 rounded-full border-2 transition-transform ${
                        selectedNode.color === cKey ? "scale-110 border-[#0F2337]" : "border-white"
                      }`}
                      style={{ backgroundColor: COLOR_STYLES[cKey].dot }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConnectMode(true);
                    setConnectSourceId(selectedNode.id);
                    setPointerPos(getNodeCenter(selectedNode));
                  }}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0369A1] border border-sky-200 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  Tarik Panah
                </button>
                <button
                  type="button"
                  onClick={deleteSelectedNode}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Simbol
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(null)}
                  className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-600"
                  aria-label="Tutup panel edit"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </>
          )}

          {selectedEdge && (
            <>
              <div className="flex-1 flex flex-wrap items-center gap-2.5">
                <span className="text-xs font-semibold text-slate-500">Edit Label Panah:</span>
                {["", "Ya", "Tidak", "Korektif"].map((preset) => (
                  <button
                    key={preset || "polos"}
                    type="button"
                    onClick={() => updateSelectedEdge(preset)}
                    className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold border ${
                      selectedEdge.label === preset
                        ? "bg-[#0369A1] text-white border-[#0369A1]"
                        : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    {preset || "Tanpa Label"}
                  </button>
                ))}
                <input
                  type="text"
                  value={selectedEdge.label}
                  onChange={(e) => updateSelectedEdge(e.target.value)}
                  placeholder="Label panah kustom..."
                  className="min-h-[38px] px-3 py-1 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-xs text-[#0F2337]"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={deleteSelectedEdge}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Panah
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedEdgeId(null)}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-600"
                  aria-label="Tutup edit panah"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Main SVG Flowchart Stage */}
      <div
        className={`border border-[#DCE7F0] rounded-2xl overflow-x-auto print:overflow-visible ${
          showGrid ? "flowchart-grid" : "bg-white"
        }`}
      >
        <div className="min-w-[680px] print:min-w-0">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
            className={`w-full ${compactHeight ? "h-[380px] print:h-auto" : "h-[520px] sm:h-[580px] print:h-auto"} select-none touch-none`}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={handleSvgPointerUp}
            onPointerCancel={handleSvgPointerUp}
            onClick={() => {
              if (!connectMode) {
                setSelectedNodeId(null);
                setSelectedEdgeId(null);
              }
            }}
          >
            <defs>
              <marker
                id={arrowId}
                markerUnits="userSpaceOnUse"
                markerWidth="14"
                markerHeight="12"
                refX="11"
                refY="6"
                orient="auto"
              >
                <polygon points="0 1, 13 6, 0 11" fill="#0F2337" />
              </marker>
              <marker
                id={arrowActiveId}
                markerUnits="userSpaceOnUse"
                markerWidth="14"
                markerHeight="12"
                refX="11"
                refY="6"
                orient="auto"
              >
                <polygon points="0 1, 13 6, 0 11" fill="#0284C7" />
              </marker>
            </defs>

            {nodes.length === 0 && !readOnly && (
              <g>
                <text
                  x={CANVAS_W / 2}
                  y={CANVAS_H / 2 - 12}
                  textAnchor="middle"
                  fontSize="15"
                  fontWeight="600"
                  fill="#475569"
                >
                  Kanvas Flowchart Masih Kosong
                </text>
                <text
                  x={CANVAS_W / 2}
                  y={CANVAS_H / 2 + 14}
                  textAnchor="middle"
                  fontSize="12.5"
                  fill="#64748B"
                >
                  Tambahkan simbol dari tombol di atas atau klik "Muat Kerangka Awal".
                </text>
              </g>
            )}

            {/* Edges */}
            {edges.map((edge) => {
              const fromNode = nodes.find((n) => n.id === edge.from);
              const toNode = nodes.find((n) => n.id === edge.to);
              if (!fromNode || !toNode) return null;

              const { startX, startY, endX, endY } = getEdgeAnchorPoints(fromNode, toNode);
              const midX = (startX + endX) / 2;
              const midY = (startY + endY) / 2;
              const isSelected = selectedEdgeId === edge.id;

              const curveOffset = Math.min(60, Math.abs(endY - startY) * 0.45);
              const pathD =
                Math.abs(endY - startY) >= 20
                  ? `M ${startX} ${startY} C ${startX} ${startY + (endY > startY ? curveOffset : -curveOffset)}, ${endX} ${endY - (endY > startY ? curveOffset : -curveOffset)}, ${endX} ${endY}`
                  : `M ${startX} ${startY} L ${endX} ${endY}`;

              return (
                <g
                  key={edge.id}
                  className={readOnly ? "" : "cursor-pointer"}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!readOnly) {
                      setSelectedEdgeId(edge.id);
                      setSelectedNodeId(null);
                    }
                  }}
                >
                  {/* Wider invisible hit target */}
                  <path d={pathD} fill="none" stroke="transparent" strokeWidth={18} />
                  <circle
                    cx={startX}
                    cy={startY}
                    r={3.5}
                    fill={isSelected ? "#0284C7" : "#334155"}
                  />
                  <path
                    d={pathD}
                    fill="none"
                    stroke={isSelected ? "#0284C7" : "#1E293B"}
                    strokeWidth={isSelected ? 3 : 2.2}
                    markerEnd={isSelected ? `url(#${arrowActiveId})` : `url(#${arrowId})`}
                  />
                  {edge.label && (
                    <g transform={`translate(${midX}, ${midY})`}>
                      <rect
                        x={-Math.max(24, edge.label.length * 4 + 12)}
                        y={-12}
                        width={Math.max(48, edge.label.length * 8 + 24)}
                        height={24}
                        rx={8}
                        fill="#FFFFFF"
                        stroke={
                          edge.label.toLowerCase() === "tidak"
                            ? "#E11D48"
                            : edge.label.toLowerCase() === "ya"
                              ? "#059669"
                              : "#CBD5E1"
                        }
                        strokeWidth={1.3}
                      />
                      <text
                        x={0}
                        y={4}
                        textAnchor="middle"
                        fontSize="11.5"
                        fontWeight="600"
                        fill={
                          edge.label.toLowerCase() === "tidak"
                            ? "#9F1239"
                            : edge.label.toLowerCase() === "ya"
                              ? "#065F46"
                              : "#0F2337"
                        }
                      >
                        {edge.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Nodes */}
            {nodes.map((node) => {
              const palette = COLOR_STYLES[node.color] || COLOR_STYLES.sky;
              const isSelected = selectedNodeId === node.id;
              const isConnectSrc = connectSourceId === node.id;

              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  className={readOnly ? "" : "cursor-grab active:cursor-grabbing"}
                  onPointerDown={(e) => handleNodePointerDown(e, node)}
                >
                  {renderNodeShape(node, isSelected, isConnectSrc)}
                  <foreignObject x={12} y={8} width={NODE_WIDTH - 24} height={NODE_HEIGHT - 16}>
                    <div
                      className="w-full h-full flex items-center justify-center text-center leading-tight font-semibold px-1 overflow-hidden"
                      style={{
                        color: palette.text,
                        fontSize: node.type === "decision" ? "11px" : "12px",
                      }}
                    >
                      <span className="line-clamp-3 break-words">{node.label}</span>
                    </div>
                  </foreignObject>
                </g>
              );
            })}

            {/* Live Rubber-Band Preview Arrow while connecting */}
            {connectMode && connectSourceId && pointerPos && (() => {
              const src = nodes.find((n) => n.id === connectSourceId);
              if (!src) return null;
              const c = getNodeCenter(src);
              return (
                <line
                  x1={c.x}
                  y1={c.y}
                  x2={pointerPos.x}
                  y2={pointerPos.y}
                  stroke="#0284C7"
                  strokeWidth={2.5}
                  strokeDasharray="6 4"
                  markerEnd={`url(#${arrowActiveId})`}
                  pointerEvents="none"
                />
              );
            })()}
          </svg>
        </div>
      </div>

      {!readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 px-1">
          <span>
            Petunjuk: Geser simbol dengan drag-and-drop. Klik simbol untuk mengubah teks/warna. Klik{" "}
            <strong className="text-[#0F2337]">Tambah Panah</strong> lalu klik simbol asal <ArrowRight className="w-3 h-3 inline" /> simbol tujuan.
          </span>
          <span className="font-mono-num">
            {nodes.length} simbol · {edges.length} panah
          </span>
        </div>
      )}
    </div>
  );
};
