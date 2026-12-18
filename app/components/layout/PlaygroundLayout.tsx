'use client'

import { useState } from 'react'
import { Panel, Group } from 'react-resizable-panels'
import Navbar from './Navbar'
import ResizeBar from './ResizeBar'
import EditorPanel from '../editor/EditorPanel'
import ASTViewer from '../ast/ASTViewer'
import ExpandablePanel from './ExpandablePanel'
import ConsoleOutput from '../console/ConsoleOutput'
import AyudaPanel from '../console/AyudaPanel'
import EnvironmentPanel from '../environment/EnvironmentPanel'
import GrammarModal from '../modals/GrammarModal'
import WelcomeModal from '../modals/WelcomeModal'
import InitEnvModal from '../modals/InitEnvModal'
import HelpDrawer from '../help/HelpDrawer'
import { useProjectFiles } from '@/app/hooks/useProjectFiles'
import { useRacketSession } from '@/app/hooks/useRacketSession'
import { useAyudaUrl } from '@/app/hooks/useAyudaUrl'
import type { PlaygroundLayoutProps, ExpandedPanel } from '@/app/types/props'
import type { Example } from '@/app/types/examples'
import type { GeneratedGrammarFiles } from '@/app/types/editor'

export default function PlaygroundLayout({ examples, helpSections, glossaryTerms }: Readonly<PlaygroundLayoutProps>) {
  const projectFiles = useProjectFiles(examples)
  const session = useRacketSession()
  const ayudaUrl = useAyudaUrl()

  const [grammarModalOpen, setGrammarModalOpen] = useState(false)
  const [initEnvModalOpen, setInitEnvModalOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [helpSectionId, setHelpSectionId] = useState<string>()
  const [expandedPanel, setExpandedPanel] = useState<ExpandedPanel>(null)

  const toggleExpand = (panel: Exclude<ExpandedPanel, null>) =>
    setExpandedPanel((current) => (current === panel ? null : panel))

  const handleRun = () => {
    void session.run(projectFiles.files.map((f) => ({ name: f.name, content: f.content })))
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
        running={session.sessionActive}
        stepMode={session.stepMode}
        onStepModeToggle={session.toggleStepMode}
      />

      <div className="flex-1 overflow-hidden">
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
              onSubmit={handleRun}
              running={session.running}
              sessionActive={session.sessionActive}
              onClear={session.clear}
              pendingSteps={session.pendingSteps}
              onNextStep={session.nextStep}
              ayuda={ayudaUrl && session.falla && (
                <AyudaPanel
                  key={session.falla.id}
                  url={ayudaUrl}
                  falla={session.falla}
                  sections={helpSections}
                  onOpenFile={openFile}
                  onOpenHelp={openHelp}
                />
              )}
            />
          </Panel>
        </Group>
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

      <WelcomeModal />
    </div>
  )
}
