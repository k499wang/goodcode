import React, { useEffect, useMemo, useState } from 'react'
import { Box, Text, useApp, useInput } from 'ink'
import type { AgentController } from '../agent/index.js'
import type { ResolvedConfig } from '../config/index.js'
import type { PermissionBroker } from '../permissions/prompts.js'
import { PermissionManager } from '../permissions/index.js'
import { createCommandHandler } from '../commands/index.js'
import type { CommandOutcome } from '../commands/types.js'
import { useAgent } from './hooks/useAgent.js'
import { useInputHistory } from './hooks/useInput.js'
import { useKeyboard } from './hooks/useKeyboard.js'
import { Header } from './components/Header.js'
import { InputBox } from './components/InputBox.js'
import { Layout } from './components/Layout.js'
import { MessageList } from './components/MessageList.js'
import { LoadingSpinner } from './components/Spinner.js'
import { StatusBar } from './components/StatusBar.js'
import { ThinkingPanel } from './components/ThinkingPanel.js'
import { TodoPanel } from './components/TodoPanel.js'
import { ModelSelectorOverlay } from './components/ModelSelectorOverlay.js'
import type { SelectorOverlay } from './types.js'
import type { AgentDefinition } from '../prompts/loader.js'
import { theme } from './theme.js'

interface UIAppProps {
  agent: AgentController
  permissionBroker: PermissionBroker
  permissionManager: PermissionManager
  initialConfig: ResolvedConfig
  models: string[]
  agents: AgentDefinition[]
  buildSystemPrompt: (agentName?: string) => string
  resolveAgentSettings: (
    agentName?: string
  ) => { model?: string; temperature?: number; maxSteps?: number; allowedTools?: string[] } | undefined
}

interface PendingPermission {
  toolName: string
  detail?: string
  resolve: (approved: boolean) => void
}

export function UIApp({
  agent,
  permissionBroker,
  permissionManager,
  initialConfig,
  models,
  agents,
  buildSystemPrompt,
  resolveAgentSettings
}: UIAppProps): JSX.Element {
  const { exit } = useApp()
  const [config, setConfig] = useState<ResolvedConfig>(initialConfig)
  const [thinkingCollapsed, setThinkingCollapsed] = useState(false)
  const [pendingPermission, setPendingPermission] = useState<PendingPermission | null>(null)
  const { items, thinking, status, isStreaming, isBusy, usage, sendMessage, clear, cancel, appendSystemMessage } =
    useAgent(agent)
  const input = useInputHistory()
  const [overlay, setOverlay] = useState<SelectorOverlay | null>(null)
  const inputDisabled = pendingPermission !== null || isBusy || isStreaming

  const commandHandler = useMemo(
    () =>
      createCommandHandler({
        config,
        models,
        agents,
        buildSystemPrompt,
        resolveAgentSettings
      }),
    [config, models, agents, buildSystemPrompt, resolveAgentSettings]
  )

  useEffect(() => {
    const unsubscribe = permissionBroker.onRequest((request, resolve) => {
      setPendingPermission({ toolName: request.toolName, detail: request.detail, resolve })
    })
    return unsubscribe
  }, [permissionBroker])

  useInput((inputKey, key) => {
    if (!pendingPermission) return
    const lower = inputKey.toLowerCase()
    if (lower === 'y' || key.return) {
      pendingPermission.resolve(true)
      setPendingPermission(null)
      return
    }
    if (lower === 'n' || key.escape) {
      pendingPermission.resolve(false)
      setPendingPermission(null)
    }
  })

  useKeyboard({
    onCancel: cancel,
    onClear: clear,
    onToggleThinking: () => setThinkingCollapsed((prev) => !prev),
    onHistoryBack: input.historyBack,
    onHistoryForward: input.historyForward,
    disabled: pendingPermission !== null
  })

  const handleCommandOutcome = (outcome: CommandOutcome): void => {
    setOverlay(null)
    switch (outcome.type) {
      case 'message':
        appendSystemMessage(outcome.content)
        return
      case 'show-rules':
        appendSystemMessage(outcome.content)
        return
      case 'clear':
        clear()
        return
      case 'exit':
        exit()
        return
      case 'set-model':
        agent.setModel(outcome.model)
        setConfig((prev) => ({ ...prev, model: outcome.model }))
        appendSystemMessage(`Model set to ${outcome.model}`)
        return
      case 'set-agent':
        agent.setSystemPrompt(outcome.systemPrompt)
        agent.setTemperature(outcome.temperature)
        agent.setMaxSteps(outcome.maxSteps)
        agent.setAllowedTools(outcome.allowedTools)
        if (outcome.model) {
          agent.setModel(outcome.model)
          setConfig((prev) => ({ ...prev, model: outcome.model }))
        }
        setConfig((prev) => ({ ...prev, agent: outcome.agent }))
        appendSystemMessage(`Agent set to ${outcome.agent}`)
        return
      case 'toggle-trust':
        permissionManager.setMode(outcome.trustMode ? 'trust' : config.readOnly ? 'read-only' : 'default')
        setConfig((prev) => ({ ...prev, trustMode: outcome.trustMode }))
        appendSystemMessage(`Trust mode ${outcome.trustMode ? 'enabled' : 'disabled'}`)
        return
      case 'show-model-selector':
        setOverlay({ type: 'model', models: outcome.models, current: outcome.current })
        return
      default:
        return
    }
  }

  const handleSubmit = async (value: string) => {
    if (inputDisabled) return
    const text = input.submit()
    if (!text) return

    if (text.startsWith('/')) {
      const outcome = await commandHandler(text)
      handleCommandOutcome(outcome)
      return
    }

    await sendMessage(text)
    setOverlay(null)
  }

  const pendingPrompt = pendingPermission ? (
    <Box
      flexDirection="column"
      borderStyle="round"
      borderColor={theme.warning}
      paddingLeft={1}
      paddingRight={1}
      paddingTop={1}
      paddingBottom={1}
      marginTop={1}
    >
      <Text color={theme.warning}>Permission requested</Text>
      <Text>
        <Text color={theme.dim}>Tool: </Text>
        <Text color={theme.header}>{pendingPermission.toolName}</Text>
      </Text>
      {pendingPermission.detail ? (
        <Box
          borderStyle="single"
          borderColor={theme.dim}
          paddingLeft={1}
          paddingRight={1}
          marginTop={1}
        >
          <Text>{pendingPermission.detail}</Text>
        </Box>
      ) : null}
      <Text color={theme.dim} marginTop={1}>
        Press Y to approve, N to deny
      </Text>
    </Box>
  ) : null

  return (
    <Layout>
      <Header model={config.model} trustMode={config.trustMode} readOnly={config.readOnly} />
      <TodoPanel />
      {config.showThinking && <ThinkingPanel content={thinking} collapsed={thinkingCollapsed} />}
      {overlay?.type === 'model' && <ModelSelectorOverlay models={overlay.models} current={overlay.current} />}
      <MessageList items={items} />
      {(isBusy || isStreaming) && <LoadingSpinner label="Thinking..." />}
      {pendingPrompt}
      <InputBox
        value={input.value}
        onChange={input.setValue}
        onSubmit={handleSubmit}
        disabled={inputDisabled}
        placeholder="Type your message..."
      />
      <StatusBar status={inputDisabled ? undefined : status} usage={usage} />
    </Layout>
  )
}
