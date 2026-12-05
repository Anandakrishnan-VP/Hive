"use client";

import React, { useState, useEffect, useRef } from "react";
import { Settings, Sun, Moon, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import { audioManager } from "@/lib/audio";
import { Button } from "@/components/ui/button";

interface SettingsMenuProps {
  user: User;
  soundEnabled: boolean;
  isDarkMode: boolean;
  onToggleSound: () => void;
  onToggleTheme: () => void;
  onLogout: () => void;
  onPlayClick: () => void;
  onPlayHover: () => void;
}

export function SettingsMenu({
  user,
  soundEnabled,
  isDarkMode,
  onToggleSound,
  onToggleTheme,
  onLogout,
  onPlayClick,
  onPlayHover,
}: SettingsMenuProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [passwordUpdating, setPasswordUpdating] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (settingsRef.current && !settingsRef.current.contains(event.target as Node)) {
        setSettingsOpen(false);
      }
    }
    if (settingsOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [settingsOpen]);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword.trim() || newPassword.length < 6) {
      toast.error("Password must be at least 6 characters long");
      return;
    }

    onPlayClick();
    setPasswordUpdating(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      toast.success("Password updated successfully!");
      setNewPassword("");
      setShowChangePassword(false);
    } catch (err: any) {
      console.error(err);
      audioManager.playAlert();
      toast.error("Failed to update password", {
        description: err.message || "An error occurred.",
      });
    } finally {
      setPasswordUpdating(false);
    }
  };

  return (
    <div className="relative" ref={settingsRef}>
      <Button
        size="icon"
        variant="outline"
        onClick={() => {
          onPlayClick();
          setSettingsOpen(!settingsOpen);
        }}
        onMouseEnter={onPlayHover}
        className={`w-8 h-8 rounded-lg border-slate-300 dark:border-slate-800 hover:bg-slate-300/40 dark:hover:bg-slate-900 ${
          settingsOpen
            ? "text-kiwi border-kiwi/30 bg-slate-105 dark:bg-slate-900"
            : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
        }`}
        title="System settings"
      >
        <Settings className="w-4 h-4" />
      </Button>

      {settingsOpen && (
        <div className="absolute right-0 mt-2 w-64 bg-popover/95 dark:bg-slate-950/95 border border-slate-300 dark:border-slate-850 rounded-xl p-4 shadow-2xl z-50 backdrop-blur-md flex flex-col gap-4 font-mono text-[11px] glow-border-kiwi animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-900 pb-2">
            <span className="text-kiwi font-bold tracking-widest uppercase">System Config</span>
            <button
              className="h-4 w-4 text-slate-600 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white text-[10px] flex items-center justify-center font-bold"
              onClick={() => setSettingsOpen(false)}
            >
              ✕
            </button>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-slate-700 dark:text-slate-200 font-semibold">Audio Feedback</span>
              <span className="text-[9px] text-slate-600 dark:text-slate-400">Enable UI soundscapes</span>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={onToggleSound}
              className={`h-7 px-3 text-[10px] rounded-lg border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-900 ${
                soundEnabled ? "text-kiwi border-kiwi/30 bg-kiwi/10" : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {soundEnabled ? "ON" : "OFF"}
            </Button>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-slate-700 dark:text-slate-200 font-semibold">System Theme</span>
              <span className="text-[9px] text-slate-600 dark:text-slate-400">Toggle light / dark mode</span>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={onToggleTheme}
              className={`h-7 px-3 text-[10px] rounded-lg border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-1.5 ${
                isDarkMode ? "text-slate-600 dark:text-slate-300" : "text-kiwi border-kiwi/30 bg-kiwi/10"
              }`}
            >
              {isDarkMode ? (
                <>
                  <Moon className="w-3.5 h-3.5" /> DARK
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5 text-kiwi animate-spin-slow" /> LIGHT
                </>
              )}
            </Button>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-900 pt-3 flex flex-col gap-2">
            <div className="text-[9px] text-slate-500 dark:text-slate-500 font-mono truncate">
              OPERATOR: {user?.email} {user?.id === "guest_user" && "(GUEST)"}
            </div>

            {user?.id !== "guest_user" &&
              (showChangePassword ? (
                <form onSubmit={handleUpdatePassword} className="flex flex-col gap-2">
                  <div className="relative">
                    <input
                      type={showNewPassword ? "text" : "password"}
                      required
                      disabled={passwordUpdating}
                      placeholder="New Password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full pl-2 pr-8 py-1 bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-850 rounded-lg text-slate-900 dark:text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-kiwi focus:border-kiwi font-mono text-[10px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onPlayClick();
                        setShowNewPassword(!showNewPassword);
                      }}
                      className="absolute inset-y-0 right-0 pr-2 flex items-center text-slate-500 hover:text-slate-400"
                    >
                      {showNewPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setShowChangePassword(false);
                        setShowNewPassword(false);
                      }}
                      className="h-6 flex-1 text-[9px] rounded-lg"
                    >
                      CANCEL
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={passwordUpdating}
                      className="h-6 flex-1 bg-kiwi hover:bg-kiwi/90 text-slate-950 text-[9px] font-bold rounded-lg"
                    >
                      {passwordUpdating ? "UPDATING..." : "SAVE"}
                    </Button>
                  </div>
                </form>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    onPlayClick();
                    setShowChangePassword(true);
                  }}
                  className="h-7 w-full text-[10px] rounded-lg border-slate-200 dark:border-slate-850 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900"
                >
                  CHANGE PASSWORD
                </Button>
              ))}

            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                onPlayClick();
                onLogout();
              }}
              className="h-7 w-full text-[10px] rounded-lg border-rose-250 hover:border-rose-450 dark:border-rose-950/40 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20"
            >
              LOG OUT CONSOLE
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
