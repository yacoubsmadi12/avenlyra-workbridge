import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { useState } from "react";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { DashboardLayoutSkeleton } from "./components/DashboardLayoutSkeleton";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";

const SKILL_NODES = [
  { label: "UX Research", x: 118, y: 62, color: "#67E8F9" },
  { label: "Analytics", x: 478, y: 52, color: "#F9A8D4" },
  { label: "Leadership", x: 532, y: 168, color: "#FCD34D" },
  { label: "Engineering", x: 356, y: 262, color: "#6EE7B7" },
  { label: "Storytelling", x: 82, y: 238, color: "#C4B5FD" },
] as const;

const EXPLAIN_CARDS = [
  { step: 1, title: "Share", text: "Publish projects and show your real skills." },
  { step: 2, title: "Learn", text: "Request a session from a colleague." },
  { step: 3, title: "Earn", text: "Collect points and climb the levels." },
  { step: 4, title: "Grow", text: "HR follows activity and progress." },
] as const;

function SkillConstellation() {
  const cx = 300;
  const cy = 158;
  return (
    <svg
      className="wb-constellation h-auto w-full"
      viewBox="0 0 600 320"
      role="img"
      aria-label="Your skills connected around you: UX Research, Analytics, Leadership, Engineering and Storytelling"
    >
      <defs>
        <radialGradient id="wb-you-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#67E8F9" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Faint orbit ellipses */}
      <ellipse cx={cx} cy={cy} rx="238" ry="118" fill="none" stroke="#C4B5FD" strokeOpacity="0.16" strokeWidth="1" transform="rotate(-12 300 158)" />
      <ellipse cx={cx} cy={cy} rx="238" ry="118" fill="none" stroke="#67E8F9" strokeOpacity="0.12" strokeWidth="1" transform="rotate(24 300 158)" />
      <ellipse cx={cx} cy={cy} rx="150" ry="74" fill="none" stroke="#F4F2FF" strokeOpacity="0.08" strokeWidth="1" transform="rotate(-32 300 158)" />

      {/* Flowing connections from center to each skill */}
      {SKILL_NODES.map(node => (
        <line
          key={node.label}
          className="wb-constellation-line"
          x1={cx}
          y1={cy}
          x2={node.x}
          y2={node.y}
          stroke={node.color}
          strokeOpacity="0.65"
          strokeWidth="1.6"
        />
      ))}

      {/* Central "You" node */}
      <circle className="wb-halo" cx={cx} cy={cy} r="34" fill="url(#wb-you-glow)" />
      <circle cx={cx} cy={cy} r="17" fill="#0B0820" stroke="#67E8F9" strokeWidth="2" />
      <circle className="wb-node-pulse" cx={cx} cy={cy} r="6" fill="#67E8F9" />
      <text x={cx} y={cy + 42} textAnchor="middle" fill="#F4F2FF" fontSize="15" fontWeight="700" fontFamily="Sora, sans-serif">
        You
      </text>

      {/* Skill nodes */}
      {SKILL_NODES.map((node, i) => (
        <g key={node.label}>
          <circle
            className="wb-node-pulse"
            cx={node.x}
            cy={node.y}
            r="7"
            fill={node.color}
            style={{ animationDelay: `${i * 0.45}s` }}
          />
          <circle cx={node.x} cy={node.y} r="13" fill="none" stroke={node.color} strokeOpacity="0.35" strokeWidth="1" />
          <text
            x={node.x}
            y={node.y - 20}
            textAnchor="middle"
            fill="#F4F2FF"
            fontSize="13"
            fontWeight="600"
            fontFamily="Sora, sans-serif"
          >
            {node.label}
          </text>
        </g>
      ))}

      {/* Tiny background stars */}
      {[
        [36, 36], [562, 30], [540, 292], [48, 288], [300, 24], [210, 292],
      ].map(([x, y], i) => (
        <circle key={i} className="wb-node-pulse" cx={x} cy={y} r="2" fill="#F4F2FF" fillOpacity="0.6" style={{ animationDelay: `${i * 0.3}s` }} />
      ))}
    </svg>
  );
}

