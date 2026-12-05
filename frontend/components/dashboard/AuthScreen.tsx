"use client";

import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabaseClient";
import { audioManager } from "@/lib/audio";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ScrambledText } from "@/components/ScrambledText";

interface AuthScreenProps {
  onLoginAsGuest: () => void;
  onPlayClick: () => void;
}

export function AuthScreen({ onLoginAsGuest, onPlayClick }: AuthScreenProps) {
  const [authMode, setAuthMode] = useState<"login" | "signup" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    if (authMode !== "forgot" && !password.trim()) return;

    onPlayClick();
    setAuthSubmitting(true);
    try {
      if (authMode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Successfully logged in!");
      } else if (authMode === "signup") {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        toast.success("Signup successful! Operator registered.");
      } else if (authMode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}`,
        });
        if (error) throw error;
        toast.success("Password reset email sent! Please check your inbox.");
        setAuthMode("login");
      }
    } catch (err: any) {
      console.error(err);
      audioManager.playAlert();
      toast.error("Authentication failed", {
        description: err.message || "Please check your credentials and try again.",
      });
    } finally {
      setAuthSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background dark:bg-black p-4 relative font-mono text-xs select-none">
      <div className="absolute inset-0 hud-grid opacity-[0.03] dark:opacity-10 pointer-events-none" />
      <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-kiwi/5 to-transparent animate-sweep-bar pointer-events-none z-10" />

      <div className="w-full max-w-md p-6 bg-card/60 dark:bg-black/40 border border-slate-350 dark:border-slate-900 rounded-2xl shadow-2xl backdrop-blur-md relative overflow-hidden glow-border-kiwi z-20">
        <div className="absolute top-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-transparent via-kiwi/40 to-transparent" />

        <div className="flex flex-col items-center mb-6">
          <Logo className="w-24 h-auto text-kiwi mb-4" />
          <h2 className="text-sm font-bold tracking-widest text-slate-900 dark:text-white uppercase">
            <ScrambledText
              text={
                authMode === "login"
                  ? "HIVE CONSOLE LOGIN"
                  : authMode === "signup"
                    ? "HIVE REGISTRATION"
                    : "RECOVER CREDENTIALS"
              }
              key={authMode}
            />
          </h2>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
            {authMode === "login"
              ? "Enter your email and password to log in"
              : authMode === "signup"
                ? "Register a new email and password"
                : "Enter your email to request a reset link"}
          </p>
        </div>

        <form onSubmit={handleAuthSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-400">
              Email Address
            </label>
            <input
              type="email"
              required
              disabled={authSubmitting}
              placeholder="operator@hive.sys"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-850 rounded-lg text-slate-900 dark:text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-kiwi focus:border-kiwi font-mono"
            />
          </div>

          {authMode !== "forgot" && (
            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-400">
                  Password
                </label>
                {authMode === "login" && (
                  <button
                    type="button"
                    onClick={() => {
                      onPlayClick();
                      setAuthMode("forgot");
                    }}
                    className="text-[9px] text-kiwi hover:underline uppercase tracking-wider"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  disabled={authSubmitting}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-3 pr-10 py-2 bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-850 rounded-lg text-slate-900 dark:text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-kiwi focus:border-kiwi font-mono"
                />
                <button
                  type="button"
                  onClick={() => {
                    onPlayClick();
                    setShowPassword(!showPassword);
                  }}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-400"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          <Button
            type="submit"
            disabled={authSubmitting}
            className="w-full bg-kiwi hover:bg-kiwi/90 text-slate-950 font-bold text-xs py-2.5 rounded-lg flex items-center justify-center gap-1.5 transition-all shadow-lg shadow-kiwi/15 mt-2"
          >
            {authSubmitting ? (
              <span className="animate-pulse">PROCESSING...</span>
            ) : (
              <span>
                {authMode === "login"
                  ? "INITIALIZE CONSOLE"
                  : authMode === "signup"
                    ? "CREATE OPERATOR"
                    : "SEND RESET EMAIL"}
              </span>
            )}
          </Button>
        </form>

        <div className="mt-5 text-center border-t border-slate-200 dark:border-slate-900 pt-4 flex flex-col gap-2">
          {authMode === "forgot" ? (
            <button
              type="button"
              onClick={() => {
                onPlayClick();
                setAuthMode("login");
              }}
              className="text-[10px] text-kiwi hover:underline tracking-wider uppercase"
            >
              Back to Log In
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onPlayClick();
                setAuthMode(authMode === "login" ? "signup" : "login");
              }}
              className="text-[10px] text-kiwi hover:underline tracking-wider uppercase font-bold"
            >
              {authMode === "login" ? "Create operator credentials" : "Existing operator? Log In"}
            </button>
          )}
          <Separator className="my-1 bg-slate-200 dark:bg-slate-900/50" />
          <button
            type="button"
            onClick={() => {
              onPlayClick();
              onLoginAsGuest();
            }}
            className="text-[10px] text-slate-500 hover:text-slate-950 dark:hover:text-kiwi hover:underline tracking-wider uppercase font-bold"
          >
            Continue as Guest
          </button>
        </div>
      </div>
    </div>
  );
}
