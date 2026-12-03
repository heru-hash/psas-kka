import { ExamQuestion, FlowEdge, FlowNode, StudentAnswers } from "../types";

export interface ParsedFlowchartGuide {
  hasAnyAnswer: boolean;
  inputLabel: string;
  processSteps: string[];
  decisionQuestion: string;
  yesAction: string;
  noAction: string;
}

function cleanSnippet(raw: string): string {
  return raw
    .replace(/^\s*(?:[-•*]|\d+\s*[.)\]])\s*/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function shortenText(text: string, maxLen = 40): string {
  const cleaned = cleanSnippet(text);
  if (!cleaned) return "";
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen - 3).trim() + "..." : cleaned;
}

export function parseAnswersForFlowchart(
  answers: StudentAnswers,
  fallbackQuestion: ExamQuestion
): ParsedFlowchartGuide {
  const hasDekomposisi = answers.dekomposisi.trim().length > 0;
  const hasAbstraksi = answers.abstraksiParameter.trim().length > 0;
  const hasLogika = answers.logikaPercabangan.trim().length > 0;
  const hasAnyAnswer = hasDekomposisi || hasAbstraksi || hasLogika;

  // 1. Input label from abstraksiParameter
  const inputLabel = hasAbstraksi
    ? `Cek: ${shortenText(answers.abstraksiParameter, 36)}`
    : `Input: ${shortenText(fallbackQuestion.judulKasus, 32)}`;

  // 2. Process steps from dekomposisi
  let processSteps: string[] = [];
  if (hasDekomposisi) {
    // Split on newlines, numbered list markers like "1)" or "2.", semicolons, or arrows
    const normalized = answers.dekomposisi
      .replace(/(\s|^)(\d+\s*[.)])/g, "\n$2")
      .replace(/[;\n]+/g, "\n")
      .replace(/\s*->\s*/g, "\n");
    const rawParts = normalized
      .split("\n")
      .map(cleanSnippet)
      .filter((part) => part.length >= 4)
      .filter((part) => !/^(mulai|start|selesai|end)$/i.test(part));

    if (rawParts.length === 1 && rawParts[0].includes(",")) {
      const commaParts = rawParts[0]
        .split(",")
        .map(cleanSnippet)
        .filter((p) => p.length >= 4);
      if (commaParts.length >= 2) {
        processSteps = commaParts.slice(0, 3).map((p) => shortenText(p, 40));
      } else {
        processSteps = [shortenText(rawParts[0], 40)];
      }
    } else {
      processSteps = rawParts.slice(0, 3).map((p) => shortenText(p, 40));
    }
  }
  if (processSteps.length === 0) {
    processSteps = ["Periksa Suhu & Kondisi Ikan"];
  }

  // 3. Decision & Ya/Tidak branches from logikaPercabangan
  let decisionQuestion =
    shortenText(
      fallbackQuestion.targetFlowchart.titikKeputusan[0] || "Apakah sesuai standar?",
      36
    ) || "Apakah sesuai standar?";
  let yesAction = "Lanjut Proses / Simpan";
  let noAction = "Perbaiki / Tambah Es / Tolak";

  if (hasLogika) {
    const rawLogic = answers.logikaPercabangan.replace(/\s+/g, " ").trim();
    const splitElse = rawLogic.split(/\b(?:jika\s+tidak|kalau\s+tidak|bila\s+tidak|selain\s+itu|sebaliknya)\b/i);
    const ifPart = (splitElse[0] || "").trim();
    const elsePart = (splitElse.slice(1).join(" ") || "").trim();

    // Extract condition between JIKA and MAKA/(Ya)/koma
    const condMatch = ifPart.match(/(?:jika|apabila|kalau|bila)\s+(.+?)(?:\s*(?:maka|\(ya\)|:|=>|,)\s*(.+))?$/i);
    if (condMatch) {
      const rawCond = condMatch[1]
        .replace(/\(ya\)/gi, "")
        .replace(/\bmaka\b/gi, "")
        .trim();
      if (rawCond.length >= 4) {
        const cleanCond = shortenText(rawCond, 30);
        decisionQuestion = cleanCond.endsWith("?") ? cleanCond : `${cleanCond}?`;
      }
      if (condMatch[2]) {
        const cleanYes = shortenText(
          condMatch[2].replace(/^(?:ya\s*[:,]?\s*|maka\s+)/i, ""),
          38
        );
        if (cleanYes.length >= 4) yesAction = cleanYes;
      }
    } else {
      // Check if user wrote "Ya: ... Tidak: ..."
      const yaMatch = rawLogic.match(/\bya\s*[:=-]\s*([^.;\n]+)/i);
      if (yaMatch && yaMatch[1].trim().length >= 4) {
        yesAction = shortenText(yaMatch[1], 38);
      }
    }

    if (elsePart) {
      const cleanNo = shortenText(
        elsePart.replace(/^(?:\(tidak\)|tidak|maka|[:,])\s*/gi, ""),
        38
      );
      if (cleanNo.length >= 4) noAction = cleanNo;
    } else {
      const tidakMatch = rawLogic.match(/\btidak\s*[:=-]\s*([^.;\n]+)/i);
      if (tidakMatch && tidakMatch[1].trim().length >= 4) {
        noAction = shortenText(tidakMatch[1], 38);
      }
    }
  }

  return {
    hasAnyAnswer,
    inputLabel,
    processSteps,
    decisionQuestion,
    yesAction,
    noAction,
  };
}

