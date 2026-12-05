"use client";

import React from "react";
import {
  Crosshair,
  Radio,
  Lock,
  GitCompare,
  TrendingUp,
  Coins,
  Bug,
  Target,
  BookOpen,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { ScrambledText } from "@/components/ScrambledText";

const PRESET_USE_CASES = [
  {
    title: "Compare two technologies",
    prompt: "Compare Next.js vs Remix for a startup in 2026",
    icon: GitCompare,
  },
  {
    title: "Market analysis",
    prompt: "Analyze SWE job market in Bangalore vs Hyderabad",
    icon: TrendingUp,
  },
  {
    title: "Investment research",
    prompt: "Research Nvidia stock — buy, hold, or sell right now?",
    icon: Coins,
  },
  {
    title: "Debug my code",
    prompt: "Debug this Python function and explain what's wrong: [paste]",
    icon: Bug,
  },
  {
    title: "Competitive analysis",
    prompt: "Compare Notion vs Linear for a dev team of 5",
    icon: Target,
  },
  {
    title: "Learn a topic",
    prompt: "Explain RAG architecture with a working Python example",
    icon: BookOpen,
  },
];

interface TaskComposerProps {
  taskInput: string;
  isSubmitting: boolean;
  backendHealth: "online" | "offline" | "checking";
  rateLimited: boolean;
  formattedResetTime: string;
  isGuest: boolean;
  onTaskChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onLogout: () => void;
  onPlayClick: () => void;
  onPlayHover: () => void;
}

export function TaskComposer({
  taskInput,
  isSubmitting,
  backendHealth,
  rateLimited,
  formattedResetTime,
  isGuest,
  onTaskChange,
  onSubmit,
  onLogout,
  onPlayClick,
  onPlayHover,
}: TaskComposerProps) {
  return (
    <div className="flex-1 overflow-y-auto pr-1 scrollbar-none">
      <Card className="border-slate-300 dark:border-slate-900 bg-card/80 dark:bg-black/40 shadow-2xl relative overflow-hidden backdrop-blur-md glow-border-kiwi">
        <div className="absolute top-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-transparent via-kiwi/40 to-transparent" />

        <CardHeader>
          <CardTitle className="text-xs font-mono text-kiwi tracking-widest flex items-center gap-2">
            <Crosshair className="w-4 h-4" /> <ScrambledText text="What do you want to accomplish?" delay={200} />
          </CardTitle>
          <CardDescription className="text-[10px] text-slate-600 dark:text-slate-400 font-mono">
            Describe your goal. Hive's agents will research, write code, and deliver a complete answer together.
          </CardDescription>
        </CardHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-3">
          <CardContent className="space-y-4">
            {rateLimited && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-tangy/15 border border-tangy/30 text-[10px] font-mono text-tangy animate-[pulse_3s_infinite] backdrop-blur-md">
                <div className="flex items-center gap-2">
                  <Radio className="w-3.5 h-3.5 text-tangy animate-pulse flex-shrink-0" />
                  <span>
                    You are out of free{" "}
                    <span className="underline decoration-tangy decoration-1 underline-offset-2">messages</span> until{" "}
                    {formattedResetTime}
                  </span>
                </div>
                {isGuest && (
                  <button
                    type="button"
                    onClick={() => {
                      onPlayClick();
                      onLogout();
                    }}
                    className="bg-white hover:bg-slate-250 text-black text-[9px] font-bold tracking-wider px-3 py-1 rounded transition-all font-mono uppercase flex-shrink-0"
                  >
                    Login
                  </button>
                )}
              </div>
            )}

            <Textarea
              placeholder='e.g. "Research the top AI frameworks in 2026 and write a comparison with code examples"'
              value={taskInput}
              onChange={(e) => onTaskChange(e.target.value)}
              disabled={rateLimited}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  if (e.ctrlKey || e.shiftKey) {
                    return;
                  } else {
                    e.preventDefault();
                    if (taskInput.trim() && !isSubmitting && backendHealth === "online" && !rateLimited) {
                      const form = e.currentTarget.form;
                      if (form) {
                        form.requestSubmit();
                      }
                    }
                  }
                }
              }}
              required
              className="min-h-[110px] bg-slate-100 dark:bg-slate-900 border-slate-300 dark:border-slate-850 text-xs font-mono text-slate-800 dark:text-slate-300 placeholder:text-slate-550 dark:placeholder:text-slate-655 focus-visible:ring-kiwi rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
            />

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
              {PRESET_USE_CASES.map((preset, index) => {
                const IconComponent = preset.icon;
                return (
                  <div
                    key={index}
                    onClick={() => {
                      if (rateLimited) return;
                      onPlayClick();
                      onTaskChange(preset.prompt);
                    }}
                    onMouseEnter={() => {
                      if (!rateLimited) onPlayHover();
                    }}
                    className={`p-3 border rounded-xl flex flex-col gap-2 transition-all duration-200 ${
                      rateLimited
                        ? "opacity-40 cursor-not-allowed border-slate-300 dark:border-slate-900 bg-slate-200/5 dark:bg-slate-900/10"
                        : "bg-slate-200/20 hover:bg-slate-300/30 dark:bg-slate-900/35 dark:hover:bg-slate-900/70 border-slate-300 hover:border-slate-400 dark:border-slate-900 dark:hover:border-kiwi/30 cursor-pointer group"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className={`p-1 rounded-lg transition-all ${
                          rateLimited
                            ? "bg-slate-200/5 dark:bg-black/20 text-slate-500"
                            : "bg-slate-300/30 dark:bg-black/40 text-slate-700 dark:text-slate-400 group-hover:text-kiwi dark:group-hover:bg-kiwi/15 dark:group-hover:text-kiwi"
                        }`}
                      >
                        <IconComponent className="w-3.5 h-3.5" />
                      </div>
                      <span
                        className={`text-[10px] font-bold tracking-wider font-mono uppercase transition-colors ${
                          rateLimited ? "text-slate-500" : "text-slate-800 dark:text-slate-300 group-hover:text-kiwi"
                        }`}
                      >
                        {preset.title}
                      </span>
                    </div>
                    <p
                      className={`text-[10px] line-clamp-2 leading-relaxed transition-colors ${
                        rateLimited ? "text-slate-550 dark:text-slate-600" : "text-slate-600 dark:text-slate-500"
                      }`}
                    >
                      {preset.prompt}
                    </p>
                  </div>
                );
              })}
            </div>
          </CardContent>
          <CardFooter className="flex justify-between border-t border-slate-200 dark:border-slate-900/60 p-4 bg-slate-50/50 dark:bg-black/30">
            <div className="text-[9px] text-slate-600 dark:text-slate-400 flex items-center gap-1.5 font-mono">
              <Lock className="w-3.5 h-3.5 text-kiwi" /> Powered by Groq · Gemini · Tavily · E2B
            </div>
            <Button
              type="submit"
              onMouseEnter={onPlayHover}
              disabled={!taskInput.trim() || isSubmitting || backendHealth !== "online" || rateLimited}
              className="bg-kiwi hover:bg-kiwi/90 text-slate-950 font-bold font-mono text-[10px] tracking-widest py-2 px-5 rounded-lg flex items-center gap-1.5 transition shadow-lg shadow-kiwi/15 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Run Agents
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
