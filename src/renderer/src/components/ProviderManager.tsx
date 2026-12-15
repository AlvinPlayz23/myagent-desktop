import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { HugeiconsIcon } from '@hugeicons/react'
import { Alert02Icon, CheckmarkCircle02Icon } from '@hugeicons/core-free-icons'
import type { ProviderEntry, ProviderInput, ProviderOption, ProvidersInfo } from '../../../shared/protocol'
import { Add01, AiBrain01, ArrowLeft01, Cancel01, ChevronRight, Delete02, Globe02, Search01, Tick01, View, ViewOff } from './ui/icons'
import { Button } from './ui/button'
import { Combobox, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxPopup } from './ui/combobox'
import ProviderLogo from './ProviderLogo'
import { SettingsHeader, SettingsSection, SETTINGS_PAGE_CLASS } from './SettingsKit'
import { cn } from '../util'
import { EASE_OUT } from '../motion'

const blank: ProviderInput = { name: '', baseUrl: '', model: '', apiKey: '', builtin: false }

type CatalogOption = ProviderOption & { value: string }

const isBuiltinEntry = (entry: ProviderEntry): boolean =>
  entry.origin != null ? entry.origin === 'builtin' : entry.source === 'auth'

const fieldClass =
  'block h-8 w-full rounded-md border border-input bg-background px-2.5 text-ui-sm text-foreground outline-none transition-colors duration-[var(--duration-instant)] placeholder:text-foreground-subtlest hover:border-input-border-hover focus-visible:border-input-border-hover focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-[var(--disabled-opacity)]'

const panel = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.18, ease: EASE_OUT } },
  // Reverse the enter transition, rather than using a shorter fade.
  exit: { opacity: 0, y: 6, transition: { duration: 0.18, ease: EASE_OUT } }
}

function Chip({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'neutral' | 'brand' }): JSX.Element {
  return (
    <span
      className={cn(
        'shrink-0 whitespace-nowrap rounded-md px-1.5 py-0.5 text-ui-2xs font-medium',
        tone === 'brand' ? 'bg-[color-mix(in_srgb,var(--brand)_14%,transparent)] text-brand' : 'bg-muted text-foreground-subtle'
      )}
    >
      {children}
    </span>
  )
}

function originLabel(provider: ProviderEntry): string | null {
  if (!provider.origin) return null
  return provider.origin === 'builtin_override' ? 'Override' : provider.origin === 'builtin' ? 'Built in' : 'Custom'
}

function keyStatus(provider: ProviderEntry): JSX.Element {
  const saved = provider.hasApiKey
  return (
    <span className={cn('flex items-center gap-1 text-ui-xs', saved ? 'text-foreground-subtle' : 'text-warning-foreground')}>
      <HugeiconsIcon icon={saved ? CheckmarkCircle02Icon : Alert02Icon} size={12} strokeWidth={1.75} aria-hidden />
      {saved ? 'Key saved' : 'No key'}
    </span>
  )
}

/** A stacked form field: a quiet small label, the control, then optional help text. */
function FormField({
  label,
  hint,
  children,
  className
}: {
  label: string
  hint?: React.ReactNode
  children: (id: string, describedBy: string | undefined) => React.ReactNode
  className?: string
}): JSX.Element {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} id={`${id}-label`} className="text-ui-xs font-medium text-foreground-subtle">
        {label}
      </label>
      {children(id, hintId)}
      {hint && (
        <p id={hintId} className="text-pretty text-ui-2xs leading-relaxed text-foreground-subtlest">
          {hint}
        </p>
      )}
    </div>
  )
}

