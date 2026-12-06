import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AlertCircle, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { useState } from "react";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { DashboardLayoutSkeleton } from "./components/DashboardLayoutSkeleton";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import workbridgeBrandPanel from "./assets/workbridge-brand-panel.png";

function BrandMark() {
  return <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#1188e8] shadow-[0_0_28px_rgba(17,136,232,.36)]"><div className="relative h-5 w-5 rotate-45 rounded-[6px] border-[3px] border-white"><span className="absolute -left-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-white" /></div></div>;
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
  return <div className="workbridge-login min-h-screen bg-[#061b31] text-slate-900">
    <div className="mx-auto flex min-h-screen max-w-[1450px] items-center justify-center p-3 sm:p-6 lg:p-10">
      <div className="workbridge-login-shell grid w-full max-w-[1167px] overflow-hidden rounded-[24px] bg-white shadow-[0_28px_90px_rgba(0,0,0,.42)] lg:aspect-[2.42] lg:grid-cols-[.67fr_.33fr]">
        <section className="workbridge-brand-panel relative min-h-[250px] overflow-hidden p-7 text-white sm:p-10 lg:min-h-0 lg:p-0">
          <img src={workbridgeBrandPanel} alt="Avenlyra WorkBridge" className="absolute inset-0 h-full w-full object-cover" />
          <div className="relative z-10 flex h-full items-start lg:hidden"><div className="flex items-center gap-3"><BrandMark /><div><div className="text-lg font-bold">Avenlyra</div><div className="text-2xl font-black leading-none text-[#1498f6]">WorkBridge</div></div></div></div>
        </section>
        <section className="flex min-h-[590px] items-center justify-center bg-[#fbfdff] p-6 sm:p-10 lg:min-h-0 lg:p-8 xl:p-10">
          <div className="w-full max-w-[390px]"><div className="mb-8 flex items-center gap-3 lg:hidden"><BrandMark /><div><div className="text-xl font-extrabold tracking-[-.05em] text-[#102f4c]">Avenlyra</div><div className="text-2xl font-black leading-none tracking-[-.06em] text-[#137fd4]">WorkBridge</div></div></div><div className="text-center"><div className="mx-auto mb-5 hidden h-14 w-14 place-items-center rounded-2xl bg-[#e7f4ff] text-[#1388e8] lg:grid"><LockKeyhole className="h-6 w-6" /></div><h2 className="text-3xl font-extrabold tracking-[-.06em] text-[#102f4c]">Welcome Back</h2><p className="mx-auto mt-3 max-w-xs text-sm leading-6 text-slate-500">Request services, collaborate with experts,<br />and get things done.</p></div>{(loginError || localError) && <div className="mt-6 flex gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{loginError || localError}</span></div>}<form onSubmit={submitLocalLogin} className="mt-7 space-y-4"><div className="relative"><Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><Input id="identifier" type="text" value={identifier} onChange={event => setIdentifier(event.target.value)} placeholder="Email Address or Username" className="h-12 rounded-xl border-slate-200 bg-white pl-11 text-sm shadow-[0_3px_12px_rgba(26,77,112,.04)]" required /></div><div className="relative"><LockKeyhole className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><Input id="password" type={showPassword ? "text" : "password"} value={password} onChange={event => setPassword(event.target.value)} placeholder="Password" className="h-12 rounded-xl border-slate-200 bg-white pl-11 pr-11 text-sm shadow-[0_3px_12px_rgba(26,77,112,.04)]" required /><button type="button" onClick={() => setShowPassword(value => !value)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#1388e8]" aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div><div className="flex items-center justify-between px-1 text-xs text-slate-500"><label className="flex items-center gap-2"><input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)} className="h-4 w-4 rounded border-slate-300 text-[#1388e8]" />Remember Me</label><span className="font-semibold text-[#1767a5]">Forgot Password?</span></div><Button type="submit" disabled={localLogin.isPending} className="h-12 w-full rounded-xl bg-[#147fd4] text-sm font-bold text-white shadow-[0_10px_22px_rgba(20,127,212,.24)] hover:bg-[#0c6dbb]">{localLogin.isPending ? "Signing in…" : "Sign In"}</Button></form><p className="mt-7 text-center text-[10px] leading-5 text-slate-400">Demo access: <strong className="text-slate-600">admin / admin123</strong> or <strong className="text-slate-600">user / user123</strong></p></div>
        </section>
      </div>
    </div>
  </div>;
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
