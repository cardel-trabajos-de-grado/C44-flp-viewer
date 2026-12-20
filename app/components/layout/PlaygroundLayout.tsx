'use client'

import { useState } from 'react'
import { Panel, Group } from 'react-resizable-panels'
import Navbar from './Navbar'
import ResizeBar from './ResizeBar'
import EditorPanel from '../editor/EditorPanel'
import ASTViewer from '../ast/ASTViewer'
import ExpandablePanel from './ExpandablePanel'
import ConsoleOutput from '../console/ConsoleOutput'
import PedirPista from '../console/PedirPista'
import PistasPanel from '../console/PistasPanel'
import AyudaBarra from '../cuenta/AyudaBarra'
import IngresoModal from '../cuenta/IngresoModal'
import CuentaModal from '../cuenta/CuentaModal'
import EnvironmentPanel from '../environment/EnvironmentPanel'
import GrammarModal from '../modals/GrammarModal'
import WelcomeModal from '../modals/WelcomeModal'
import AcercaModal from '../modals/AcercaModal'
import InitEnvModal from '../modals/InitEnvModal'
import HelpDrawer from '../help/HelpDrawer'
import { useProjectFiles } from '@/app/hooks/useProjectFiles'
import { useRacketSession } from '@/app/hooks/useRacketSession'
import { useServicioAyuda } from '@/app/hooks/useServicioAyuda'
import { useCuenta } from '@/app/hooks/useCuenta'
import { usePista } from '@/app/hooks/usePista'
import { usePregunta } from '@/app/hooks/usePregunta'
import { usePanelPistas } from '@/app/hooks/usePanelPistas'
import type { PlaygroundLayoutProps, ExpandedPanel } from '@/app/types/props'
import type { VistaAyuda } from '@/app/types/ayuda'
import type { Example } from '@/app/types/examples'
import type { GeneratedGrammarFiles } from '@/app/types/editor'

const EXPRESION_CON_ERROR = 'let a = 3 +(a, 1)'