function LoginPage({ error }: { error?: unknown }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [localError, setLocalError] = useState("");
  const localLogin = trpc.auth.localLogin.useMutation({
    onSuccess: result => {
      if (result.success) {
        try { localStorage.setItem("avenlyra-workbridge-demo-user", JSON.stringify(result.user)); } catch {}
        window.location.reload();
      } else setLocalError(result.error);
    },
    onError: mutationError => setLocalError(mutationError.message),
  });
  const submitLocalLogin = (event: React.FormEvent) => {
    event.preventDefault();
    setLocalError("");
    localLogin.mutate({ email: identifier, password, organizationSlug: "demo" });
  };
  const loginError = error instanceof Error ? error.message : "";
  const shownError = loginError || localError;

  return (
    <div className="wb-login relative min-h-screen overflow-hidden bg-[#0B0820] text-[#F4F2FF]">
      {/* Night atmosphere: violet glow top-left → bottom, teal glow top-right */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute -left-48 -top-48 h-[36rem] w-[36rem] rounded-full bg-[#7C3AED]/35 blur-[130px]" />
        <div className="absolute inset-x-0 bottom-0 h-[26rem] bg-gradient-to-t from-[#4C1D95]/30 to-transparent" />
        <div className="absolute -right-40 -top-40 h-[30rem] w-[30rem] rounded-full bg-[#14B8A6]/25 blur-[130px]" />
        <div className="absolute inset-0 opacity-[0.10] [background-image:linear-gradient(to_right,rgba(244,242,255,.7)_1px,transparent_1px),linear-gradient(to_bottom,rgba(244,242,255,.7)_1px,transparent_1px)] [background-size:76px_76px] [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_72%)]" />
      </div>

      <div className="relative mx-auto grid min-h-screen w-full max-w-[1440px] items-center gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[1.08fr_0.92fr] lg:gap-16 lg:px-12 xl:px-16">
        {/* Right-side form first on mobile via order classes on the grid children */}
        <section className="order-2 lg:order-1" aria-label="About Avenlyra WorkBridge">
          <p className="wb-login-rise text-[11px] font-bold uppercase tracking-[0.34em] text-[#67E8F9]">
            Avenlyra WorkBridge
          </p>
          <h1 className="wb-login-rise wb-login-rise-late mt-5 max-w-xl text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] text-[#F4F2FF] sm:text-5xl xl:text-[3.4rem]">
            Every skill is a star.
            <br />
            <span className="bg-gradient-to-r from-[#67E8F9] via-[#C4B5FD] to-[#67E8F9] bg-clip-text text-transparent">
              Build your constellation.
            </span>
          </h1>

          <div className="wb-login-rise wb-login-rise-late mx-auto mt-6 max-w-[560px] lg:mx-0">
            <SkillConstellation />
          </div>

          <ul className="mt-8 grid max-w-xl grid-cols-1 gap-3 sm:grid-cols-2" aria-label="How Avenlyra WorkBridge works">
            {EXPLAIN_CARDS.map(card => (
              <li
                key={card.step}
                data-step={card.step}
                className="wb-explain-card rounded-2xl p-4 backdrop-blur-sm"
              >
                <span className="text-[11px] font-bold tracking-[0.2em] text-[#67E8F9]">
                  {String(card.step).padStart(2, "0")}
                </span>
                <span className="mt-1.5 block text-base font-bold text-[#F4F2FF]">{card.title}</span>
                <span className="mt-1 block text-sm leading-6 text-[#C4B5FD]/85">{card.text}</span>
              </li>
            ))}
          </ul>
        </section>

        <section
          className="wb-login-rise wb-login-rise-late order-1 w-full max-w-[440px] justify-self-center rounded-[1.75rem] border border-[#C4B5FD]/25 bg-white/[0.06] p-7 shadow-[0_24px_70px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-9 lg:order-2 lg:justify-self-end"
          aria-label="Sign in"
        >
          <h2 className="text-3xl font-extrabold tracking-[-0.03em] text-[#F4F2FF]">Welcome back</h2>
          <p className="mt-2 text-sm leading-6 text-[#C4B5FD]/80">
            Sign in to continue sharing your skills and following your growth.
          </p>

          {shownError && (
            <div
              role="alert"
              className="mt-5 flex gap-2.5 rounded-xl border border-rose-300/40 bg-rose-400/10 p-3.5 text-sm leading-6 text-rose-100"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{shownError}</span>
            </div>
          )}

          <form onSubmit={submitLocalLogin} className="mt-6 space-y-4" noValidate={false}>
            <div>
              <Label htmlFor="identifier" className="mb-1.5 block text-sm font-semibold text-[#F4F2FF]">
                Email or username
              </Label>
              <Input
                id="identifier"
                type="text"
                autoComplete="username"
                autoFocus
                value={identifier}
                onChange={event => setIdentifier(event.target.value)}
                placeholder="you@company.com"
                aria-invalid={Boolean(shownError)}
                aria-describedby={shownError ? "wb-login-error-hint" : undefined}
                className="wb-login-input h-12 rounded-xl border-[#C4B5FD]/30 bg-[#0B0820]/60 text-sm text-[#F4F2FF] placeholder:text-[#C4B5FD]/50 focus:border-[#67E8F9]"
                required
              />
            </div>
            <div>
              <Label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-[#F4F2FF]">
                Password
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  placeholder="Your password"
                  aria-invalid={Boolean(shownError)}
                  aria-describedby={shownError ? "wb-login-error-hint" : undefined}
                  className="wb-login-input h-12 rounded-xl border-[#C4B5FD]/30 bg-[#0B0820]/60 pr-11 text-sm text-[#F4F2FF] placeholder:text-[#C4B5FD]/50 focus:border-[#67E8F9]"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(value => !value)}
                  className="wb-login-focus absolute right-3 top-1/2 -translate-y-1/2 rounded-md text-[#C4B5FD] transition hover:text-[#67E8F9]"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1 text-sm">
              <label className="flex cursor-pointer items-center gap-2 text-[#C4B5FD]/90">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={event => setRemember(event.target.checked)}
                  className="wb-login-focus h-4 w-4 rounded border-[#C4B5FD]/40 bg-transparent accent-[#67E8F9]"
                />
                Remember me
              </label>
              <span className="cursor-pointer font-semibold text-[#67E8F9] transition hover:text-[#F4F2FF]">
                Forgot password?
              </span>
            </div>

            <Button
              type="submit"
              disabled={localLogin.isPending}
              className="h-12 w-full rounded-xl bg-gradient-to-r from-[#7C3AED] via-[#8B5CF6] to-[#14B8A6] text-sm font-bold text-white shadow-[0_12px_30px_rgba(124,58,237,0.45)] transition hover:brightness-110 disabled:opacity-70"
            >
              {localLogin.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  Signing in…
                </>
              ) : (
                "Sign in"
              )}
            </Button>
          </form>

          <p id="wb-login-error-hint" className="mt-6 border-t border-white/10 pt-5 text-xs leading-5 text-[#C4B5FD]/70">
            Use the username or email provided by your organization administrator.
          </p>

          <div className="mt-5 rounded-2xl border border-[#67E8F9]/25 bg-[#67E8F9]/[0.06] p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#67E8F9]">Demo accounts</p>
            <ul className="mt-3 space-y-2.5 text-xs leading-5 text-[#C4B5FD]/90">
              <li className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-bold text-[#F4F2FF]">Admin</span>
                <span className="rounded-md bg-white/[0.07] px-2 py-0.5 font-mono text-[11px] text-[#67E8F9]">admin</span>
                <span aria-hidden="true" className="text-[#C4B5FD]/50">/</span>
                <span className="rounded-md bg-white/[0.07] px-2 py-0.5 font-mono text-[11px] text-[#67E8F9]">admin123</span>
              </li>
              <li className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-bold text-[#F4F2FF]">Employee</span>
                <span className="rounded-md bg-white/[0.07] px-2 py-0.5 font-mono text-[11px] text-[#67E8F9]">user</span>
                <span aria-hidden="true" className="text-[#C4B5FD]/50">/</span>
                <span className="rounded-md bg-white/[0.07] px-2 py-0.5 font-mono text-[11px] text-[#67E8F9]">user123</span>
              </li>
              <li className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-bold text-[#F4F2FF]">Mentor</span>
                <span className="rounded-md bg-white/[0.07] px-2 py-0.5 font-mono text-[11px] text-[#67E8F9]">mentor</span>
                <span aria-hidden="true" className="text-[#C4B5FD]/50">/</span>
                <span className="rounded-md bg-white/[0.07] px-2 py-0.5 font-mono text-[11px] text-[#67E8F9]">DemoMentor123!</span>
              </li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}

function Router() {
  return <Switch><Route path="/" component={Home} /><Route path="/404" component={NotFound} /><Route component={NotFound} /></Switch>;
}

function AuthGate() {
  const { loading, user, error } = useAuth();
  if (loading) return <DashboardLayoutSkeleton />;
  if (!user) return <LoginPage error={error} />;
  return <Router />;
}

function App() {
  return <ErrorBoundary><ThemeProvider defaultTheme="light"><TooltipProvider><Toaster /><AuthGate /></TooltipProvider></ThemeProvider></ErrorBoundary>;
}

export default App;
