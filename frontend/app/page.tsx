"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Cpu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { toast } from "sonner";

import { useAgentSocket } from "../hooks/useAgentSocket";
import { useAuth } from "../hooks/useAuth";
import { audioManager } from "../lib/audio";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ScrambledText } from "@/components/ScrambledText";
import { BootOverlay } from "@/components/dashboard/BootOverlay";
import { AuthScreen } from "@/components/dashboard/AuthScreen";
import { RunHistorySidebar } from "@/components/dashboard/RunHistorySidebar";
import { SettingsMenu } from "@/components/dashboard/SettingsMenu";
import { TaskComposer } from "@/components/dashboard/TaskComposer";
import { RunWorkspace } from "@/components/dashboard/RunWorkspace";
import { GuestLimitModal } from "@/components/dashboard/GuestLimitModal";
import { DBRun } from "@/types/run";

export default function MainPage() {
  const [taskInput, setTaskInput] = useState("");
  const [runs, setRuns] = useState<DBRun[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [backendHealth, setBackendHealth] = useState<"online" | "offline" | "checking">("checking");
  const [activeTab, setActiveTab] = useState<"terminal" | "draft">("terminal");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [showBootLoader, setShowBootLoader] = useState(true);
  const [bootProgress, setBootProgress] = useState(0);
  const [bootLogs, setBootLogs] = useState<string[]>([]);
  const [bootFinished, setBootFinished] = useState(false);

  const { user, session, loading: authLoading, logout, loginAsGuest } = useAuth();
  const socket = useAgentSocket();
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

  const [rateLimited, setRateLimited] = useState(false);
  const [rateLimitResetTime, setRateLimitResetTime] = useState<string | null>(null);
  const [showGuestLimitModal, setShowGuestLimitModal] = useState(false);

  const handleHoverSound = () => audioManager.playHover();
  const handleClickSound = () => audioManager.playClick();

  const handleToggleSound = () => {
    const newState = audioManager.toggle();
    setSoundEnabled(newState);
    audioManager.playClick();
  };

  useEffect(() => {
    const savedTheme = localStorage.getItem("hive_theme");
    if (savedTheme === "light") {
      setIsDarkMode(false);
      document.documentElement.classList.remove("dark");
    } else {
      setIsDarkMode(true);
      document.documentElement.classList.add("dark");
    }
  }, []);

  const toggleTheme = () => {
    handleClickSound();
    const nextMode = !isDarkMode;
    setIsDarkMode(nextMode);
    if (nextMode) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("hive_theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("hive_theme", "light");
    }
  };

  const formatResetTime = (isoString: string | null) => {
    if (!isoString) return "";
    try {
      return new Date(isoString).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "";
    }
  };

  const fetchRateLimitStatus = useCallback(async (showModalIfLimited = true) => {
    if (!session?.access_token) return;
    try {
      const res = await fetch(`${apiUrl}/api/rate-limit-status`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setRateLimited(data.rate_limited);
        setRateLimitResetTime(data.reset_at || null);
        if (showModalIfLimited && data.rate_limited && user?.id === "guest_user") {
          setShowGuestLimitModal(true);
        }
      }
    } catch (err) {
      console.error("Error fetching rate limit status:", err);
    }
  }, [apiUrl, session, user]);

  const checkHealth = useCallback(async () => {
    try {
      const res = await fetch(`${apiUrl}/health`);
      setBackendHealth(res.ok ? "online" : "offline");
    } catch {
      setBackendHealth("offline");
    }
  }, [apiUrl]);

  const fetchRuns = useCallback(
    async (silently = false) => {
      if (!session?.access_token || session.access_token === "guest_token") return;
      try {
        const res = await fetch(`${apiUrl}/api/runs`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (res.ok) {
          setRuns(await res.json());
        }
      } catch {
        if (!silently) {
          toast.error("Failed to load run history", {
            description: "Verify that the backend service is running on port 8000.",
          });
        }
      }
    },
    [apiUrl, session]
  );

  useEffect(() => {
    setSoundEnabled(audioManager.isEnabled());
    checkHealth();
    fetchRuns(true);
    fetchRateLimitStatus();

    if (typeof window !== "undefined" && sessionStorage.getItem("hive_booted") === "true") {
      setShowBootLoader(false);
      setBootFinished(true);
      setBootProgress(100);
      return;
    }

    const logsTemplate = [
      "[0.05s] BOOT_SEQUENCE: INITIALIZING GRAPH DIRECTORY...",
      "[0.35s] CLIENT_SOUNDS: ENABLING WEB AUDIO OSCILLATORS...",
      "[0.80s] GRAPH_TOPOLOGY: LOADED (SUPERVISOR, RESEARCHER, CODER, WRITER, CRITIC)",
      "[1.30s] SECURE_ENVIRONMENT: BINDING LOCAL DB PORT 5432...",
      "[1.85s] PORTAL_FRAMEWORK: LOADING RADIAL HUD SYSTEM...",
      "[2.40s] API_TUNNEL: ONLINE AT HTTP://LOCALHOST:8000...",
      "[2.90s] SYNAPSE COMPLETED. HIVE CONSOLE FULLY DEPLOYED.",
    ];

    const totalSteps = 100;
    const timer = setInterval(() => {
      setBootProgress((prev) => {
        const next = prev + 1;
        if (next === 5) setBootLogs([logsTemplate[0]]);
        if (next === 20) setBootLogs((p) => [...p, logsTemplate[1]]);
        if (next === 40) setBootLogs((p) => [...p, logsTemplate[2]]);
        if (next === 60) setBootLogs((p) => [...p, logsTemplate[3]]);
        if (next === 75) setBootLogs((p) => [...p, logsTemplate[4]]);
        if (next === 90) setBootLogs((p) => [...p, logsTemplate[5]]);
        if (next === 99) setBootLogs((p) => [...p, logsTemplate[6]]);
        if (next % 3 === 0) audioManager.playDataTick();

        if (next >= totalSteps) {
          clearInterval(timer);
          setBootFinished(true);
          audioManager.playSuccess();
          if (typeof window !== "undefined") {
            sessionStorage.setItem("hive_booted", "true");
          }
          setTimeout(() => setShowBootLoader(false), 600);
          return totalSteps;
        }
        return next;
      });
    }, 25);

    return () => clearInterval(timer);
  }, [checkHealth, fetchRuns, fetchRateLimitStatus]);

  useEffect(() => {
    if (session?.access_token) {
      fetchRateLimitStatus(!selectedRunId);
    } else {
      setRateLimited(false);
      setRateLimitResetTime(null);
    }
  }, [session, selectedRunId, fetchRateLimitStatus]);

  useEffect(() => {
    if (selectedRunId && socket.status !== "idle") {
      setRuns((prevRuns) =>
        prevRuns.map((r) =>
          r.id === selectedRunId
            ? {
                ...r,
                status:
                  socket.status === "running"
                    ? "running"
                    : socket.status === "error"
                      ? "error"
                      : socket.status === "cancelled"
                        ? "cancelled"
                        : "complete",
                step_count: socket.stepCount,
                final_output: socket.finalOutput || r.final_output,
                token_cost_usd:
                  socket.tokenUsage?.estimated_cost_usd ?? r.token_cost_usd,
              }
            : r
        )
      );
    }
  }, [selectedRunId, socket.status, socket.stepCount, socket.finalOutput]);

  const handleSelectRun = async (run: DBRun) => {
    handleClickSound();
    setSelectedRunId(run.id);
    socket.reset();

    if (run.status === "running") {
      socket.connect(run.id, session?.access_token);
      setActiveTab("terminal");
    } else {
      socket.setStatus(run.status);
      socket.setStepCount(run.step_count);
      if (run.final_output) {
        socket.setFinalOutput(run.final_output);
        setActiveTab("draft");
      } else {
        setActiveTab("terminal");
      }
    }
  };

  const handleStartRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskInput.trim() || isSubmitting || rateLimited) return;

    handleClickSound();
    setIsSubmitting(true);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (session?.access_token) {
        headers["Authorization"] = `Bearer ${session.access_token}`;
      }

      const res = await fetch(`${apiUrl}/api/runs`, {
        method: "POST",
        headers,
        body: JSON.stringify({ task: taskInput }),
      });

      if (!res.ok) {
        if (res.status === 429) {
          const errData = await res.json();
          const detail = errData.detail || {};
          setRateLimited(true);
          setRateLimitResetTime(detail.reset_at || null);
          if (user?.id === "guest_user") setShowGuestLimitModal(true);
          throw new Error(detail.message || "You are out of free messages");
        }
        throw new Error("HTTP error " + res.status);
      }

      const data = await res.json();
      const newRunId = data.run_id;

      toast.success("Task Submitted!", { description: "Agent execution started in background." });

      const newRun: DBRun = {
        id: newRunId,
        task: taskInput,
        status: "running",
        step_count: 0,
        created_at: new Date().toISOString(),
        final_output: null,
        completed_at: null,
        trace_url: null,
      };
      setRuns((prev) => [newRun, ...prev]);
      setTaskInput("");
      setSelectedRunId(newRunId);

      socket.connect(newRunId, session?.access_token);
      setActiveTab("terminal");

      await fetchRuns(true);
      // Silently update rate-limit state without interrupting the active run with a modal
      fetchRateLimitStatus(false);
    } catch (err: any) {
      console.error(err);
      audioManager.playAlert();
      toast.error("Execution failed to start", {
        description: err.message || "Failed to contact the backend server.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNewRunRequest = () => {
    handleClickSound();
    setSelectedRunId(null);
    socket.reset();
    setActiveTab("terminal");
    if (rateLimited && user?.id === "guest_user") {
      setShowGuestLimitModal(true);
    }
  };

  const handleDeleteRun = async (e: React.MouseEvent, runId: string) => {
    e.stopPropagation();
    handleClickSound();

    const previousRuns = [...runs];
    setRuns((prev) => prev.filter((r) => r.id !== runId));
    if (selectedRunId === runId) {
      setSelectedRunId(null);
      socket.reset();
    }

    try {
      const headers: Record<string, string> = {};
      if (session?.access_token) headers["Authorization"] = `Bearer ${session.access_token}`;

      const res = await fetch(`${apiUrl}/api/runs/${runId}`, { method: "DELETE", headers });
      if (!res.ok) throw new Error("HTTP error " + res.status);
      toast.success("Task deleted successfully");
      fetchRateLimitStatus();
    } catch (err: any) {
      console.error(err);
      audioManager.playAlert();
      setRuns(previousRuns);
      toast.error("Failed to delete task", {
        description: err.message || "An error occurred while deleting the task run.",
      });
    }
  };

  const handleCancelRun = async () => {
    if (!selectedRunId || isCancelling) return;
    handleClickSound();
    setIsCancelling(true);
    try {
      const headers: Record<string, string> = {};
      if (session?.access_token) headers["Authorization"] = `Bearer ${session.access_token}`;

      const res = await fetch(`${apiUrl}/api/runs/${selectedRunId}/cancel`, { method: "POST", headers });
      if (res.ok) {
        toast.success("Execution stopped by operator");
        setRuns((prev) =>
          prev.map((r) => (r.id === selectedRunId ? { ...r, status: "cancelled" } : r))
        );
        socket.setStatus("cancelled");
      } else {
        const data = await res.json();
        throw new Error(data.detail || "Failed to cancel run");
      }
    } catch (err: any) {
      console.error(err);
      audioManager.playAlert();
      toast.error("Failed to cancel run", { description: err.message });
    } finally {
      setIsCancelling(false);
    }
  };

  const handleVote = async (rating: "up" | "down") => {
    if (!selectedRunId) return;
    handleClickSound();
    setRuns((prev) => prev.map((r) => (r.id === selectedRunId ? { ...r, rating } : r)));

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (session?.access_token) headers["Authorization"] = `Bearer ${session.access_token}`;

      const res = await fetch(`${apiUrl}/api/runs/${selectedRunId}/feedback`, {
        method: "POST",
        headers,
        body: JSON.stringify({ rating }),
      });

      if (res.ok) {
        toast.success("Thank you for your feedback!", {
          description: "Feedback saved to improve future model routing decisions.",
        });
      } else {
        throw new Error("HTTP error " + res.status);
      }
    } catch (err) {
      console.error("Error submitting feedback:", err);
      toast.error("Failed to save feedback");
    }
  };

  const selectedRun = runs.find((r) => r.id === selectedRunId);
  const formattedResetTime = formatResetTime(rateLimitResetTime);

  if (showBootLoader) {
    return (
      <BootOverlay bootProgress={bootProgress} bootLogs={bootLogs} bootFinished={bootFinished} />
    );
  }

  if (authLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-black text-white font-mono gap-4 select-none">
        <div className="absolute inset-0 hud-grid opacity-15 pointer-events-none z-0" />
        <div className="absolute inset-0 hud-scanline pointer-events-none z-1" />
        <Logo className="w-28 h-auto text-kiwi animate-pulse z-10" />
        <div className="text-xs text-kiwi tracking-widest animate-pulse z-10">AUTHENTICATING...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onLoginAsGuest={loginAsGuest} onPlayClick={handleClickSound} />;
  }

  return (
    <div className="flex flex-1 overflow-hidden h-screen bg-background dark:bg-black font-sans select-none relative text-slate-800 dark:text-slate-100">
      <div className="absolute inset-0 hud-grid opacity-[0.03] dark:opacity-10 pointer-events-none" />
      <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-kiwi/5 to-transparent animate-sweep-bar pointer-events-none z-10" />

      <RunHistorySidebar
        sidebarOpen={sidebarOpen}
        backendHealth={backendHealth}
        runs={runs}
        selectedRunId={selectedRunId}
        onNewRun={handleNewRunRequest}
        onRefreshRuns={() => fetchRuns()}
        onSelectRun={handleSelectRun}
        onDeleteRun={handleDeleteRun}
        onPlayClick={handleClickSound}
        onPlayHover={handleHoverSound}
      />

      <main className="flex-1 flex flex-col h-full bg-background dark:bg-black overflow-hidden relative z-20">
        <header className="px-6 py-4 border-b border-slate-300 dark:border-slate-900 bg-background dark:bg-black flex items-center justify-between relative">
          <span className="absolute bottom-[-5px] left-[-5px] text-slate-300 dark:text-slate-700 font-mono font-bold text-xs select-none pointer-events-none">+</span>
          <span className="absolute bottom-[-5px] right-[-5px] text-slate-300 dark:text-slate-700 font-mono font-bold text-xs select-none pointer-events-none">+</span>

          <div className="flex items-center gap-3">
            <Button
              size="icon"
              variant="outline"
              onClick={() => {
                handleClickSound();
                setSidebarOpen(!sidebarOpen);
              }}
              onMouseEnter={handleHoverSound}
              className="w-8 h-8 rounded-lg border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              title={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="w-4 h-4 text-slate-600 dark:text-slate-400" />
              ) : (
                <PanelLeftOpen className="w-4 h-4 text-kiwi" />
              )}
            </Button>

            <Separator orientation="vertical" className="h-4 bg-slate-200 dark:bg-slate-800/60" />

            <Cpu className="w-5 h-5 text-kiwi filter drop-shadow-[0_0_8px_rgba(204,255,0,0.3)]" />
            <div>
              <h2 className="text-xs font-bold text-slate-900 dark:text-white tracking-widest font-mono">
                <ScrambledText text="Hive — Multi-Agent AI System" delay={400} />
              </h2>
              <p className="text-[10px] text-slate-600 dark:text-slate-400 font-mono">
                Supervisor · Researcher · Coder · Writer · Critic
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <SettingsMenu
              user={user}
              soundEnabled={soundEnabled}
              isDarkMode={isDarkMode}
              onToggleSound={handleToggleSound}
              onToggleTheme={toggleTheme}
              onLogout={logout}
              onPlayClick={handleClickSound}
              onPlayHover={handleHoverSound}
            />
          </div>
        </header>

        <div className="flex-1 overflow-hidden p-6 flex flex-col justify-between">
          {!selectedRunId ? (
            <TaskComposer
              taskInput={taskInput}
              isSubmitting={isSubmitting}
              backendHealth={backendHealth}
              rateLimited={rateLimited}
              formattedResetTime={formattedResetTime}
              isGuest={user?.id === "guest_user"}
              onTaskChange={setTaskInput}
              onSubmit={handleStartRun}
              onLogout={logout}
              onPlayClick={handleClickSound}
              onPlayHover={handleHoverSound}
            />
          ) : (
            <RunWorkspace
              selectedRunId={selectedRunId}
              selectedRun={selectedRun}
              activeTab={activeTab}
              isCancelling={isCancelling}
              isGuest={user?.id === "guest_user"}
              socketStatus={socket.status}
              currentAgent={socket.currentAgent}
              events={socket.events}
              finalOutput={socket.finalOutput}
              tokenUsage={socket.tokenUsage}
              onTabChange={setActiveTab}
              onCancelRun={handleCancelRun}
              onVote={handleVote}
              onRerun={(task) => {
                setTaskInput(task);
                setSelectedRunId(null);
                socket.reset();
                setActiveTab("terminal");
                toast.info("Task prompt loaded for rerun");
              }}
              onInterrupted={() => {
                handleClickSound();
                socket.setCurrentAgent("supervisor");
                socket.setStatus("running");
                fetchRuns(true);
              }}
              onPlayClick={handleClickSound}
              onPlayHover={handleHoverSound}
            />
          )}
        </div>

        <footer className="py-3 px-6 border-t border-slate-200 dark:border-slate-900/60 bg-background/95 dark:bg-black/95 backdrop-blur-sm flex flex-col sm:flex-row items-center justify-between gap-4 text-[9px] text-slate-500 dark:text-slate-500 font-mono select-none z-30">
          <div className="flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 text-center sm:text-left">
            <span>© {new Date().getFullYear()} HIVE SYSTEMS.</span>
            <span className="hidden sm:inline text-slate-350 dark:text-slate-800">•</span>
            <span className="text-slate-550 dark:text-slate-500">
              Hive is a multi-agent AI system and can make mistakes. Please double-check responses.
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-kiwi transition-colors">
              PRIVACY POLICY
            </Link>
            <Link href="/terms" className="hover:text-kiwi transition-colors">
              TERMS OF SERVICE
            </Link>
            <a
              href="https://github.com/Anandakrishnan-VP/Hive"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-kiwi transition-colors"
            >
              GITHUB
            </a>
          </div>
        </footer>
      </main>

      {showGuestLimitModal && (
        <GuestLimitModal
          formattedResetTime={formattedResetTime}
          onClose={() => setShowGuestLimitModal(false)}
          onLogin={logout}
          onPlayClick={handleClickSound}
        />
      )}
    </div>
  );
}
