import { useEffect, useState } from "react";
import Timer from "./components/Timer";
import Projects from "./components/Projects";
import Accounts from "./components/Accounts";
import Reports from "./components/Reports";
import Activity from "./components/Activity";
import { useAppStore } from "./store/appStore";
import { useTheme } from "./hooks/useTheme";
import {
  Timer as TimerIcon,
  FolderGit2,
  User,
  Activity as ActivityIcon,
  BarChart3,
  Moon,
  Sun,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toaster } from "@/components/ui/sonner";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface Tab {
  id: string;
  label: string;
  icon: React.ReactNode;
  render: () => React.ReactNode;
}

const TABS: Tab[] = [
  { id: "timer", label: "Cronómetro", icon: <TimerIcon />, render: () => <Timer /> },
  { id: "projects", label: "Proyectos", icon: <FolderGit2 />, render: () => <Projects /> },
  { id: "accounts", label: "Cuentas GitHub", icon: <User />, render: () => <Accounts /> },
  { id: "activity", label: "Actividad", icon: <ActivityIcon />, render: () => <Activity /> },
  { id: "reports", label: "Reportes", icon: <BarChart3 />, render: () => <Reports /> },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<string>("timer");
  // Las pestañas se montan la primera vez que se visitan y luego quedan
  // vivas (ocultas) para no perder su estado al alternar.
  const [visitedTabs, setVisitedTabs] = useState<Set<string>>(
    () => new Set(["timer"]),
  );
  const loadProjects = useAppStore((s) => s.loadProjects);
  const loadAccounts = useAppStore((s) => s.loadAccounts);
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    loadProjects();
    loadAccounts();
  }, [loadProjects, loadAccounts]);

  useEffect(() => {
    setVisitedTabs((prev) =>
      prev.has(activeTab) ? prev : new Set(prev).add(activeTab),
    );
  }, [activeTab]);

  const themeLabel = theme === "light" ? "Activar modo oscuro" : "Activar modo claro";

  return (
    <TooltipProvider delayDuration={300}>
      <div className="min-h-screen bg-background text-foreground transition-colors">
        <div className="mx-auto max-w-4xl p-5">
          <header className="mb-5 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Work Tracker</h1>
              <p className="text-sm text-muted-foreground">
                Registro de horas y actividad de GitHub
              </p>
            </div>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label={themeLabel}>
                  {theme === "light" ? <Moon /> : <Sun />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{themeLabel}</TooltipContent>
            </Tooltip>
          </header>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="gap-5">
            <TabsList className="h-10 w-full">
              {TABS.map((tab) => (
                <TabsTrigger
                  key={tab.id}
                  value={tab.id}
                  className="data-[state=active]:bg-card"
                  aria-label={tab.label}
                >
                  {tab.icon}
                  <span className="hidden sm:inline">{tab.label}</span>
                </TabsTrigger>
              ))}
            </TabsList>

            {TABS.filter((tab) => visitedTabs.has(tab.id)).map((tab) => (
              <TabsContent
                key={tab.id}
                value={tab.id}
                forceMount
                className="data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:slide-in-from-bottom-2 data-[state=inactive]:hidden"
              >
                {tab.render()}
              </TabsContent>
            ))}
          </Tabs>
        </div>
      </div>
      <Toaster richColors position="top-right" theme={theme} />
    </TooltipProvider>
  );
}
