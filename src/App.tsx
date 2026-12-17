import { selectedZone } from "./persistence/worldSelection";
import { detailDistance } from "./scene/sectors/sectorSettings";
import React from "react";
import { SceneCanvas } from "./scene/SceneCanvas";
import { ToolboxMenu } from "./ui/toolbox/ToolboxMenu";
import { SelectionDrawer } from "./ui/SelectionDrawer";
import { HelpPanel } from "./ui/HelpPanel";
import { ViewModeSwitch } from "./ui/ViewModeSwitch";
import { ViewBanner } from "./ui/student/ViewBanner";
import { DriveHud } from "./ui/DriveHud";
import { ErrorBanner } from "./ui/ErrorBanner";
import { ToolHint } from "./ui/ToolHint";
import { useProjectStore } from "./state/projectStore";
import { useWorldStore } from "./state/worldStore";
import { useEditorStore } from "./state/editorStore";
import { useWorldLoader } from "./ui/useWorldLoader";
import { useAutosave } from "./ui/useAutosave";
import { StudentEditor } from "./ui/student/StudentEditor";
import { useUiMode } from "./state/uiModeStore";

export const App: React.FC = () => {
  useWorldLoader();
  useAutosave();
  const metadata = useProjectStore((s) => s.project.metadata);
  const status = useWorldStore((s) => s.status);
  const worldError = useWorldStore((s) => s.errorMessage);
  const viewMode = useEditorStore((s) => s.viewMode);
  const mode = useUiMode((s) => s.mode);

  return (
    <div className="app-container">
      {/* Header */}
      <header className="app-header">
        <div className="brand-section">
          <h1 className="app-title">Pereira 3D</h1>
        </div>
        <div className="header-disclaimer">{metadata.disclaimer}</div>
        <ZoneControls />
      </header>

      {/* Main workspace: full-size 3D canvas; every panel floats over it */}
      <main className="app-main">
        <section className="viewport-center">
          <SceneCanvas />
          {mode === "simple" ? (
            <StudentEditor />
          ) : (
            <>
              <ToolboxMenu />
              <SelectionDrawer />
            </>
          )}
          {mode === "simple" && <ViewBanner />}
          <HelpPanel />
          <ViewModeSwitch />
          <ErrorBanner />
          {status === "loading" && (
            <div className="world-status" data-testid="world-loading">
              Cargando Pereira…
            </div>
          )}
          {status === "error" && (
            <div className="world-status world-status-error" data-testid="world-error">
              No se pudieron cargar los datos de la ciudad. {worldError}
            </div>
          )}
          {viewMode === "drive" ? (
            <DriveHud />
          ) : viewMode === "walk" ? (
            <div className="walk-hint" data-testid="walk-hint">
              Clic en el suelo para avanzar · Arrastra para mirar · WASD · Esc para salir
            </div>
          ) : (
            <ToolHint />
          )}
          {metadata.attribution && (
            <div className="attribution" data-testid="attribution">
              {metadata.attribution}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

function ZoneControls() {
  const [fps, setFps] = React.useState("—");
  const side = selectedZone(location.search);
  React.useEffect(() => {
    let start = performance.now();
    let count = 0;
    let handle = 0;
    function frame(now: number) {
      count++;
      if (now - start >= 1000) {
        setFps(String(Math.round(1000 * count / (now - start))));
        count = 0;
        start = now;
      }
      handle = requestAnimationFrame(frame);
    }
    handle = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(handle);
  }, []);
  return <div style={{whiteSpace:"nowrap", marginLeft:"auto"}}>
    {fps} FPS · Zona{" "}
    <select aria-label="Zona" value={side} onChange={event => {
      if (!confirm("Guarda tu propuesta antes de cambiar de zona. ¿Continuar?")) return;
      const url = new URL(location.href);
      url.searchParams.set("zona", event.target.value);
      location.assign(url.href);
    }}>
      {import.meta.env.VITE_ZONAS !== "1" && <option value="full">Ciudad completa</option>}
      {[3000,3400,3800].map(size => <option key={size} value={size}>{size} m</option>)}
    </select>
    <select aria-label="Distancia de detalle" value={String(detailDistance())} onChange={event => {
      if (!confirm("Guarda la propuesta antes de recargar. ¿Continuar?")) return;
      const url = new URL(location.href);
      if (event.target.value === "Infinity") url.searchParams.delete("alcance");
      else url.searchParams.set("alcance", event.target.value);
      location.assign(url.href);
    }}>
      {side === "full" && <option value="Infinity">Automático (Alpha)</option>}
      {[300,600,1000].map(d => <option key={d} value={d}>Detalle {d} m</option>)}
    </select>
  </div>;
}
