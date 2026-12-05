"use client";

import React from "react";
import { History, Plus, RotateCw, Trash2 } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrambledText } from "@/components/ScrambledText";
import { DBRun } from "@/types/run";

interface RunHistorySidebarProps {
  sidebarOpen: boolean;
  backendHealth: "online" | "offline" | "checking";
  runs: DBRun[];
  selectedRunId: string | null;
  onNewRun: () => void;
  onRefreshRuns: () => void;
  onSelectRun: (run: DBRun) => void;
  onDeleteRun: (e: React.MouseEvent, runId: string) => void;
  onPlayClick: () => void;
  onPlayHover: () => void;
}

export function RunHistorySidebar({
  sidebarOpen,
  backendHealth,
  runs,
  selectedRunId,
  onNewRun,
  onRefreshRuns,
  onSelectRun,
  onDeleteRun,
  onPlayClick,
  onPlayHover,
}: RunHistorySidebarProps) {
  return (
    <aside
      className={`bg-sidebar dark:bg-black flex flex-col h-full flex-shrink-0 relative z-20 border-r border-slate-300 dark:border-slate-900/60 transition-all duration-300 ease-in-out overflow-hidden ${
        sidebarOpen ? "w-80 opacity-100" : "w-0 opacity-0 border-r-0 pointer-events-none"
      }`}
    >
      <div className="w-80 h-full flex flex-col flex-shrink-0 relative">
        <div className="p-4 border-b border-slate-300 dark:border-slate-900 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-slate-900/10 dark:bg-kiwi/10 rounded-xl text-slate-900 dark:text-kiwi border border-slate-900/20 dark:border-kiwi/20 shadow-lg shadow-slate-900/5 dark:shadow-kiwi/5">
              <Logo className="w-5 h-5 text-current" hideBackgroundPath />
            </div>
            <div>
              <h1 className="font-bold text-xs text-slate-900 dark:text-white tracking-widest uppercase font-mono">
                <ScrambledText text="HIVE CONSOLE" />
              </h1>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    backendHealth === "online"
                      ? "bg-kiwi animate-pulse"
                      : backendHealth === "checking"
                        ? "bg-amber-500"
                        : "bg-rose-500"
                  }`}
                />
                <span className="text-[9px] text-slate-500 font-mono uppercase">
                  {backendHealth === "online"
                    ? "system online"
                    : backendHealth === "checking"
                      ? "connecting..."
                      : "system offline"}
                </span>
              </div>
            </div>
          </div>
          <Button
            size="icon"
            variant="outline"
            onClick={onNewRun}
            onMouseEnter={onPlayHover}
            className="w-8 h-8 rounded-lg border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            title="Create new task"
          >
            <Plus className="w-4 h-4" />
          </Button>
        </div>

        <div className="p-3 border-b border-slate-200 dark:border-slate-900/60 bg-slate-100/50 dark:bg-black/20">
          <div className="text-[10px] uppercase tracking-widest text-slate-500 font-mono font-bold px-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" /> <ScrambledText text="TASK ARCHIVES" delay={200} />
            </span>
            <button
              onClick={() => {
                onPlayClick();
                onRefreshRuns();
              }}
              onMouseEnter={onPlayHover}
              className="hover:text-slate-900 dark:hover:text-white transition"
            >
              <RotateCw className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 pr-3 space-y-2 custom-scrollbar">
          {runs.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-700 font-mono">
              No previous runs. Submit your first prompt.
            </div>
          ) : (
            runs.map((run) => {
              const isSelected = selectedRunId === run.id;
              const dateStr = new Date(run.created_at).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              });

              return (
                <div
                  key={run.id}
                  onClick={() => onSelectRun(run)}
                  onMouseEnter={onPlayHover}
                  className={`w-full text-left p-3 rounded-xl border transition-all flex flex-col gap-1.5 mb-2 relative overflow-hidden group cursor-pointer ${
                    isSelected
                      ? "bg-slate-300/40 dark:bg-slate-900/80 border-kiwi/40 shadow-lg shadow-kiwi/5"
                      : "bg-card/40 dark:bg-black/50 border-slate-300 dark:border-slate-900 hover:bg-card/70 dark:hover:bg-slate-900/30 hover:border-slate-400 dark:hover:border-slate-800"
                  }`}
                >
                  {isSelected && <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-kiwi" />}

                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`text-[11px] font-mono font-bold truncate ${
                        isSelected ? "text-kiwi" : "text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {run.task}
                    </span>
                    <Badge
                      variant="outline"
                      className={`text-[8px] px-1.5 py-0 font-mono capitalize border-0 ${
                        run.status === "complete"
                          ? "text-kiwi bg-kiwi/10"
                          : run.status === "error"
                            ? "bg-rose-600 text-white dark:bg-rose-950/20 dark:text-rose-400"
                            : run.status === "cancelled"
                              ? "bg-slate-200 text-slate-800 dark:bg-slate-900/60 dark:text-slate-400 border border-slate-350 dark:border-slate-800"
                              : "text-tangy bg-tangy/10 animate-pulse"
                      }`}
                    >
                      {run.status}
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between text-[9px] text-slate-600 dark:text-slate-500 font-mono">
                    <span>{dateStr}</span>
                    <div className="flex items-center gap-2">
                      <span>STEPS: {run.step_count}</span>
                      <button
                        onClick={(e) => onDeleteRun(e, run.id)}
                        className="opacity-0 group-hover:opacity-100 text-slate-600 dark:text-slate-500 hover:text-rose-500 transition duration-150 p-0.5"
                        title="Delete run"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
}