export function buildFlowchartFromAnswers(
  answers: StudentAnswers,
  question: ExamQuestion
): { nodes: FlowNode[]; edges: FlowEdge[] } {
  const parsed = parseAnswersForFlowchart(answers, question);
  const ts = Date.now();
  const centerX = 332;
  const stepSlice = parsed.processSteps.slice(0, 2);

  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];

  const nStart: FlowNode = {
    id: `n-start-${ts}`,
    type: "start",
    label: "Mulai",
    x: centerX,
    y: 24,
    color: "emerald",
  };
  nodes.push(nStart);

  const nInput: FlowNode = {
    id: `n-io-${ts}`,
    type: "io",
    label: parsed.inputLabel,
    x: centerX,
    y: 110,
    color: "sky",
  };
  nodes.push(nInput);
  edges.push({ id: `e-1-${ts}`, from: nStart.id, to: nInput.id, label: "" });

  let prevId = nInput.id;
  let currentY = 198;

  stepSlice.forEach((stepText, idx) => {
    const pNode: FlowNode = {
      id: `n-proc-${idx}-${ts}`,
      type: "process",
      label: stepText,
      x: centerX,
      y: currentY,
      color: "sky",
    };
    nodes.push(pNode);
    edges.push({ id: `e-p-${idx}-${ts}`, from: prevId, to: pNode.id, label: "" });
    prevId = pNode.id;
    currentY += 86;
  });

  const nDecision: FlowNode = {
    id: `n-dec-${ts}`,
    type: "decision",
    label: parsed.decisionQuestion,
    x: centerX,
    y: currentY,
    color: "amber",
  };
  nodes.push(nDecision);
  edges.push({ id: `e-dec-${ts}`, from: prevId, to: nDecision.id, label: "" });

  const branchY = currentY + 104;
  const nYes: FlowNode = {
    id: `n-yes-${ts}`,
    type: "process",
    label: parsed.yesAction,
    x: 108,
    y: branchY,
    color: "emerald",
  };
  const nNo: FlowNode = {
    id: `n-no-${ts}`,
    type: "process",
    label: parsed.noAction,
    x: 556,
    y: branchY,
    color: "rose",
  };
  nodes.push(nYes, nNo);
  edges.push(
    { id: `e-ya-${ts}`, from: nDecision.id, to: nYes.id, label: "Ya" },
    { id: `e-tidak-${ts}`, from: nDecision.id, to: nNo.id, label: "Tidak" }
  );

  const nEnd: FlowNode = {
    id: `n-end-${ts}`,
    type: "end",
    label: "Selesai",
    x: centerX,
    y: Math.min(585, branchY + 104),
    color: "slate",
  };
  nodes.push(nEnd);
  edges.push(
    { id: `e-end1-${ts}`, from: nYes.id, to: nEnd.id, label: "" },
    { id: `e-end2-${ts}`, from: nNo.id, to: nEnd.id, label: "" }
  );

  return { nodes, edges };
}