function ProviderRow({
  provider,
  isDefault,
  onOpen
}: {
  provider: ProviderEntry
  isDefault: boolean
  onOpen(): void
}): JSX.Element {
  const origin = originLabel(provider)
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left outline-none transition-colors duration-[var(--duration-instant)] hover:bg-hover focus-visible:bg-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <span className="relative shrink-0">
        <span className="grid size-9 place-items-center rounded-lg border border-border/70 bg-background p-1.5 shadow-xs">
          <ProviderLogo providerId={provider.name} size={20} />
        </span>
        <span
          aria-hidden
          className={cn(
            'absolute -bottom-0.5 -right-0.5 size-2 rounded-full ring-2 ring-popover transition-colors group-hover:ring-hover',
            provider.hasApiKey ? 'bg-success' : 'bg-warning'
          )}
        />
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="truncate text-ui-sm font-medium text-foreground">{provider.name}</span>
          {isDefault && <Chip tone="brand">Default</Chip>}
          {origin && <Chip>{origin}</Chip>}
        </span>
        <span className="flex min-w-0 items-center gap-2 text-ui-xs text-foreground-subtle">
          <span className="truncate font-mono">{provider.baseUrl || 'Default endpoint'}</span>
          <span className="shrink-0 text-foreground-subtlest">·</span>
          <span className="shrink-0 tabular-nums">
            {provider.models.length} {provider.models.length === 1 ? 'model' : 'models'}
          </span>
        </span>
      </span>

      <span className="hidden shrink-0 items-center gap-3 sm:flex">{keyStatus(provider)}</span>
      <span className="sr-only sm:hidden">{provider.hasApiKey ? 'API key saved' : 'No API key'}</span>
      <ChevronRight
        size={12}
        strokeWidth={1.75}
        className="shrink-0 text-foreground-subtlest transition-transform duration-[var(--duration-quick)] group-hover:translate-x-0.5"
        aria-hidden
      />
    </button>
  )
}

