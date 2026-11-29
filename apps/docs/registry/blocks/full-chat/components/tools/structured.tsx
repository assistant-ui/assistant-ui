"use client";

import type { ToolCallMessagePartComponent } from "@assistant-ui/react";
import {
  ActivityTool,
  ChartTool,
  ComparisonTool,
  FiguresTool,
  ScoreTool,
  SpecSheetTool,
  TableTool,
  TimelineTool,
  WritingActivityTool,
} from "./structured/data";
import { DiagramTool, FlowTool, MathTool } from "./structured/drawing";
import { ExportTool, PreviewTool, ToneTool } from "./structured/media";

export const structuredToolUIs: Record<string, ToolCallMessagePartComponent> = {
  show_chart: ChartTool,
  show_figures: FiguresTool,
  show_table: TableTool,
  show_comparison: ComparisonTool,
  show_timeline: TimelineTool,
  show_math: MathTool,
  show_diagram: DiagramTool,
  show_flow: FlowTool,
  show_spec_sheet: SpecSheetTool,
  show_score: ScoreTool,
  show_activity: ActivityTool,
  get_writing_activity: WritingActivityTool,
  play_tone: ToneTool,
  preview_html: PreviewTool,
  export_workspace: ExportTool,
};
