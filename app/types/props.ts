import type { ReactNode } from 'react'
import type { ASTNode, ExpandMode } from './ast'
import type { EnvFrame } from './environment'
import type { EditorFile, GeneratedGrammarFiles } from './editor'
import type { InitBinding } from './grammar'
import type { LogEntry } from './console'
import type { HelpSection } from './help'
import type { Example } from './examples'
import type { GlossaryTerm } from './glossary'
import type { ControlPista, ControlPregunta, Cuenta, Falla, Perfil, ServicioAyuda, VistaAyuda } from './ayuda'

export interface EditorPanelProps {
  files: EditorFile[]
  activeFileId: string
  onFileSelect: (id: string) => void
  onFileChange: (id: string, content: string) => void
  glossaryTerms: GlossaryTerm[]
}

export interface FileIconProps {
  name: string
}

export interface CodeEditorProps {
  value: string
  onChange: (value: string) => void
  language?: string
  theme?: string
  lockedLines?: number[]
  glossaryTerms: GlossaryTerm[]
}

export interface ConsoleOutputProps {
  logs: LogEntry[]
  inputValue: string
  onInputChange: (v: string) => void
  onSubmit: () => void
  running: boolean
  sessionActive: boolean
  onClear: () => void
  pendingSteps: number
  onNextStep: () => void
  ayuda?: ReactNode
}

export interface AyudaPanelProps {
  servicio: ServicioAyuda
  control: ControlPista
  cuenta: Cuenta
  sections: HelpSection[]
  onOpenFile: (name: string) => void
  onOpenHelp: (sectionId: string) => void
  onEntrar: () => void
}

export interface AyudaBarraProps {
  hayError: boolean
  abierto: boolean
  cuenta: Cuenta
  onPista: () => void
  /** Ausente si el servicio no responde preguntas. */
  onPreguntar?: () => void
  onCuenta: () => void
}

export interface DialogoProps {
  titulo: string
  onClose: () => void
  children: ReactNode
}

export interface IngresoModalProps {
  servicio: ServicioAyuda
  cuenta: Cuenta
  onClose: () => void
}

export interface FormularioIngresoProps {
  cuenta: Cuenta
  onListo: () => void
  onInvitado: () => void
}

export interface WelcomeModalProps {
  /** Presente cuando el visor ofrece cuentas, o mientras se averigua. */
  cuenta?: Cuenta
}

export interface CuentaModalProps {
  perfil: Perfil
  salir: () => Promise<void>
  borrar: () => Promise<void>
  onClose: () => void
}

export interface AcercaModalProps {
  conAyuda: boolean
  conChat: boolean
  onClose: () => void
}

export interface PedirPistaProps {
  empresas: string[]
  onPedir: () => void
}

export interface PreguntarPanelProps {
  servicio: ServicioAyuda
  control: ControlPregunta
  cuenta: Cuenta
  onEntrar: () => void
}

export interface PistasPanelProps extends AyudaPanelProps {
  vista: VistaAyuda
  onVista: (vista: VistaAyuda) => void
  pregunta: ControlPregunta
  falla: Falla | null
  onProbar: () => void
  onClose: () => void
}

export interface ExpandControls {
  expanded?: boolean
  onToggleExpand?: () => void
}

export type ExpandedPanel = 'ast' | 'env' | null

export interface ExpandablePanelProps {
  expanded: boolean
  onCollapse: () => void
  children: React.ReactNode
}

export interface ExpandButtonProps {
  expanded: boolean
  onToggle: () => void
}

export interface EnvironmentPanelProps extends ExpandControls {
  frames: EnvFrame[]
  onEditInitEnv?: () => void
}

export interface FrameCardProps {
  frame: EnvFrame
  x: number
  y: number
}

export interface ArrowProps {
  x1: number
  y1: number
  x2: number
  y2: number
  color?: string
  dashed?: boolean
  markerId?: string
  testId?: string
  dataFrom?: number
  dataTo?: number
}

export interface EnvHeaderProps extends ExpandControls {
  count: number
  onReset: () => void
  onEditInitEnv?: () => void
}

export interface ASTViewerProps extends ExpandControls {
  ast: ASTNode | null
}

export interface ASTTooltipProps {
  anchorRect: DOMRect
  category: string
  categoryColor: string
  text: string
}

export interface TreeNodeProps {
  node: ASTNode
  depth: number
  isLast: boolean
  guides: boolean[]
  initialOpen: boolean
  mode: ExpandMode
}

export interface GrammarModalProps {
  onClose: () => void
  onGenerate: (files: GeneratedGrammarFiles) => void
}

export interface GrammarPreviewProps {
  content: string
  onStubFill: (tokenName: string, rule: string) => void
}

export interface StubLineProps {
  tokenName: string
  onFill: (rule: string) => void
}

export interface SchemeLineProps {
  text: string
}

export interface HelpDrawerProps {
  open: boolean
  onClose: () => void
  sections: HelpSection[]
  examples: Example[]
  currentExampleId?: string
  initialSectionId?: string
  onLoadExample: (example: Example) => void
}

export interface MarkdownChildrenProps {
  children?: ReactNode
}

export interface MarkdownCodeProps extends MarkdownChildrenProps {
  className?: string
}

export interface PlaygroundLayoutProps {
  examples: Example[]
  helpSections: HelpSection[]
  glossaryTerms: GlossaryTerm[]
}

export interface NavbarProps {
  examples: Example[]
  onExampleSelect: (example: Example) => void
  onGrammarOpen: () => void
  onDownload: () => void
  onRun: () => void
  onStop: () => void
  onClear: () => void
  onHelpOpen: () => void
  running: boolean
  stepMode: boolean
  onStepModeToggle: () => void
  ayuda?: ReactNode
  onAcerca: () => void
}

export interface InitEnvModalProps {
  bindings: InitBinding[]
  onClose: () => void
  onApply: (bindings: InitBinding[]) => void
}

export interface StepProps {
  num: number
  children: ReactNode
}

export interface ResizeBarProps {
  className?: string
}