export default function ProviderManager({
  providers,
  onSave,
  onDelete,
  onDefault,
  onDiscover
}: {
  providers: ProvidersInfo
  onSave(input: ProviderInput): Promise<void>
  onDelete(name: string): Promise<void>
  onDefault(name: string, model: string): Promise<void>
  onDiscover(name: string, apiKey: string): Promise<string[]>
}): JSX.Element {
  const [selected, setSelected] = useState<string | null>(null)
  const [form, setForm] = useState<ProviderInput>(blank)
  const [busy, setBusy] = useState<null | 'save' | 'discover' | 'default' | 'delete'>(null)
  const [error, setError] = useState<string | null>(null)
  const [discovered, setDiscovered] = useState<string[]>([])
  const [configOpen, setConfigOpen] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [showKey, setShowKey] = useState(false)
  const [modelSearch, setModelSearch] = useState('')
  const [catalogOpen, setCatalogOpen] = useState(false)
  const confirmRef = useRef<HTMLDivElement>(null)

  const current = useMemo(() => providers.providers.find((item) => item.name === selected), [providers, selected])
  const catalogItems = useMemo<CatalogOption[]>(
    () => (providers.available ?? []).map((provider) => ({ ...provider, value: provider.name })),
    [providers.available]
  )
  const defaultModelOf = (provider: ProviderEntry): string =>
    providers.defaultModel.startsWith(`${provider.name}/`)
      ? providers.defaultModel.slice(provider.name.length + 1)
      : provider.models[0] ?? ''
  const currentModel = current ? defaultModelOf(current) : ''

  useEffect(() => {
    if (!current) return
    setDiscovered(current.models)
    setForm({ name: current.name, baseUrl: current.baseUrl ?? '', model: currentModel, apiKey: '', builtin: isBuiltinEntry(current) })
  }, [current, currentModel])

  // Land on the safe choice so Enter or Space cannot remove by accident.
  useEffect(() => {
    if (confirmRemove) confirmRef.current?.querySelector('button')?.focus()
  }, [confirmRemove])

  const reset = (): void => {
    setError(null)
    setConfirmRemove(false)
    setShowKey(false)
    setModelSearch('')
    setCatalogOpen(false)
  }

  const openConfig = (provider: ProviderEntry): void => {
    reset()
    setSelected(provider.name)
    setDiscovered(provider.models)
    setForm({ name: provider.name, baseUrl: provider.baseUrl ?? '', model: defaultModelOf(provider), apiKey: '', builtin: isBuiltinEntry(provider) })
    setConfigOpen(true)
  }

  const add = (builtin: boolean): void => {
    reset()
    setSelected(null)
    setDiscovered([])
    setForm({ ...blank, builtin })
    setConfigOpen(true)
  }

  const back = (): void => {
    reset()
    setConfigOpen(false)
  }

  // Escape belongs to the nested provider flow while it is open, not to the
  // Settings shell. Capture at the document so the modal's own Escape handler
  // never sees the event. One press returns to the provider list; `back()`
  // also disposes of any open provider-search popup.
  useEffect(() => {
    if (!configOpen) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (busy === null) back()
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => document.removeEventListener('keydown', onKeyDown, true)
  }, [busy, configOpen])

  const update = (patch: Partial<ProviderInput>): void => setForm((value) => ({ ...value, ...patch }))
  const fail = (err: unknown): void => setError(err instanceof Error ? err.message : String(err))

  const save = async (): Promise<void> => {
    setBusy('save')
    setError(null)
    try {
      await onSave(form)
      setSelected(form.name)
      setDiscovered([])
      setConfigOpen(false)
    } catch (err) {
      fail(err)
    } finally {
      setBusy(null)
    }
  }

  const discover = async (): Promise<void> => {
    if (!form.name) return
    setBusy('discover')
    setError(null)
    try {
      const models = await onDiscover(form.name, form.apiKey)
      setDiscovered(models)
      if (!form.model && models[0]) update({ model: models[0] })
    } catch (err) {
      fail(err)
    } finally {
      setBusy(null)
    }
  }

  const makeDefault = async (): Promise<void> => {
    if (!current) return
    setBusy('default')
    setError(null)
    try {
      await onDefault(current.name, form.model || current.models[0] || '')
    } catch (err) {
      fail(err)
    } finally {
      setBusy(null)
    }
  }

  const remove = async (): Promise<void> => {
    if (!current) return
    setBusy('delete')
    try {
      await onDelete(current.name)
      back()
    } catch (err) {
      fail(err)
      setConfirmRemove(false)
    } finally {
      setBusy(null)
    }
  }

  const hasCatalog = Boolean(providers.available && providers.available.length > 0)
  const isDefault = (provider: ProviderEntry): boolean => providers.defaultModel.startsWith(`${provider.name}/`)
  const modelDetail = (current?.modelDetails ?? []).find((m) => m.id === form.model)
  const reasoningNote =
    modelDetail == null || !modelDetail.reasoningKnown
      ? 'Reasoning support is unknown for this model.'
      : modelDetail.reasoning
        ? `Supports reasoning${modelDetail.supportedEfforts?.length ? `: ${modelDetail.supportedEfforts.join(', ')}` : ''}.`
        : 'Does not support reasoning.'
  const modelChoices = [...new Set([...discovered, ...(current?.models ?? [])])]
  const modelQuery = modelSearch.trim().toLowerCase()
  const filteredModels = modelQuery ? modelChoices.filter((model) => model.toLowerCase().includes(modelQuery)) : modelChoices
  const visibleModels = filteredModels.slice(0, 12)
  const catalogValue = catalogItems.find((item) => item.value === form.name) ?? null
  const title = selected ?? (form.name || (form.builtin ? 'Add catalog provider' : 'Add custom endpoint'))
  const logoId = selected ?? (form.builtin ? form.name : '')
  const currentOrigin = current ? originLabel(current) : null
  const anyBusy = busy !== null

  return (
    <div className={SETTINGS_PAGE_CLASS}>
      <AnimatePresence mode="popLayout" initial={false}>
        {!configOpen ? (
          <motion.div key="list" {...panel} className="flex flex-col gap-4">
            <SettingsHeader
              title="Providers"
              description="Connect model providers and custom endpoints. Keys stay on this device."
              action={
                <>
                  {hasCatalog && (
                    <Button variant="outline" size="sm" onClick={() => add(true)}>
                      From catalog
                    </Button>
                  )}
                  <Button size="sm" onClick={() => add(false)}>
                    <Add01 size={14} strokeWidth={1.75} aria-hidden />
                    Custom endpoint
                  </Button>
                </>
              }
            />

            {providers.providers.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border/80 bg-popover px-6 py-10 text-center shadow-xs">
                <span className="grid size-10 place-items-center rounded-xl border border-border/70 bg-muted text-foreground-subtle">
                  <AiBrain01 size={20} strokeWidth={1.5} aria-hidden />
                </span>
                <div>
                  <p className="m-0 text-ui-sm font-medium text-foreground">No providers yet</p>
                  <p className="mt-1 max-w-sm text-pretty text-ui-xs leading-relaxed text-foreground-subtle">
                    Add a provider to start sessions with its models. Keys stay on this device.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {hasCatalog && (
                    <Button variant="outline" size="sm" onClick={() => add(true)}>
                      From catalog
                    </Button>
                  )}
                  <Button size="sm" onClick={() => add(false)}>
                    Custom endpoint
                  </Button>
                </div>
              </div>
            ) : (
              <SettingsSection
                title="Configured providers"
                headerAction={
                  <span className="text-ui-2xs tabular-nums text-foreground-subtlest">
                    {providers.providers.length}
                  </span>
                }
              >
                {providers.providers.map((provider) => (
                  <ProviderRow
                    key={provider.name}
                    provider={provider}
                    isDefault={isDefault(provider)}
                    onOpen={() => openConfig(provider)}
                  />
                ))}
              </SettingsSection>
            )}
          </motion.div>
        ) : (
          <motion.form
            key="config"
            {...panel}
            className="mx-auto flex w-full max-w-xl flex-col gap-6"
            onSubmit={(event) => {
              event.preventDefault()
              void save()
            }}
          >
            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={back}
                className="-ml-2 self-start text-foreground-subtle hover:text-foreground"
              >
                <ArrowLeft01 size={14} strokeWidth={1.75} aria-hidden />
                Providers
              </Button>

              <div className="flex flex-col items-center gap-3 text-center">
                <span className="grid size-12 place-items-center rounded-2xl border border-border/70 bg-popover p-2.5 shadow-xs">
                  {logoId ? (
                    <ProviderLogo providerId={logoId} size={28} />
                  ) : form.builtin ? (
                    <AiBrain01 size={24} strokeWidth={1.5} className="text-foreground-subtle" aria-hidden />
                  ) : (
                    <Globe02 size={24} strokeWidth={1.5} className="text-foreground-subtle" aria-hidden />
                  )}
                </span>

                <div className="flex flex-col items-center gap-1">
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <h1 className="m-0 text-ui-xl font-semibold tracking-tight text-foreground">{title}</h1>
                    {current && isDefault(current) && <Chip tone="brand">Default</Chip>}
                    {currentOrigin && <Chip>{currentOrigin}</Chip>}
                  </div>
                  <p className="max-w-md text-pretty text-ui-xs leading-relaxed text-foreground-subtle">
                    {selected
                      ? 'Update the endpoint, API key, and default model.'
                      : form.builtin
                        ? 'Pick a supported provider and add its key.'
                        : 'Point at any OpenAI-compatible endpoint.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    type="submit"
                    size="sm"
                    loading={busy === 'save'}
                    disabled={anyBusy || !form.name || !form.baseUrl}
                  >
                    Save provider
                  </Button>
                  {current && !isDefault(current) && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      loading={busy === 'default'}
                      disabled={anyBusy || !form.model}
                      onClick={makeDefault}
                    >
                      Make default
                    </Button>
                  )}
                  <Button type="button" variant="ghost" size="sm" onClick={back} disabled={busy === 'save'}>
                    Cancel
                  </Button>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              {form.builtin && !selected && (
                <FormField label="Provider" hint="Search providers by name.">
                  {(id) => (
                    <Combobox<CatalogOption>
                      items={catalogItems}
                      value={catalogValue}
                      onValueChange={(option) => update({ name: option?.value ?? '', baseUrl: option?.baseUrl ?? '' })}
                      isItemEqualToValue={(item, value) => item.value === value.value}
                      itemToStringLabel={(item) => item.label}
                      open={catalogOpen}
                      onOpenChange={setCatalogOpen}
                      autoHighlight
                      modal={false}
                    >
                      <ComboboxInput
                        id={id}
                        aria-labelledby={`${id}-label`}
                        placeholder="Search providers…"
                        startAddon={<Search01 size={14} strokeWidth={1.75} aria-hidden />}
                        className="h-8 rounded-md text-ui-sm [&_[data-slot=input]]:h-8 [&_[data-slot=input]]:leading-8"
                      />
                      <ComboboxPopup>
                        <ComboboxEmpty>No providers match that search.</ComboboxEmpty>
                        <ComboboxList>
                          {(item: CatalogOption) => (
                            <ComboboxItem key={item.value} value={item}>
                              <span className="flex min-w-0 items-center gap-2">
                                <ProviderLogo providerId={item.name} size={14} />
                                <span className="truncate">{item.label}</span>
                              </span>
                            </ComboboxItem>
                          )}
                        </ComboboxList>
                      </ComboboxPopup>
                    </Combobox>
                  )}
                </FormField>
              )}

              {!form.builtin && (
                <FormField
                  label="Name"
                  hint={
                    selected
                      ? 'The name is fixed once a provider is saved.'
                      : 'Used in the model picker, for example openrouter or local-ollama.'
                  }
                >
                  {(id, hint) => (
                    <input
                      id={id}
                      aria-describedby={hint}
                      value={form.name}
                      disabled={Boolean(selected)}
                      onChange={(event) => update({ name: event.target.value })}
                      className={fieldClass}
                      placeholder="openrouter"
                      autoComplete="off"
                      spellCheck={false}
                    />
                  )}
                </FormField>
              )}

              <FormField label="Base URL">
                {(id) => (
                  <input
                    id={id}
                    type="url"
                    inputMode="url"
                    value={form.baseUrl}
                    onChange={(event) => update({ baseUrl: event.target.value })}
                    className={cn(fieldClass, 'font-mono text-ui-sm')}
                    placeholder="https://api.example.com/v1"
                    autoComplete="off"
                    spellCheck={false}
                  />
                )}
              </FormField>

              <FormField label="API key" hint={selected ? 'Leave blank to keep the saved key.' : undefined}>
                {(id, hint) => (
                  <div className="relative">
                    <input
                      id={id}
                      aria-describedby={hint}
                      type={showKey ? 'text' : 'password'}
                      value={form.apiKey}
                      onChange={(event) => update({ apiKey: event.target.value })}
                      className={cn(fieldClass, 'pr-10 font-mono text-ui-sm')}
                      placeholder={current?.hasApiKey ? '••••••••••••' : 'sk-…'}
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <button
                      type="button"
                      aria-label={showKey ? 'Hide API key' : 'Show API key'}
                      aria-pressed={showKey}
                      onClick={() => setShowKey((value) => !value)}
                      className="absolute right-1 top-1/2 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-foreground-subtle outline-none transition-colors duration-[var(--duration-instant)] hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {showKey ? <ViewOff size={15} strokeWidth={1.5} aria-hidden /> : <View size={15} strokeWidth={1.5} aria-hidden />}
                    </button>
                  </div>
                )}
              </FormField>

              <FormField label="Model ID" hint={form.model && modelDetail ? reasoningNote : undefined}>
                {(id, hint) => (
                  <div className="flex gap-2">
                    <input
                      id={id}
                      aria-describedby={hint}
                      list="provider-models"
                      value={form.model}
                      onChange={(event) => update({ model: event.target.value })}
                      className={cn(fieldClass, 'min-w-0 flex-1 font-mono text-ui-sm')}
                      placeholder="gpt-4o"
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      loading={busy === 'discover'}
                      disabled={anyBusy || !form.name || !form.baseUrl}
                      onClick={discover}
                    >
                      Find models
                    </Button>
                    <datalist id="provider-models">
                      {modelChoices.map((model) => (
                        <option key={model} value={model} />
                      ))}
                    </datalist>
                  </div>
                )}
              </FormField>

              {modelChoices.length > 0 && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="flex items-baseline gap-2">
                      <p className="m-0 text-ui-xs font-medium text-foreground-subtle">Suggested models</p>
                      <span className="text-ui-2xs tabular-nums text-foreground-subtlest">{filteredModels.length}</span>
                    </div>
                    {filteredModels.length > 12 && (
                      <span className="shrink-0 text-ui-2xs tabular-nums text-foreground-subtlest">
                        Showing 12 of {filteredModels.length}
                      </span>
                    )}
                  </div>

                  <div className="relative">
                    <Search01
                      size={13}
                      strokeWidth={1.75}
                      className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground-subtlest"
                      aria-hidden
                    />
                    <input
                      type="text"
                      value={modelSearch}
                      onChange={(event) => setModelSearch(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Escape') {
                          setModelSearch('')
                          event.preventDefault()
                          event.stopPropagation()
                        }
                      }}
                      aria-label="Search suggested models"
                      placeholder="Search models…"
                      className={cn(fieldClass, 'pl-8 pr-8 text-ui-xs')}
                      autoComplete="off"
                      spellCheck={false}
                    />
                    {modelSearch && (
                      <button
                        type="button"
                        aria-label="Clear model search"
                        onClick={() => setModelSearch('')}
                        className="absolute right-1 top-1/2 grid size-6 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-foreground-subtle outline-none transition-colors duration-[var(--duration-instant)] hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Cancel01 size={12} strokeWidth={1.75} aria-hidden />
                      </button>
                    )}
                  </div>

                  {visibleModels.length === 0 ? (
                    <p className="m-0 rounded-lg border border-dashed border-border/70 px-3 py-4 text-center text-ui-xs text-foreground-subtlest">
                      No models match “{modelSearch.trim()}”.
                    </p>
                  ) : (
                    <div role="group" aria-label="Available models" className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {visibleModels.map((model) => {
                        const active = form.model === model
                        return (
                          <button
                            key={model}
                            type="button"
                            aria-pressed={active}
                            onClick={() => update({ model })}
                            title={model}
                            className={cn(
                              'flex min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left outline-none transition-colors duration-[var(--duration-instant)] focus-visible:ring-2 focus-visible:ring-ring',
                              active
                                ? 'border-[color-mix(in_srgb,var(--brand)_45%,var(--border))] bg-[color-mix(in_srgb,var(--brand)_10%,transparent)] text-foreground'
                                : 'border-border/70 text-foreground-subtle hover:border-input-border-hover hover:bg-hover hover:text-foreground'
                            )}
                          >
                            <span className="min-w-0 truncate font-mono text-ui-xs">{model}</span>
                            {active && <Tick01 size={12} strokeWidth={2} className="shrink-0 text-brand" aria-hidden />}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-border bg-[color-mix(in_srgb,var(--destructive)_8%,transparent)] px-3 py-2.5 text-ui-xs text-destructive-foreground"
              >
                <HugeiconsIcon icon={Alert02Icon} size={16} strokeWidth={1.75} className="mt-px shrink-0" aria-hidden />
                <span className="min-w-0 flex-1 break-words">{error}</span>
              </div>
            )}

            {current && (
              <section className="flex flex-col gap-3 border-t border-border/70 pt-5">
                <div className="min-w-0">
                  <h2 className="m-0 text-ui-xs font-medium text-foreground-subtle">Danger zone</h2>
                  <p className="mt-1 max-w-md text-pretty text-ui-2xs leading-relaxed text-foreground-subtlest">
                    {confirmRemove
                      ? `Remove ${current.name} and its saved key? This can’t be undone.`
                      : 'Deletes this endpoint and its saved key from this device.'}
                  </p>
                </div>
                {confirmRemove ? (
                  <div
                    ref={confirmRef}
                    className="flex items-center gap-2 self-start"
                    role="group"
                    aria-label={`Confirm removing ${current.name}`}
                  >
                    <Button type="button" variant="outline" size="sm" disabled={busy === 'delete'} onClick={() => setConfirmRemove(false)}>
                      Keep
                    </Button>
                    <Button type="button" variant="destructive" size="sm" loading={busy === 'delete'} onClick={remove}>
                      Remove
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="destructive-outline"
                    size="sm"
                    className="self-start"
                    disabled={anyBusy}
                    onClick={() => setConfirmRemove(true)}
                  >
                    <Delete02 size={14} strokeWidth={1.5} aria-hidden />
                    Remove
                  </Button>
                )}
              </section>
            )}
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  )
}
