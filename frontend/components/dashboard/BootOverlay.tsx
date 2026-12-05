"use client";

import React from "react";
import { Radio, ChevronRight } from "lucide-react";
import { Logo } from "@/components/Logo";

interface BootOverlayProps {
  bootProgress: number;
  bootLogs: string[];
  bootFinished: boolean;
}

export function BootOverlay({ bootProgress, bootLogs, bootFinished }: BootOverlayProps) {
  return (
    <div
      className={`fixed inset-0 bg-black z-50 select-none transition-all duration-500 ${
        bootFinished ? "opacity-0 scale-105 pointer-events-none" : "opacity-100 scale-100"
      }`}
    >
      <div className="absolute inset-0 hud-grid opacity-15 pointer-events-none z-0" />
      <div className="absolute inset-0 hud-scanline pointer-events-none z-1" />
      <div className="absolute w-[600px] h-[600px] bg-kiwi/5 rounded-full blur-[120px] top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-0 pointer-events-none" />

      <div className="absolute inset-0 flex flex-col items-center justify-between z-10 py-16">
        <div className="flex-1" />

        <div className="flex-shrink-0 flex flex-col items-center justify-center my-4">
          <Logo className="w-56 h-auto text-kiwi" />
          <div className="mt-8 flex flex-col items-center select-none">
            <h1 className="text-4xl font-extrabold tracking-[0.4em] text-white font-mono pl-[0.4em] glow-text-kiwi animate-[pulse_3s_infinite] transition-all duration-300">
              HIVE
            </h1>
            <div className="h-[1px] w-36 bg-gradient-to-r from-transparent via-kiwi/40 to-transparent mt-3.5 relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-kiwi to-transparent -translate-x-full animate-laser-sweep" />
            </div>
          </div>
        </div>

        <div className="flex-1 flex flex-col justify-end items-center w-full">
          <div className="w-[450px] max-w-[90%] font-mono text-center">
            <div className="flex items-center justify-between mb-2.5 px-1 border-b border-kiwi/15 pb-1">
              <span className="text-[10px] tracking-widest text-kiwi uppercase font-bold flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-kiwi" /> Core System Booting
              </span>
              <span className="text-xs text-tangy font-bold glow-text-tangy">
                {bootProgress.toString().padStart(3, "0")}%
              </span>
            </div>

            <div className="h-28 bg-black/80 border border-kiwi/15 rounded-lg p-3 text-left overflow-hidden flex flex-col justify-end gap-1 select-none backdrop-blur-md">
              {bootLogs.slice(-4).map((log, idx) => (
                <div key={idx} className="text-[10px] text-slate-500 flex items-center gap-1">
                  <ChevronRight className="w-3 h-3 text-kiwi flex-shrink-0" />
                  <span className="truncate">{log}</span>
                </div>
              ))}
            </div>

            <div className="flex justify-between items-center mt-3 text-[9px] text-slate-600">
              <span>[X:043 // Y:812]</span>
              <span>SECURE LINK RESOLVED</span>
              <span>LOCALE: AP_SYS_v2.5</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
