"use client";

import React from "react";
import { Radio, History, Cpu, Settings, GitCompare } from "lucide-react";
import { Button } from "@/components/ui/button";

interface GuestLimitModalProps {
  formattedResetTime: string;
  onClose: () => void;
  onLogin: () => void;
  onPlayClick: () => void;
}

export function GuestLimitModal({
  formattedResetTime,
  onClose,
  onLogin,
  onPlayClick,
}: GuestLimitModalProps) {
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl w-[550px] max-w-full shadow-2xl relative overflow-hidden backdrop-blur-xl animate-[in_0.2s_ease-out]">
        <div className="absolute top-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-transparent via-tangy to-transparent" />

        <button
          onClick={() => {
            onPlayClick();
            onClose();
          }}
          className="absolute top-4 right-4 text-slate-450 hover:text-white transition-colors"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="p-6 md:p-8 space-y-6">
          <div className="space-y-2">
            <h3 className="text-xl font-bold tracking-tight text-white font-mono uppercase flex items-center gap-2">
              <Radio className="w-5 h-5 text-tangy animate-pulse" /> Login to keep chatting
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed font-mono">
              You hit your 2-query message limit. It resets at{" "}
              <span className="text-tangy font-bold">{formattedResetTime}</span>, or you can login for more runs and
              history.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-4 bg-slate-950/60 border border-slate-800/80 rounded-xl space-y-1">
              <div className="flex items-center gap-2 text-kiwi font-bold text-[10px] tracking-wider font-mono uppercase">
                <History className="w-3.5 h-3.5" /> Save History
              </div>
              <p className="text-[10px] text-slate-450 leading-relaxed">
                Review and search previous runs, logs, and outputs at any time.
              </p>
            </div>

            <div className="p-4 bg-slate-950/60 border border-slate-800/80 rounded-xl space-y-1">
              <div className="flex items-center gap-2 text-kiwi font-bold text-[10px] tracking-wider font-mono uppercase">
                <Cpu className="w-3.5 h-3.5" /> Unlimited Runs
              </div>
              <p className="text-[10px] text-slate-450 leading-relaxed">
                Deploy research, coder, and critic agents with higher limits.
              </p>
            </div>

            <div className="p-4 bg-slate-950/60 border border-slate-800/80 rounded-xl space-y-1">
              <div className="flex items-center gap-2 text-kiwi font-bold text-[10px] tracking-wider font-mono uppercase">
                <Settings className="w-3.5 h-3.5" /> System Control
              </div>
              <p className="text-[10px] text-slate-450 leading-relaxed">
                Set a secure operator password and customize system preferences.
              </p>
            </div>

            <div className="p-4 bg-slate-950/60 border border-slate-800/80 rounded-xl space-y-1">
              <div className="flex items-center gap-2 text-kiwi font-bold text-[10px] tracking-wider font-mono uppercase">
                <GitCompare className="w-3.5 h-3.5" /> Core Sync
              </div>
              <p className="text-[10px] text-slate-450 leading-relaxed">
                Persist runs securely to your PostgreSQL database.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              onClick={() => {
                onPlayClick();
                onClose();
              }}
              className="text-xs font-mono font-bold tracking-wider text-slate-400 hover:text-white"
            >
              Not now
            </Button>
            <Button
              onClick={() => {
                onPlayClick();
                onClose();
                onLogin();
              }}
              className="bg-kiwi hover:bg-kiwi/90 text-slate-950 font-bold font-mono text-xs tracking-wider px-5 py-2 rounded-lg"
            >
              Login
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