export default function PlaygroundLayout({ examples, helpSections, glossaryTerms }: Readonly<PlaygroundLayoutProps>) {
  const projectFiles = useProjectFiles(examples)
  const session = useRacketSession()
  const servicio = useServicioAyuda()
  const cuenta = useCuenta(servicio ?? null)
  const pista = usePista(servicio ?? null, cuenta, session.falla, projectFiles.currentExampleId)
  const pregunta = usePregunta(servicio ?? null, cuenta)

  const [grammarModalOpen, setGrammarModalOpen] = useState(false)
  const [initEnvModalOpen, setInitEnvModalOpen] = useState(false)
  const [acercaAbierto, setAcercaAbierto] = useState(false)
  const [cuentaAbierta, setCuentaAbierta] = useState(false)
  const [pistasAbiertas, setPistasAbiertas] = usePanelPistas()
  const [vistaAyuda, setVistaAyuda] = useState<VistaAyuda>('pista')
  const [helpOpen, setHelpOpen] = useState(false)
  const [helpSectionId, setHelpSectionId] = useState<string>()
  const [expandedPanel, setExpandedPanel] = useState<ExpandedPanel>(null)

  const toggleExpand = (panel: Exclude<ExpandedPanel, null>) =>
    setExpandedPanel((current) => (current === panel ? null : panel))

  const handleRun = (expresion?: string) => {
    void session.run(projectFiles.files.map((f) => ({ name: f.name, content: f.content })), expresion)
  }

  // La pista se ve en la consola y solo con la sesión abierta.
  const hayError = session.falla !== null && session.sessionActive && !session.running && session.pendingSteps === 0

  const alternarAyuda = (vista: VistaAyuda) => {
    setPistasAbiertas(!pistasAbiertas || (servicio?.material != null && vistaAyuda !== vista))
    setVistaAyuda(vista)
  }

  const pedirPista = () => {
    setVistaAyuda('pista')
    setPistasAbiertas(true)
    void pista.pedir()
  }

  const probarConError = () => {
    session.start()
    handleRun(EXPRESION_CON_ERROR)
  }

  const openFile = (name: string) => {
    const file = projectFiles.files.find((f) => f.name === name)
    if (file) projectFiles.setActiveFileId(file.id)
  }

  const openHelp = (sectionId?: string) => {
    setHelpSectionId(sectionId)
    setHelpOpen(true)
  }

  const handleExampleSelect = (example: Example) => {
    session.resetForFileChange()
    projectFiles.loadExample(example)
  }

  const handleGrammarGenerate = (generated: GeneratedGrammarFiles) => {
    session.resetForFileChange()
    projectFiles.applyGeneratedGrammar(generated)
    setGrammarModalOpen(false)
  }

  return (
    <div className="flex flex-col h-full bg-[#1e1e1e] text-white">
      <Navbar
        examples={examples}
        onExampleSelect={handleExampleSelect}
        onGrammarOpen={() => setGrammarModalOpen(true)}
        onDownload={projectFiles.download}
        onRun={session.start}
        onStop={session.stop}
        onClear={session.clear}
        onHelpOpen={() => openHelp()}
        onAcerca={() => setAcercaAbierto(true)}
        running={session.sessionActive}
        stepMode={session.stepMode}
        onStepModeToggle={session.toggleStepMode}
        ayuda={servicio && (
          <AyudaBarra
            hayError={hayError}
            cuenta={cuenta}
            abierto={pistasAbiertas}
            onPista={() => (hayError && pista.estado.fase !== 'pista' ? pedirPista() : alternarAyuda('pista'))}
            onPreguntar={servicio.material ? () => alternarAyuda('preguntar') : undefined}
            onCuenta={() => setCuentaAbierta(true)}
          />
        )}
      />

      <div className="flex-1 overflow-hidden flex">
        <div className="flex-1 min-w-0">
        <Group orientation="vertical" style={{ height: '100%' }}>
          <Panel id="top-row" defaultSize={65} minSize={30}>
            <Group orientation="horizontal" style={{ height: '100%' }}>
              <Panel id="code-editor" defaultSize={55} minSize={25}>
                <EditorPanel
                  files={projectFiles.files}
                  activeFileId={projectFiles.activeFileId}
                  onFileSelect={projectFiles.setActiveFileId}
                  onFileChange={projectFiles.updateFile}
                  glossaryTerms={glossaryTerms}
                />
              </Panel>
              <ResizeBar className="w-1 cursor-col-resize" />
              <Panel id="right-column" defaultSize={45} minSize={20}>
                <Group orientation="vertical" style={{ height: '100%' }}>
                  <Panel id="ast-viewer" defaultSize={55} minSize={20}>
                    <ExpandablePanel expanded={expandedPanel === 'ast'} onCollapse={() => setExpandedPanel(null)}>
                      <ASTViewer
                        ast={session.ast}
                        expanded={expandedPanel === 'ast'}
                        onToggleExpand={() => toggleExpand('ast')}
                      />
                    </ExpandablePanel>
                  </Panel>
                  <ResizeBar className="h-1 cursor-row-resize" />
                  <Panel id="env-panel" defaultSize={45} minSize={20}>
                    <ExpandablePanel expanded={expandedPanel === 'env'} onCollapse={() => setExpandedPanel(null)}>
                      <EnvironmentPanel
                        frames={session.frames}
                        onEditInitEnv={() => setInitEnvModalOpen(true)}
                        expanded={expandedPanel === 'env'}
                        onToggleExpand={() => toggleExpand('env')}
                      />
                    </ExpandablePanel>
                  </Panel>
                </Group>
              </Panel>
            </Group>
          </Panel>
          <ResizeBar className="h-1 cursor-row-resize" />
          <Panel id="console" defaultSize={35} minSize={15}>
            <ConsoleOutput
              logs={session.logs}
              inputValue={session.testInput}
              onInputChange={session.setTestInput}
              onSubmit={() => handleRun()}
              running={session.running}
              sessionActive={session.sessionActive}
              onClear={session.clear}
              pendingSteps={session.pendingSteps}
              onNextStep={session.nextStep}
              ayuda={servicio && session.falla && pista.estado.fase === 'lista' && (
                <PedirPista empresas={servicio.empresas} onPedir={pedirPista} />
              )}
            />
          </Panel>
        </Group>
        </div>
        {servicio && pistasAbiertas && (
          <PistasPanel
            servicio={servicio}
            falla={hayError ? session.falla : null}
            vista={vistaAyuda}
            onVista={setVistaAyuda}
            pregunta={pregunta}
            control={pista}
            cuenta={cuenta}
            sections={helpSections}
            onOpenFile={openFile}
            onOpenHelp={openHelp}
            onEntrar={() => setCuentaAbierta(true)}
            onProbar={probarConError}
            onClose={() => setPistasAbiertas(false)}
          />
        )}
      </div>

      {grammarModalOpen && (
        <GrammarModal
          onClose={() => setGrammarModalOpen(false)}
          onGenerate={handleGrammarGenerate}
        />
      )}

      {initEnvModalOpen && (
        <InitEnvModal
          bindings={projectFiles.getInitEnvBindings()}
          onClose={() => setInitEnvModalOpen(false)}
          onApply={(bindings) => {
            projectFiles.applyInitEnv(bindings)
            setInitEnvModalOpen(false)
          }}
        />
      )}

      <HelpDrawer
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        sections={helpSections}
        examples={examples}
        currentExampleId={projectFiles.currentExampleId}
        initialSectionId={helpSectionId}
        onLoadExample={handleExampleSelect}
      />

      {acercaAbierto && <AcercaModal conAyuda={!!servicio} conChat={!!servicio?.material} onClose={() => setAcercaAbierto(false)} />}

      {servicio && cuentaAbierta && (cuenta.perfil
        ? <CuentaModal perfil={cuenta.perfil} salir={cuenta.salir} borrar={cuenta.borrar} onClose={() => setCuentaAbierta(false)} />
        : <IngresoModal servicio={servicio} cuenta={cuenta} onClose={() => setCuentaAbierta(false)} />)}

      <WelcomeModal cuenta={servicio === undefined || servicio?.firebase ? cuenta : undefined} />
    </div>
  )
}
