"use client";

import React from "react";
import {
  Crosshair,
  Terminal,
  FileCode2,
  Copy,
  ThumbsUp,
  ThumbsDown,
  RotateCw,
  Download,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AgentGraph } from "@/components/AgentGraph";
import { AgentTerminal } from "@/components/AgentTerminal";
import { MarkdownOutput } from "@/components/MarkdownOutput";
import { HumanInterrupt } from "@/components/HumanInterrupt";
import { AgentEvent, TokenUsage } from "@/hooks/useAgentSocket";
import { DBRun } from "@/types/run";

interface RunWorkspaceProps {
  selectedRunId: string;
  selectedRun: DBRun | undefined;
  activeTab: "terminal" | "draft";
  isCancelling: boolean;
  isGuest: boolean;
  socketStatus: "idle" | "running" | "complete" | "error" | "cancelled";
  currentAgent: string | null;
  events: AgentEvent[];
  finalOutput: string;
  tokenUsage?: TokenUsage | null;
  onTabChange: (tab: "terminal" | "draft") => void;
  onCancelRun: () => void;
  onVote: (rating: "up" | "down") => void;
  onRerun: (task: string) => void;
  onInterrupted: () => void;
  onPlayClick: () => void;
  onPlayHover: () => void;
}

export function RunWorkspace({
  selectedRunId,
  selectedRun,
  activeTab,
  isCancelling,
  isGuest,
  socketStatus,
  currentAgent,
  events,
  finalOutput,
  tokenUsage,
  onTabChange,
  onCancelRun,
  onVote,
  onRerun,
  onInterrupted,
  onPlayClick,
  onPlayHover,
}: RunWorkspaceProps) {
  return (
    <div className="flex-1 overflow-y-auto lg:overflow-y-hidden pr-1 scrollbar-none">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:items-stretch h-full">
        {/* Left Column: Visualizers */}
        <div
          className={`lg:col-span-5 flex flex-col space-y-5 overflow-y-auto custom-scrollbar pr-1.5 h-full pt-2 ${
            socketStatus === "running" ? "justify-start" : "justify-center"
          }`}
        >
          <div className="shrink-0">
            <h3 className="text-[10px] font-mono uppercase tracking-widest text-slate-600 dark:text-slate-400 font-bold mb-2.5 flex items-center gap-1.5 shrink-0">
              <Crosshair className="w-3.5 h-3.5" /> Topology Network Mapping
            </h3>
            <AgentGraph currentAgent={currentAgent} status={socketStatus} />
          </div>

          {socketStatus === "running" && (
            <div className="shrink-0 mt-1">
              <HumanInterrupt
                runId={selectedRunId}
                status={socketStatus}
                onInterrupted={onInterrupted}
              />
            </div>
          )}
        </div>

        {/* Right Column: Console Details */}
        <div className="lg:col-span-7 flex flex-col space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-900">
            <div className="flex">
              <button
                onClick={() => {
                  onPlayClick();
                  onTabChange("terminal");
                }}
                onMouseEnter={onPlayHover}
                className={`pb-2.5 px-4 font-bold text-[10px] tracking-widest transition-all border-b-2 flex items-center gap-1.5 font-mono uppercase ${
                  activeTab === "terminal"
                    ? "text-kiwi border-kiwi"
                    : "text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Terminal className="w-3.5 h-3.5" /> LIVE CONSOLE FEED
              </button>
              <button
                onClick={() => {
                  onPlayClick();
                  onTabChange("draft");
                }}
                onMouseEnter={onPlayHover}
                className={`pb-2.5 px-4 font-bold text-[10px] tracking-widest transition-all border-b-2 flex items-center gap-1.5 font-mono uppercase ${
                  activeTab === "draft"
                    ? "text-kiwi border-kiwi"
                    : "text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <FileCode2 className="w-3.5 h-3.5" /> COMPILED REPORT
              </button>
            </div>

            {socketStatus === "running" && (
              <Button
                size="sm"
                variant="outline"
                onClick={onCancelRun}
                disabled={isCancelling}
                className="h-7 px-3 mr-2 mb-2 text-[9px] font-mono font-bold tracking-wider text-rose-500 border-rose-950/20 hover:bg-rose-950/10 hover:border-rose-500 rounded-lg flex items-center gap-1"
              >
                <svg className="w-3 h-3 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M18.36 18.36A9 9 0 015.64 5.64m12.72 12.72A9 9 0 005.64 5.64m12.72 12.72L5.64 5.64"
                  />
                </svg>
                {isCancelling ? "CANCELLING..." : "STOP RUN"}
              </Button>
            )}
          </div>

          {activeTab === "terminal" ? (
            <AgentTerminal events={events} />
          ) : (
            <div className="flex flex-col justify-between h-[460px]">
              <div className="flex-1 min-h-0">
                <MarkdownOutput content={finalOutput} className="h-full" />
              </div>

              {(selectedRun?.status === "complete" || socketStatus === "complete") && (() => {
                const costUsd = tokenUsage?.estimated_cost_usd ?? selectedRun?.token_cost_usd ?? 0;
                const totalTokens = tokenUsage?.total_tokens ?? 0;
                const reportText = finalOutput || selectedRun?.final_output || "";

                const handleDownloadMarkdown = () => {
                  onPlayClick();
                  const blob = new Blob([reportText], { type: "text/markdown;charset=utf-8" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `hive-report-${selectedRunId.slice(0, 8)}.md`;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                  toast.success("Downloaded report as Markdown");
                };

                return (
                <div className="mt-4 p-3 bg-slate-900/40 border border-slate-350 dark:border-slate-900 rounded-xl flex items-center justify-between font-mono text-[10px] backdrop-blur-md shrink-0">
                  <div className="flex items-center gap-2.5">
                    <span className="text-slate-700 dark:text-slate-400 font-bold uppercase tracking-wider">
                      Feedback & Actions
                    </span>
                    {(totalTokens > 0 || costUsd > 0) && (
                      <span className="px-2 py-0.5 rounded bg-kiwi/10 border border-kiwi/20 text-kiwi text-[9px] font-mono">
                        {totalTokens > 0 ? `${totalTokens.toLocaleString()} TOKENS` : ""}
                        {totalTokens > 0 && costUsd > 0 ? " · " : ""}
                        {costUsd > 0 ? `~$${costUsd.toFixed(4)}` : ""}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        onPlayClick();
                        navigator.clipboard.writeText(reportText);
                        toast.success("Copied report to clipboard");
                      }}
                      className="h-8 w-8 rounded-lg bg-slate-200/50 dark:bg-black/35 border border-slate-300 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700 text-slate-750 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition flex items-center justify-center"
                      title="Copy Report"
                    >
                      <Copy className="w-4 h-4" />
                    </button>

                    <button
                      onClick={handleDownloadMarkdown}
                      className="h-8 w-8 rounded-lg bg-slate-200/50 dark:bg-black/35 border border-slate-300 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700 text-slate-750 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition flex items-center justify-center"
                      title="Download Markdown"
                    >
                      <Download className="w-4 h-4" />
                    </button>

                    {!isGuest && (
                      <button
                        onClick={() => onVote("up")}
                        className={`h-8 w-8 rounded-lg border transition flex items-center justify-center ${
                          selectedRun?.rating === "up"
                            ? "bg-kiwi/15 border-kiwi text-kiwi shadow-md shadow-kiwi/10"
                            : "bg-slate-200/50 dark:bg-black/35 border-slate-300 dark:border-slate-800 hover:border-kiwi/40 dark:hover:border-kiwi/30 text-slate-750 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                        }`}
                        title="Was this helpful?"
                      >
                        <ThumbsUp className="w-4 h-4" />
                      </button>
                    )}

                    {!isGuest && (
                      <button
                        onClick={() => onVote("down")}
                        className={`h-8 w-8 rounded-lg border transition flex items-center justify-center ${
                          selectedRun?.rating === "down"
                            ? "bg-rose-500/15 border-rose-500 text-rose-500 shadow-md shadow-rose-500/10"
                            : "bg-slate-200/50 dark:bg-black/35 border-slate-300 dark:border-slate-800 hover:border-rose-500/40 dark:hover:border-rose-500/30 text-slate-750 dark:text-slate-400 hover:text-rose-500 dark:hover:text-rose-450"
                        }`}
                        title="Was this unhelpful?"
                      >
                        <ThumbsDown className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      onClick={() => {
                        onPlayClick();
                        onRerun(selectedRun?.task || "");
                      }}
                      className="h-8 w-8 rounded-lg bg-slate-200/50 dark:bg-black/35 border border-slate-300 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700 text-slate-750 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition flex items-center justify-center"
                      title="Rerun Task"
                    >
                      <RotateCw className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                );
              })()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
